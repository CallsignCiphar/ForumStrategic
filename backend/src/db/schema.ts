import { sql } from "drizzle-orm";
import {
  bigserial, boolean, customType, doublePrecision, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

const citext = customType<{ data: string }>({ dataType: () => "citext" });
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const now = (name: string) => ts(name).notNull().defaultNow();

/* ------------------------------------------------------------------ identity */

export const roleEnum = pgEnum("role", ["reader", "contributor", "reviewer", "editor", "moderator", "admin", "super_admin"]);
export const userStatusEnum = pgEnum("user_status", ["active", "suspended", "banned"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: citext("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  status: userStatusEnum("status").notNull().default("active"),
  statusReason: text("status_reason"),
  suspendedUntil: ts("suspended_until"),
  emailVerifiedAt: ts("email_verified_at"),
  mfaSecret: text("mfa_secret"), // AES-256-GCM encrypted
  mfaEnabled: boolean("mfa_enabled").notNull().default(false),
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: ts("locked_until"),
  lastLoginAt: ts("last_login_at"),
  passwordChangedAt: ts("password_changed_at"),
  /** Clickwrap record: when and which version of the Terms/Privacy Policy the user accepted at sign-up. */
  termsAcceptedAt: ts("terms_accepted_at"),
  termsVersion: text("terms_version"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
});

export const userRoles = pgTable("user_roles", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: roleEnum("role").notNull(),
  grantedBy: uuid("granted_by").references(() => users.id, { onDelete: "set null" }),
  grantedAt: now("granted_at"),
}, (t) => [primaryKey({ columns: [t.userId, t.role] })]);

export const profiles = pgTable("profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  slug: text("slug").notNull().unique(),
  title: text("title"),
  affiliation: text("affiliation"),
  bio: text("bio"),
  expertise: text("expertise").array().notNull().default(sql`'{}'::text[]`),
  orcid: text("orcid"),
  isPublic: boolean("is_public").notNull().default(false),
  updatedAt: now("updated_at"),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  createdAt: now("created_at"),
  lastSeenAt: now("last_seen_at"),
  expiresAt: ts("expires_at").notNull(),
  idleExpiresAt: ts("idle_expires_at").notNull(),
  mfaPassed: boolean("mfa_passed").notNull().default(false),
  ip: text("ip"),
  userAgent: text("user_agent"),
  revokedAt: ts("revoked_at"),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const tokenKindEnum = pgEnum("token_kind", ["verify_email", "reset_password"]);
export const authTokens = pgTable("auth_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: tokenKindEnum("kind").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
  createdAt: now("created_at"),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: ts("reset_at").notNull(),
});

export const emailOutbox = pgTable("email_outbox", {
  id: uuid("id").primaryKey().defaultRandom(),
  to: text("to").notNull(),
  kind: text("kind").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  headers: jsonb("headers").$type<Record<string, string>>(),
  createdAt: now("created_at"),
  sentAt: ts("sent_at"),
  // Delivery bookkeeping: retries with backoff; next_attempt_at doubles as a short send lease.
  attempts: integer("attempts").notNull().default(0),
  nextAttemptAt: now("next_attempt_at"),
  lastError: text("last_error"),
  providerId: text("provider_id"),
}, (t) => [index("email_outbox_pending_idx").on(t.nextAttemptAt).where(sql`sent_at IS NULL`)]);

/* --------------------------------------------------------------- applications */

export const applicationKindEnum = pgEnum("application_kind", ["contributor", "reviewer"]);
export const decisionStatusEnum = pgEnum("decision_status", ["pending", "approved", "rejected"]);
export const applications = pgTable("applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: applicationKindEnum("kind").notNull(),
  statement: text("statement").notNull(),
  credentials: text("credentials"),
  links: text("links"),
  status: decisionStatusEnum("status").notNull().default("pending"),
  decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
  decidedAt: ts("decided_at"),
  note: text("note"),
  createdAt: now("created_at"),
});

/* ---------------------------------------------------------------- submissions */

export const submissionStatusEnum = pgEnum("submission_status", [
  "draft", "submitted", "desk_review", "in_review", "revisions_requested", "awaiting_approval", "approved", "published", "rejected", "withdrawn",
]);
export const submissions = pgTable("submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  authorId: uuid("author_id").notNull().references(() => users.id, { onDelete: "restrict" }),
  type: text("type").notNull(),
  title: text("title").notNull(),
  abstract: text("abstract").notNull().default(""),
  areaTopic: text("area_topic").notNull(),
  areaSub: text("area_sub"),
  keywords: text("keywords").array().notNull().default(sql`'{}'::text[]`),
  callSlug: text("call_slug"),
  status: submissionStatusEnum("status").notNull().default("draft"),
  currentVersion: integer("current_version").notNull().default(1),
  editorId: uuid("editor_id").references(() => users.id, { onDelete: "set null" }),
  publishedPostId: uuid("published_post_id"),
  submittedAt: ts("submitted_at"),
  /** Author's originality/rights/conflicts/AI-use declaration and Contributor Agreement acceptance, recorded at submission. */
  declarationAcceptedAt: ts("declaration_accepted_at"),
  declarationVersion: text("declaration_version"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
}, (t) => [index("submissions_author_idx").on(t.authorId), index("submissions_status_idx").on(t.status)]);

export const submissionVersions = pgTable("submission_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  submissionId: uuid("submission_id").notNull().references(() => submissions.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  body: text("body").notNull(),
  coverNote: text("cover_note"),
  createdAt: now("created_at"),
}, (t) => [uniqueIndex("submission_versions_uniq").on(t.submissionId, t.version)]);

