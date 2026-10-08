import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { CONTRIBUTOR_AGREEMENT_VERSION } from "@/lib/legal";
import { slugify } from "@/lib/content";
import { bustLive, paragraphsToHtml } from "@/lib/live";
import { audit } from "./audit";
import { bad, conflict, forbidden, notFound } from "./http";
import { queueEmail } from "./mail";
import type { AuthUser } from "./session";
import { revalidateSite } from "./revalidate";

export type Sub = typeof schema.submissions.$inferSelect;
export const SUBMISSION_TYPES = ["Research paper", "Policy brief", "Emerging Scholars", "Analysis", "News", "Opinion", "OSINT report"] as const;
const PEER_REVIEWED = new Set(["Research paper", "Policy brief", "Emerging Scholars"]);

export async function loadSubmission(id: string) {
  const [s] = await db.select().from(schema.submissions).where(eq(schema.submissions.id, id)).limit(1);
  if (!s) throw notFound("Submission not found.");
  return s;
}

/** Who may see a submission, and how much. */
export async function accessFor(u: AuthUser, s: Sub): Promise<"author" | "staff" | "reviewer" | null> {
  if (s.authorId === u.id) return "author";
  if (u.permissions.has("pipeline.view")) return "staff";
  if (u.permissions.has("review.perform")) {
    const [a] = await db.select({ id: schema.reviewAssignments.id }).from(schema.reviewAssignments)
      .where(and(eq(schema.reviewAssignments.submissionId, s.id), eq(schema.reviewAssignments.reviewerId, u.id), ne(schema.reviewAssignments.status, "cancelled"), ne(schema.reviewAssignments.status, "declined"))).limit(1);
    if (a) return "reviewer";
  }
  return null;
}

/** Full view of a submission, shaped for the viewer. Reviewers never see the author; authors never see reviewers. */
export async function viewSubmission(u: AuthUser, s: Sub) {
  const access = await accessFor(u, s);
  if (!access) throw notFound("Submission not found.");
  const versions = await db.select().from(schema.submissionVersions).where(eq(schema.submissionVersions.submissionId, s.id)).orderBy(desc(schema.submissionVersions.version));
  const reviews = await db.select({ r: schema.reviewAssignments, name: schema.users.name, email: schema.users.email })
    .from(schema.reviewAssignments).innerJoin(schema.users, eq(schema.users.id, schema.reviewAssignments.reviewerId))
    .where(eq(schema.reviewAssignments.submissionId, s.id)).orderBy(asc(schema.reviewAssignments.createdAt));
  const events = await db.select({ e: schema.submissionEvents, actor: schema.users.name }).from(schema.submissionEvents)
    .leftJoin(schema.users, eq(schema.users.id, schema.submissionEvents.actorId))
    .where(eq(schema.submissionEvents.submissionId, s.id)).orderBy(asc(schema.submissionEvents.createdAt));
  const [author] = await db.select({ name: schema.users.name, email: schema.users.email }).from(schema.users).where(eq(schema.users.id, s.authorId));
  const [editor] = s.editorId ? await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, s.editorId)) : [];

  const base = {
    id: s.id, code: s.code, type: s.type, title: s.title, abstract: s.abstract, areaTopic: s.areaTopic, areaSub: s.areaSub,
    keywords: s.keywords, callSlug: s.callSlug, status: s.status, currentVersion: s.currentVersion,
    submittedAt: s.submittedAt, createdAt: s.createdAt, updatedAt: s.updatedAt, access,
  };
  if (access === "reviewer") {
    const mine = reviews.filter((r) => r.r.reviewerId === u.id).map((r) => r.r);
    const v = versions.find((x) => x.version === (mine[0]?.version ?? s.currentVersion)) ?? versions[0];
    return { ...base, author: null, editor: null, versions: v ? [{ version: v.version, body: v.body, createdAt: v.createdAt }] : [], myReviews: mine, reviews: [], events: [] };
  }
  if (access === "author") {
    return {
      ...base, author, editor: editor ? { name: editor.name } : null,
      versions: versions.map((v) => ({ version: v.version, body: v.body, coverNote: v.coverNote, createdAt: v.createdAt })),
      reviews: reviews.filter((r) => r.r.status === "submitted").map((r, i) => ({
        label: `Reviewer ${i + 1}`, version: r.r.version, recommendation: r.r.recommendation, commentsToAuthor: r.r.commentsToAuthor, submittedAt: r.r.submittedAt,
      })),
      events: events.filter((x) => x.e.visibleToAuthor).map((x) => ({ kind: x.e.kind, note: x.e.note, at: x.e.createdAt })),
    };
  }
  return {
    ...base, author, editor: editor ? { name: editor.name } : null, editorId: s.editorId,
    versions: versions.map((v) => ({ version: v.version, body: v.body, coverNote: v.coverNote, createdAt: v.createdAt })),
    reviews: reviews.map((r) => ({ ...r.r, reviewerName: r.name, reviewerEmail: r.email })),
    events: events.map((x) => ({ kind: x.e.kind, note: x.e.note, at: x.e.createdAt, actor: x.actor, visibleToAuthor: x.e.visibleToAuthor })),
  };
}

