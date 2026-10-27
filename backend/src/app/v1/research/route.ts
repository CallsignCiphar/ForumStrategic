import { and, asc, eq, inArray,lte } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { allArticles, toSummary } from "@/lib/content";
import { ensureLive } from "@/lib/live";
import { intParam, json, preflight } from "@/lib/http";
import { errorResponse } from "@/server/http";
import type { ResearchSummary } from "@psf/contracts";
export const dynamic = "force-dynamic";
export function OPTIONS(req: Request) { return preflight(req); }
export async function GET(req: Request) {
  try {
    await ensureLive();
    const rows = await db.select({ submission: schema.submissions, slug: schema.posts.slug,retraction:schema.posts.retraction }).from(schema.submissions)
      .innerJoin(schema.posts, eq(schema.posts.id, schema.submissions.publishedPostId))
      .where(and(eq(schema.submissions.status, "published"), eq(schema.posts.status, "published"),lte(schema.posts.publishedAt,new Date()), inArray(schema.submissions.type, ["Research paper", "Policy brief", "Emerging Scholars"])));
    const ids = rows.map((r) => r.submission.id);
    const reviews = ids.length ? await db.select({ id: schema.reviewAssignments.submissionId, version: schema.reviewAssignments.version }).from(schema.reviewAssignments).where(and(inArray(schema.reviewAssignments.submissionId, ids), eq(schema.reviewAssignments.status, "submitted"))) : [];
    const decisions = ids.length ? await db.select({ id: schema.submissionEvents.submissionId, at: schema.submissionEvents.createdAt }).from(schema.submissionEvents).where(and(inArray(schema.submissionEvents.submissionId, ids), eq(schema.submissionEvents.kind, "approved"))).orderBy(asc(schema.submissionEvents.createdAt)) : [];
    const live = new Map(allArticles().map((a) => [a.slug, a]));
    const p = new URL(req.url).searchParams, q = (p.get("q") || "").slice(0, 120).toLowerCase(), type = p.get("type"), topic = p.get("topic");
    const items: ResearchSummary[] = rows.flatMap(({ submission: s, slug,retraction }) => {
      const a = live.get(slug);
      const researchType=a?.publication?.type||s.type, abstract=a?.publication?.abstract??s.abstract;
      if(retraction&&!p.get("slug")&&!q)return [];
      if (!a || (p.get("slug") && slug !== p.get("slug")) || (p.get("category")&&a.publication?.category?.slug!==p.get("category")) || (type && researchType !== type) || (topic && a.topic.slug !== topic) || (q && !(a.title + " " + abstract + " " + a.tags.join(" ")).toLowerCase().includes(q))) return [];
      return [{ ...toSummary(a), retraction:retraction||undefined,researchType, abstract, receivedAt: a.publication?.receivedAt||s.submittedAt?.toISOString() || null,
        acceptedAt: a.publication?.acceptedAt||decisions.find((e) => e.id === s.id)?.at.toISOString() || null,
        reviewerCount: a.publication?.reviewerCount??reviews.filter((r) => r.id === s.id && r.version === s.currentVersion).length }];
    });
    items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    const size = intParam(p.get("pageSize"), 12, 1, 50), pageCount = Math.max(1, Math.ceil(items.length / size)), page = Math.min(pageCount, intParam(p.get("page"), 1, 1, 10000));
    return json(req, { items: items.slice((page - 1) * size, page * size), page, pageSize: size, pageCount, total: items.length }, { maxAge: 0 });
  } catch (e) { return errorResponse(e); }
}