export const reviewStatusEnum = pgEnum("review_status", ["invited", "accepted", "declined", "submitted", "cancelled"]);
export const recommendationEnum = pgEnum("recommendation", ["accept", "minor_revisions", "major_revisions", "reject"]);
export const reviewAssignments = pgTable("review_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  submissionId: uuid("submission_id").notNull().references(() => submissions.id, { onDelete: "cascade" }),
  reviewerId: uuid("reviewer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  status: reviewStatusEnum("status").notNull().default("invited"),
  invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
  dueAt: ts("due_at"),
  recommendation: recommendationEnum("recommendation"),
  commentsToAuthor: text("comments_to_author"),
  commentsToEditor: text("comments_to_editor"),
  submittedAt: ts("submitted_at"),
  /** Reviewer's confidentiality / no-AI-upload / no-conflict declaration, recorded when the review is submitted. */
  declarationAcceptedAt: ts("declaration_accepted_at"),
  createdAt: now("created_at"),
}, (t) => [uniqueIndex("review_assignment_uniq").on(t.submissionId, t.reviewerId, t.version), index("review_reviewer_idx").on(t.reviewerId)]);

export const submissionEvents = pgTable("submission_events", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  submissionId: uuid("submission_id").notNull().references(() => submissions.id, { onDelete: "cascade" }),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  kind: text("kind").notNull(),
  note: text("note"),
  visibleToAuthor: boolean("visible_to_author").notNull().default(true),
  createdAt: now("created_at"),
}, (t) => [index("submission_events_sub_idx").on(t.submissionId)]);

/* ---------------------------------------------------------------------- posts */

export const postStatusEnum = pgEnum("post_status", ["draft", "in_review", "published", "under_review", "archived", "deleted", "scheduled"]);
/**
 * Editorial state for every public post. Archive posts keep their body in the
 * articles/ folder (written by the scraper) — the row holds state and overrides.
 * Portal posts keep their body here.
 */
export type LiveSnapshot = {
  title: string; summary: string; format: string; topic: string; subtopic: string | null; tags: string[];
  byline: string | null; doc: unknown; featuredMediaId: string | null; seoTitle: string | null; seoDescription: string | null;
};

export const posts = pgTable("posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  source: text("source").notNull(), // 'archive' | 'studio' ('studio' = written in the Portal; stored value kept from before the rename)
  status: postStatusEnum("status").notNull().default("draft"),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  format: text("format").notNull().default("Analysis"),
  topic: text("topic").notNull(),
  subtopic: text("subtopic"),
  tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
  bodyHtml: text("body_html"),
  /** Rich body from the CMS editor (Tiptap JSON, validated by lib/richtext.ts). Takes precedence over body_html. */
  doc: jsonb("doc"),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  featuredMediaId: uuid("featured_media_id"),
  scheduledAt: ts("scheduled_at"),
  /**
   * What readers see for CMS-managed posts: a snapshot of the working fields taken on publish.
   * The CMS edits the working columns (title, summary, doc, …); autosave never changes the live page.
   */
  live: jsonb("live").$type<LiveSnapshot>(),
  /** Optimistic concurrency: every CMS save must send the version it started from. */
  version: integer("version").notNull().default(1),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
  byline: text("byline"),
  imageUrl: text("image_url"),
  publishedAt: ts("published_at"),
  moderationNote: text("moderation_note"),
  /** Public correction notes, newest last (see the Corrections policy). */
  corrections: jsonb("corrections").$type<{ at: string; kind: "correction" | "clarification" | "update"; text: string }[]>().notNull().default(sql`'[]'::jsonb`),
  statusChangedBy: uuid("status_changed_by").references(() => users.id, { onDelete: "set null" }),
  statusChangedAt: ts("status_changed_at"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
}, (t) => [index("posts_status_idx").on(t.status)]);