async function event(s: Sub, actor: AuthUser, kind: string, note?: string | null, visibleToAuthor = true) {
  await db.insert(schema.submissionEvents).values({ submissionId: s.id, actorId: actor.id, kind, note: note ?? null, visibleToAuthor });
}

async function setStatus(req: Request, s: Sub, actor: AuthUser, status: Sub["status"], kind: string, note?: string | null, visible = true, extra: Partial<Sub> = {}) {
  const [after] = await db.update(schema.submissions).set({ status, updatedAt: new Date(), ...extra }).where(eq(schema.submissions.id, s.id)).returning();
  await event(s, actor, kind, note, visible);
  await audit(req, actor, `submission.${kind}`, { type: "submission", id: s.id }, { status: s.status }, { status, note });
  return after;
}

async function notifyAuthor(s: Sub, subject: string, text: string) {
  const [a] = await db.select({ email: schema.users.email, name: schema.users.name }).from(schema.users).where(eq(schema.users.id, s.authorId));
  if (a) await queueEmail(a.email, "submission_update", `${s.code}: ${subject}`, `Hello ${a.name},\n\n${text}\n\nTrack it in your PSF Portal dashboard: ${(process.env.PORTAL_URL || "").replace(/\/$/, "")}/submissions/${s.id}`);
}

const need = (u: AuthUser, p: Parameters<AuthUser["permissions"]["has"]>[0]) => { if (!u.permissions.has(p)) throw forbidden(); };
const from = (s: Sub, ...allowed: Sub["status"][]) => { if (!allowed.includes(s.status)) throw conflict(`This action isn’t available while the submission is “${s.status.replace(/_/g, " ")}”.`); };

export type Action =
  | "submit" | "withdraw" | "resubmit"
  | "claim" | "desk_reject" | "send_to_review" | "request_revisions" | "recommend"
  | "approve" | "return_to_editor" | "reject" | "publish";

/** The editorial state machine. Each transition checks permission, current state and preconditions. */
export async function act(req: Request, u: AuthUser, s: Sub, action: Action, note?: string | null, opts: { declaration?: boolean } = {}) {
  const isAuthor = s.authorId === u.id;
  switch (action) {
    case "submit": {
      if (!isAuthor) throw forbidden();
      from(s, "draft");
      const [v] = await db.select().from(schema.submissionVersions).where(eq(schema.submissionVersions.submissionId, s.id)).limit(1);
      if (!v || v.body.trim().split(/\s+/).length < 50) throw bad("Add your manuscript (at least 50 words) before submitting.");
      if (s.abstract.trim().length < 50) throw bad("Add an abstract of at least 50 characters before submitting.");
      if (opts.declaration !== true) throw bad("Confirm the author declaration and Contributor Agreement before submitting.");
      const r = await setStatus(req, s, u, "submitted", "submitted", note, true, { submittedAt: new Date(), declarationAcceptedAt: new Date(), declarationVersion: CONTRIBUTOR_AGREEMENT_VERSION });
      await notifyAuthor(s, "received", "We’ve received your submission. An editor will check it within 7 days.");
      return r;
    }
    case "withdraw":
      if (!isAuthor) throw forbidden();
      from(s, "draft", "submitted", "desk_review", "in_review", "revisions_requested");
      await db.update(schema.reviewAssignments).set({ status: "cancelled" }).where(and(eq(schema.reviewAssignments.submissionId, s.id), inArray(schema.reviewAssignments.status, ["invited", "accepted"])));
      return setStatus(req, s, u, "withdrawn", "withdrawn", note);
    case "resubmit": {
      if (!isAuthor) throw forbidden();
      from(s, "revisions_requested");
      const [latest] = await db.select().from(schema.submissionVersions).where(eq(schema.submissionVersions.submissionId, s.id)).orderBy(desc(schema.submissionVersions.version)).limit(1);
      const [asked] = await db.select({ at: schema.submissionEvents.createdAt }).from(schema.submissionEvents)
        .where(and(eq(schema.submissionEvents.submissionId, s.id), eq(schema.submissionEvents.kind, "revisions_requested"))).orderBy(desc(schema.submissionEvents.createdAt)).limit(1);
      if (!latest || (asked && latest.createdAt < asked.at)) throw bad("Save a revised version before resubmitting.");
      return setStatus(req, s, u, "desk_review", "resubmitted", note);
    }
    case "claim":
      need(u, "pipeline.desk");
      from(s, "submitted", "desk_review", "in_review");
      return setStatus(req, s, u, s.status === "submitted" ? "desk_review" : s.status, "editor_assigned", `Handled by ${u.name}`, true, { editorId: u.id });
    case "desk_reject": {
      need(u, "pipeline.desk");
      from(s, "submitted", "desk_review");
      if (!note || note.length < 20) throw bad("Give the author a reason (at least 20 characters).", "note");
      const r = await setStatus(req, s, u, "rejected", "desk_rejected", note);
      await notifyAuthor(s, "decision", `The editors have decided not to send this submission to review.\n\nEditor’s note:\n${note}`);
      return r;
    }
    case "send_to_review": {
      need(u, "pipeline.assign");
      from(s, "submitted", "desk_review");
      const active = await db.select({ id: schema.reviewAssignments.id }).from(schema.reviewAssignments)
        .where(and(eq(schema.reviewAssignments.submissionId, s.id), eq(schema.reviewAssignments.version, s.currentVersion), inArray(schema.reviewAssignments.status, ["invited", "accepted"])));
      if (!active.length) throw bad("Invite at least one reviewer first.");
      return setStatus(req, s, u, "in_review", "sent_to_review", null, true, { editorId: s.editorId ?? u.id });
    }
    case "request_revisions": {
      need(u, "pipeline.desk");
      from(s, "submitted", "desk_review", "in_review");
      if (!note || note.length < 20) throw bad("Tell the author what to revise (at least 20 characters).", "note");
      const r = await setStatus(req, s, u, "revisions_requested", "revisions_requested", note);
      await notifyAuthor(s, "revisions requested", `The editors have asked for revisions.\n\nEditor’s note:\n${note}`);
      return r;
    }
    case "recommend": {
      need(u, "pipeline.recommend");
      from(s, "desk_review", "in_review");
      if (PEER_REVIEWED.has(s.type)) {
        const done = await db.select({ id: schema.reviewAssignments.id }).from(schema.reviewAssignments)
          .where(and(eq(schema.reviewAssignments.submissionId, s.id), eq(schema.reviewAssignments.status, "submitted")));
        if (done.length < 2) throw bad("Peer-reviewed types need at least two completed reviews before recommending.");
      }
      return setStatus(req, s, u, "awaiting_approval", "recommended", note, true);
    }
    case "approve":
      need(u, "pipeline.approve");
      from(s, "awaiting_approval");
      if (s.editorId === u.id) throw forbidden("Final approval must come from someone other than the handling editor.");
      return setStatus(req, s, u, "approved", "approved", note);
    case "return_to_editor":
      need(u, "pipeline.approve");
      from(s, "awaiting_approval", "approved");
      if (!note) throw bad("Add a note for the editor.", "note");
      return setStatus(req, s, u, "desk_review", "returned_to_editor", note, false);
    case "reject": {
      need(u, "pipeline.approve");
      from(s, "awaiting_approval", "in_review", "desk_review");
      if (!note || note.length < 20) throw bad("Give the author a reason (at least 20 characters).", "note");
      const r = await setStatus(req, s, u, "rejected", "rejected", note);
      await notifyAuthor(s, "decision", `After review, the editors have decided not to publish this submission.\n\nNote:\n${note}`);
      return r;
    }
    case "publish": {
      need(u, "pipeline.publish");
      from(s, "approved");
      return publish(req, u, s);
    }
  }
}

const FORMAT: Record<string, string> = { "Research paper": "Report", "Policy brief": "Analysis", "Emerging Scholars": "Analysis", Analysis: "Analysis", News: "News", Opinion: "Opinion", "OSINT report": "Report" };

/** Publishing turns the approved version into a public post and links it back. */
async function publish(req: Request, u: AuthUser, s: Sub) {
  const [v] = await db.select().from(schema.submissionVersions).where(eq(schema.submissionVersions.submissionId, s.id)).orderBy(desc(schema.submissionVersions.version)).limit(1);
  const [author] = await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, s.authorId));
  let slug = slugify(s.title).slice(0, 90) || s.code.toLowerCase();
  const [taken] = await db.select({ id: schema.posts.id }).from(schema.posts).where(eq(schema.posts.slug, slug)).limit(1);
  if (taken) slug = `${slug}-${s.code.toLowerCase()}`;
  const [post] = await db.insert(schema.posts).values({
    slug, source: "studio", status: "published", title: s.title, summary: s.abstract.slice(0, 400), format: FORMAT[s.type] ?? "Analysis",
    topic: s.areaTopic, subtopic: s.areaSub, tags: s.keywords, bodyHtml: paragraphsToHtml(v.body), authorId: s.authorId, byline: author?.name ?? "PSF",
    publishedAt: new Date(), statusChangedBy: u.id, statusChangedAt: new Date(),
  }).returning();
  const r = await setStatus(req, s, u, "published", "published", `/articles/${slug}`, true, { publishedPostId: post.id });
  bustLive();
  await revalidateSite();
  await notifyAuthor(s, "published", `Your submission is now live: ${(process.env.SITE_URL || "").replace(/\/$/, "")}/articles/${slug}`);
  return r;
}