export const postRevisions = pgTable("post_revisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  postId: uuid("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  reason: text("reason").notNull(), // autosave | publish | restore | manual
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  doc: jsonb("doc"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: now("created_at"),
}, (t) => [index("post_revisions_post_idx").on(t.postId, t.createdAt)]);

/** Who has a CMS article open right now (heartbeat every ~15 s; rows older than a day are deleted). */
export const postPresence = pgTable("post_presence", {
  postId: uuid("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  since: now("since"),
  lastSeen: now("last_seen"),
}, (t) => [primaryKey({ columns: [t.postId, t.userId] })]);

/** Uploaded images. Files live in MEDIA_DIR; metadata (EXIF/GPS) is stripped on upload. */
export const media = pgTable("media", {
  id: uuid("id").primaryKey().defaultRandom(),
  storageKey: text("storage_key").notNull().unique(),
  originalName: text("original_name").notNull(),
  mime: text("mime").notNull(),
  bytes: integer("bytes").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  sha256: text("sha256").notNull(),
  alt: text("alt").notNull().default(""),
  caption: text("caption").notNull().default(""),
  credit: text("credit").notNull().default(""),
  uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: now("created_at"),
}, (t) => [index("media_sha_idx").on(t.sha256)]);

/* ----------------------------------------------------------------- moderation */

export const reportStatusEnum = pgEnum("report_status", ["open", "actioned", "dismissed"]);
export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  targetType: text("target_type").notNull(), // post | profile
  targetId: text("target_id").notNull(),
  reason: text("reason").notNull(),
  details: text("details"),
  reporterId: uuid("reporter_id").references(() => users.id, { onDelete: "set null" }),
  status: reportStatusEnum("status").notNull().default("open"),
  handledBy: uuid("handled_by").references(() => users.id, { onDelete: "set null" }),
  handledAt: ts("handled_at"),
  resolution: text("resolution"),
  createdAt: now("created_at"),
}, (t) => [index("reports_status_idx").on(t.status)]);

/** Append-only: the app role is denied UPDATE/DELETE on this table (see migrations/0001). */
export const auditLog = pgTable("audit_log", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  actorEmail: text("actor_email"),
  action: text("action").notNull(),
  targetType: text("target_type"),
  targetId: text("target_id"),
  before: jsonb("before"),
  after: jsonb("after"),
  ip: text("ip"),
  userAgent: text("user_agent"),
  createdAt: now("created_at"),
}, (t) => [index("audit_created_idx").on(t.createdAt), index("audit_target_idx").on(t.targetType, t.targetId)]);

/* ---------------------------------------------------------------- reader data */

export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: citext("email").notNull().unique(),
  status: text("status").notNull().default("pending"),
  createdAt: now("created_at"),
  confirmedAt: ts("confirmed_at"),
});

export const savedItems = pgTable("saved_items", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // paper | article
  ref: text("ref").notNull(),
  createdAt: now("created_at"),
}, (t) => [primaryKey({ columns: [t.userId, t.kind, t.ref] })]);

/* --------------------------------------------------------------------- atlas */

export const flashpoints = pgTable("flashpoints", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  short: text("short").notNull(),
  status: text("status").notNull(), // Active conflict | High tension | Watch
  region: text("region").notNull(),
  parties: text("parties").notNull(),
  lon: doublePrecision("lon").notNull(),
  lat: doublePrecision("lat").notNull(),
  radiusLon: doublePrecision("radius_lon").notNull(),
  radiusLat: doublePrecision("radius_lat").notNull(),
  summary: text("summary").notNull(),
  milestones: jsonb("milestones").notNull().$type<{ date: string; text: string }[]>(),
  whyItMatters: text("why_it_matters").notNull(),
  storySlugs: text("story_slugs").array().notNull().default(sql`'{}'::text[]`),
  trackerSlug: text("tracker_slug"),
  published: boolean("published").notNull().default(true),
  reviewedAt: ts("reviewed_at"),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: now("updated_at"),
});

export type Role = (typeof roleEnum.enumValues)[number];
export type SubmissionStatus = (typeof submissionStatusEnum.enumValues)[number];
