import type {SecurityContext} from "@/server/security-context";
import type { PublicationRecord,RetractionNotice } from "@psf/contracts";
import { sql } from "drizzle-orm";
import {
  bigint, bigserial, boolean, check, customType, date, doublePrecision, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid,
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
  banRemovedCount: integer("ban_removed_count").notNull().default(0),
  statusVersion: integer("status_version").notNull().default(1),
  statusChangedAt: ts("status_changed_at"),
  statusChangedBy: uuid("status_changed_by"),
  suspendedUntil: ts("suspended_until"),
  emailVerifiedAt: ts("email_verified_at"),
  emailSuppressedAt: ts("email_suppressed_at"),
  emailDeliveryIssue: text("email_delivery_issue"),
  mfaSecret: text("mfa_secret"), // AES-256-GCM encrypted
  mfaEnabled: boolean("mfa_enabled").notNull().default(false),
  mfaResetRequired: boolean("mfa_reset_required").notNull().default(false),
  mfaRequiredByAdmin: boolean("mfa_required_by_admin").notNull().default(false),
  mfaRecoveryReceiptHash: text("mfa_recovery_receipt_hash"),
  failedLogins: integer("failed_logins").notNull().default(0),
  loginFailureWindowAt: ts("login_failure_window_at"),
  lockedUntil: ts("locked_until"),
  lastLoginAt: ts("last_login_at"),
  passwordChangedAt: ts("password_changed_at"),
  /** Clickwrap record: when and which version of the Terms/Privacy Policy the user accepted at sign-up. */
  termsAcceptedAt: ts("terms_accepted_at"),
  termsVersion: text("terms_version"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
});

/** Private staff notes are separate from public profiles and self-service exports. */
export const userAdminNotes = pgTable("user_admin_notes", {
  id: uuid("id").primaryKey(), // Client request ID makes retries idempotent.
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
  authorName: text("author_name").notNull(),
  body: text("body").notNull(),
  createdAt: now("created_at"),
}, t => [index("user_admin_notes_user_created_idx").on(t.userId,t.createdAt)]);

export const userRoles = pgTable("user_roles", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: roleEnum("role").notNull(),
  grantedBy: uuid("granted_by").references(() => users.id, { onDelete: "set null" }),
  grantedAt: now("granted_at"),
}, (t) => [primaryKey({ columns: [t.userId, t.role] })]);

/** Profile photos are separate from editorial media and never enter the shared library. */
export const profilePhotos = pgTable("profile_photos", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  fileKey: text("file_key").notNull().unique(),
  mime: text("mime").notNull(), bytes: integer("bytes").notNull(),
  width: integer("width").notNull(), height: integer("height").notNull(),
  sha256: text("sha256").notNull(),
  alt: text("alt").notNull(), credit: text("credit").notNull(),
  expiresAt: ts("expires_at"), createdAt: now("created_at"),
}, t => [index("profile_photos_expiry_idx").on(t.expiresAt)]);
export const profileAliases = pgTable("profile_aliases", {
  slug: text("slug").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: now("created_at"),
});

export const profiles = pgTable("profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  slug: text("slug").notNull().unique(),
  usernameChangedAt: ts("username_changed_at"),
  firstName: text("first_name"), lastName: text("last_name"), displayName: text("display_name"),
  department: text("department"), programme: text("programme"),
  graduationStatus: text("graduation_status"), graduationYear: integer("graduation_year"),
  scholarUrl: text("scholar_url"), linkedInUrl: text("linkedin_url"), xUrl: text("x_url"), website: text("website"),
  photoId: uuid("photo_id").references(() => profilePhotos.id, { onDelete: "set null" }),
  publicListingApproved: boolean("public_listing_approved").notNull().default(false),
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
  browserKeyHash: text("browser_key_hash"), // Account-bound HMAC; notice recognition only, never authentication.
  createdAt: now("created_at"),
  lastSeenAt: now("last_seen_at"),
  expiresAt: ts("expires_at").notNull(),
  idleExpiresAt: ts("idle_expires_at").notNull(),
  mfaPassed: boolean("mfa_passed").notNull().default(false),
  ip: text("ip"),
  userAgent: text("user_agent"),
  revokedAt: ts("revoked_at"),
}, (t) => [index("sessions_user_idx").on(t.userId),index("sessions_browser_notice_idx").on(t.userId,t.browserKeyHash,t.createdAt)]);

/** Session-bound, short-lived verification for changing a signed-in account email. */
export const emailChanges = pgTable("email_changes", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  sessionId: uuid("session_id").notNull().references(() => sessions.id, { onDelete: "cascade" }),
  previousEmail: citext("previous_email").notNull(),
  requestedEmail: citext("requested_email").notNull(),
  passwordChangedAt: ts("password_changed_at"),
  tokenHash: text("token_hash").notNull().unique(),
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  createdAt: now("created_at"),
  lastSentAt: now("last_sent_at"),
  expiresAt: ts("expires_at").notNull(),
}, t => [index("email_changes_expiry_idx").on(t.expiresAt)]);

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
  templateKey: text("template_key"), templateVariables: jsonb("template_variables").$type<Record<string,string>>(),
  headers: jsonb("headers").$type<Record<string, string>>(),
  fromAddress: text("from_address"), replyToAddress: text("reply_to_address"),
  notificationIds: uuid("notification_ids").array(),
  recipientId: uuid("recipient_id").references(() => users.id,{onDelete:"cascade"}),
  createdAt: now("created_at"),
  sentAt: ts("sent_at"),
  // Delivery bookkeeping: retries with backoff; next_attempt_at doubles as a short send lease.
  attempts: integer("attempts").notNull().default(0),
  nextAttemptAt: now("next_attempt_at"),
  lastError: text("last_error"),
  providerId: text("provider_id"),
  provider: text("provider"),
  deliveryState: text("delivery_state").notNull().default("queued"),
  deliveredAt: ts("delivered_at"),
}, (t) => [index("email_outbox_provider_idx").on(t.providerId),index("email_outbox_pending_idx").on(t.nextAttemptAt).where(sql`sent_at IS NULL`)]);

/** Signed provider feedback. No raw payload, message body, subject or provider error text. */
export const emailLog = pgTable("email_log", {
  eventId: text("event_id").primaryKey(),
  payloadHash: text("payload_hash").notNull(),
  type: text("type").notNull(),
  providerId: text("provider_id"),
  mailId: uuid("mail_id").references(() => emailOutbox.id, {onDelete:"set null"}),
  recipientHashes: text("recipient_hashes").array().notNull().default([]),
  occurredAt: ts("occurred_at").notNull(),
  receivedAt: now("received_at"),
}, t => [index("email_log_received_idx").on(t.receivedAt),index("email_log_mail_idx").on(t.mailId)]);

/** Keyed mailbox identifiers outlive queue cleanup; removals retain order to reject stale replays. */
export const emailSuppressions = pgTable("email_suppressions", {
  emailHash: text("email_hash").primaryKey(),
  active: boolean("active").notNull(),
  reason: text("reason").notNull(),
  eventAt: ts("event_at").notNull(),
  updatedAt: now("updated_at"),
});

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
  "draft", "submitted", "desk_review", "in_review", "revisions_requested", "awaiting_approval", "approved", "published", "rejected", "withdrawn", "removed_ban", "deleted", "editor_decision", "returned_formatting", "minor_edits",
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
  editRevision: integer("edit_revision").notNull().default(1),
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  screening: jsonb("screening").$type<{version:number;checks:Record<string,boolean>;by:string;at:string}>(),
  reviewedVersion: integer("reviewed_version"),
  publicationMetadata: jsonb("publication_metadata").$type<Record<string,unknown>>().notNull().default({}),
  editorId: uuid("editor_id").references(() => users.id, { onDelete: "set null" }),
  publishedPostId: uuid("published_post_id"),
  deletedAt: ts("deleted_at"),
  deletedBy: uuid("deleted_by").references(() => users.id, { onDelete: "set null" }),
  deletedFromStatus: text("deleted_from_status"),
  submissionContext: jsonb("submission_context").$type<SecurityContext>(),
  submittedAt: ts("submitted_at"),
  /** Author's originality/rights/conflicts/AI-use declaration and Contributor Agreement acceptance, recorded at submission. */
  declarationAcceptedAt: ts("declaration_accepted_at"),
  declarationVersion: text("declaration_version"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
}, (t) => [index("submissions_author_idx").on(t.authorId), index("submissions_status_idx").on(t.status)]);

/** Authenticated article/report byline consent, retained with the manuscript's editorial history. */
export const coauthorInvitations = pgTable("coauthor_invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  submissionId: uuid("submission_id").notNull().references(() => submissions.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  status: text("status").$type<"pending"|"accepted"|"declined"|"removed">().notNull().default("pending"),
  version: integer("version").notNull().default(1),
  invitedAt: now("invited_at"),
  respondedAt: ts("responded_at"),
  updatedAt: now("updated_at"),
}, t => [uniqueIndex("coauthor_submission_user_uniq").on(t.submissionId,t.userId),index("coauthor_user_status_idx").on(t.userId,t.status)]);

export const submissionVersions = pgTable("submission_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  submissionId: uuid("submission_id").notNull().references(() => submissions.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  body: text("body").notNull(),
  coverNote: text("cover_note"),
  doc: jsonb("doc"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  frozenAt: ts("frozen_at"),
  editedBy: uuid("edited_by").references(() => users.id, { onDelete: "set null" }),
  editReason: text("edit_reason"),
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
  reassignmentReason: text("reassignment_reason"),
  dueAt: ts("due_at"),
  recommendation: recommendationEnum("recommendation"),
  commentsToAuthor: text("comments_to_author"),
  commentsDoc: jsonb("comments_doc").$type<import("@/lib/richtext").RichNode>(),
  passageComments: jsonb("passage_comments").$type<{id:string;block:number;start:number;end:number;quote:string;section:string;comment:string}[]>().notNull().default(sql`'[]'::jsonb`),
  declineReason: text("decline_reason"),
  suggestedReviewer: text("suggested_reviewer"),
  acceptedAt: ts("accepted_at"),
  lastReminderAt: ts("last_reminder_at"),
  reminderKeys: text("reminder_keys").array().notNull().default(sql`'{}'::text[]`),
  commentsToEditor: text("comments_to_editor"),
  scores: jsonb("scores").$type<Record<string, number>>(),
  draftRevision: integer("draft_revision").notNull().default(1),
  annotatedFileId: uuid("annotated_file_id"),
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

export const postStatusEnum = pgEnum("post_status", ["draft", "in_review", "published", "under_review", "archived", "deleted", "scheduled", "removed_ban"]);
/**
 * Editorial state for every public post. Archive posts keep their body in the
 * articles/ folder (written by the scraper) — the row holds state and overrides.
 * Portal posts keep their body here.
 */
export type LiveSnapshot = {
  publication?: PublicationRecord | null;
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
  publication: jsonb("publication").$type<PublicationRecord>(),
  scheduledAt: ts("scheduled_at"),
  deletedAt: ts("deleted_at"),
  deletedBy: uuid("deleted_by").references(() => users.id, { onDelete: "set null" }),
  deletedFromStatus: text("deleted_from_status"),
  deletedScheduledAt: ts("deleted_scheduled_at"),
  purgedAt: ts("purged_at"),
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
  /** Changes to approved public content only; private saves and status changes do not advance it. */
  publicUpdatedAt: ts("public_updated_at"),
  moderationNote: text("moderation_note"),
  /** Permanent public notice; separate from editable publication snapshots. */
  retraction: jsonb("retraction").$type<RetractionNotice>(),
  /** Public correction notes, newest last (see the Corrections policy). */
  corrections: jsonb("corrections").$type<{ at: string; kind: "correction" | "clarification" | "update"; text: string }[]>().notNull().default(sql`'[]'::jsonb`),
  statusChangedBy: uuid("status_changed_by").references(() => users.id, { onDelete: "set null" }),
  statusChangedAt: ts("status_changed_at"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
}, (t) => [index("posts_status_idx").on(t.status), index("posts_deleted_retention_idx").on(t.deletedAt).where(sql`${t.status}='deleted' and ${t.purgedAt} is null`)]);

/** Private authorship index. Public names remain in the frozen publication snapshot. */
export const postAuthors = pgTable("post_authors", {
  postId: uuid("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  publicationVersion: integer("publication_version"),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  emailHash: text("email_hash"),
  removedAt: ts("removed_at"),
  removedBy: uuid("removed_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: now("created_at"),
}, t => [primaryKey({ columns: [t.postId, t.position] }), index("post_authors_user_idx").on(t.userId), index("post_authors_email_idx").on(t.emailHash)]);

export const postRevisions = pgTable("post_revisions", {
  fullSnapshot: jsonb("full_snapshot").$type<LiveSnapshot>(),
  note: text("note"),
  publication: jsonb("publication").$type<PublicationRecord>(),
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
  /** Stable URL alias; fileKey points to immutable bytes and may change on replacement. */
  storageKey: text("storage_key").notNull().unique(),
  fileKey: text("file_key").notNull().default(""),
  version: integer("version").notNull().default(1),
  processing: jsonb("processing").$type<{operation?:{id:string;digest:string};kind?:string;sourceWidth?:number;sourceHeight?:number;edits?:{crop?:{x:number;y:number;width:number;height:number}|null;rotation?:number;focalPoint?:{x:number;y:number}}}>().notNull().default({}),
  updatedAt: now("updated_at"),
  updatedBy: uuid("updated_by").references(()=>users.id,{onDelete:"set null"}),
  isPublic: boolean("is_public").notNull().default(true),
  purpose: text("purpose").notNull().default("content"),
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

/** Immutable file/metadata versions, maintained by a database trigger. App role is read-only. */
export const mediaVersions=pgTable("media_versions",{
 mediaId:uuid("media_id").notNull().references(()=>media.id,{onDelete:"cascade"}),
 version:integer("version").notNull(),fileKey:text("file_key").notNull(),
 isPublic:boolean("is_public").notNull(),originalName:text("original_name").notNull(),mime:text("mime").notNull(),bytes:integer("bytes").notNull(),width:integer("width").notNull(),height:integer("height").notNull(),sha256:text("sha256").notNull(),
 alt:text("alt").notNull(),caption:text("caption").notNull(),credit:text("credit").notNull(),
 processing:jsonb("processing").$type<typeof media.$inferSelect.processing>().notNull(),
 changedBy:uuid("changed_by").references(()=>users.id,{onDelete:"set null"}),createdAt:now("created_at"),
},t=>[primaryKey({columns:[t.mediaId,t.version]}),index("media_versions_at_idx").on(t.mediaId,t.createdAt)]);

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
  actorName: text("actor_name"),
  actorType: text("actor_type"),
  actorRoles: jsonb("actor_roles").$type<{key:string;name:string}[]>(),
  targetLabel: text("target_label"),
  url: text("url"), method: text("method"), result: text("result"),
  country: text("country"), city: text("city"), browser: text("browser"), os: text("os"), device: text("device"),
  action: text("action").notNull(),
  targetType: text("target_type"),
  targetId: text("target_id"),
  before: jsonb("before"),
  after: jsonb("after"),
  ip: text("ip"),
  userAgent: text("user_agent"),
  createdAt: now("created_at"),
}, (t) => [index("audit_created_idx").on(t.createdAt), index("audit_target_idx").on(t.targetType, t.targetId), index("audit_action_idx").on(t.action), index("audit_actor_idx").on(t.actorId)]);

/** Durable short-lived counters, atomically appended to the immutable log after each window. */
export const securityAuditBuckets = pgTable("security_audit_buckets", {
  key: text("key").primaryKey(), windowEndsAt: ts("window_ends_at").notNull(),
  event: jsonb("event").notNull().$type<Record<string,unknown>>(),
  count: integer("count").notNull().default(1), lastAt: now("last_at"),
}, (t) => [index("security_audit_due_idx").on(t.windowEndsAt)]);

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

/* ----------------------------------------------------------- platform v1 */
export const locations = pgTable("locations", {
  id: text("id").primaryKey(), name: text("name").notNull(), region: text("region").notNull(),
  countryCode: text("country_code"), countryName: text("country_name"),
  administrativeArea: text("administrative_area"), district: text("district"), population: integer("population").notNull().default(0),
  lon: doublePrecision("lon").notNull(), lat: doublePrecision("lat").notNull(),
  active: boolean("active").notNull().default(true), createdAt: now("created_at"), updatedAt: now("updated_at"),
}, (t) => [index("locations_region_idx").on(t.region, t.countryCode)]);

export const newsroomPosts = pgTable("newsroom_posts", {
  id: uuid("id").primaryKey().defaultRandom(), slug: text("slug").notNull().unique(),
  headline: text("headline").notNull(), summary: text("summary").notNull(),
  summaryDoc: jsonb("summary_doc").$type<Record<string, unknown>>(),
  locationId: text("location_id").references(() => locations.id, { onDelete: "restrict" }),
  topicSlug: text("topic_slug"), sourceUrl: text("source_url"), sourceLabel: text("source_label"),
  imageId: uuid("image_id").references(() => media.id, { onDelete: "restrict" }),
  status: text("status").notNull().default("draft"), scheduledAt: ts("scheduled_at"), publishedAt: ts("published_at"),
  expiresAt: ts("expires_at"), pinnedUntil: ts("pinned_until"), pinnedAt: ts("pinned_at"), breakingUntil: ts("breaking_until"),
  version: integer("version").notNull().default(1), deletedAt: ts("deleted_at"),
  deletedFromStatus: text("deleted_from_status"), deletedScheduledAt: ts("deleted_scheduled_at"), purgedAt: ts("purged_at"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: now("created_at"), updatedAt: now("updated_at"),
}, (t) => [index("newsroom_public_idx").on(t.status, t.publishedAt), index("newsroom_location_idx").on(t.locationId), index("newsroom_deleted_retention_idx").on(t.deletedAt).where(sql`${t.status}='deleted' and ${t.purgedAt} is null`)]);

/** Approved share artwork is version-pinned separately from working manuscript content. */
export const publicationShareImages = pgTable("publication_share_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  postId: uuid("post_id").references(() => posts.id, { onDelete: "cascade" }),
  newsroomId: uuid("newsroom_id").references(() => newsroomPosts.id, { onDelete: "cascade" }),
  mediaId: uuid("media_id").references(() => media.id, { onDelete: "restrict" }),
  mediaVersion: integer("media_version"),
  version: integer("version").notNull().default(1),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: now("updated_at"),
}, t => [
  uniqueIndex("publication_share_post_idx").on(t.postId),
  uniqueIndex("publication_share_newsroom_idx").on(t.newsroomId),
  check("publication_share_one_target", sql`num_nonnulls(${t.postId},${t.newsroomId})=1`),
  check("publication_share_image_version", sql`(${t.mediaId} is null and ${t.mediaVersion} is null) or (${t.mediaId} is not null and ${t.mediaVersion} is not null and ${t.mediaVersion}>0)`),
  check("publication_share_positive_version", sql`${t.version}>0`),
]);

export const contentLocations = pgTable("content_locations", {
  contentKind: text("content_kind").notNull(), contentSlug: text("content_slug").notNull(),
  locationId: text("location_id").notNull().references(() => locations.id, { onDelete: "restrict" }),
  primary: boolean("is_primary").notNull().default(false), confirmed: boolean("confirmed").notNull().default(false),
  confirmedBy: uuid("confirmed_by").references(() => users.id, { onDelete: "set null" }), confirmedAt: ts("confirmed_at"),
}, (t) => [primaryKey({ columns: [t.contentKind, t.contentSlug, t.locationId] }), index("content_locations_lookup_idx").on(t.locationId)]);

/* ------------------------ platform identity (additive; legacy grants retained) */
export const platformRoles = pgTable("platform_roles", {
  color: text("color").notNull().default("green"),
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  permissions: text("permissions").array().notNull().default(sql`'{}'::text[]`),
  rank: integer("rank").notNull().default(1),
  system: boolean("system").notNull().default(false),
  version: integer("version").notNull().default(1),
  createdAt: now("created_at"), updatedAt: now("updated_at"),
});
export const platformRoleGrants = pgTable("platform_role_grants", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  roleId: uuid("role_id").notNull().references(() => platformRoles.id, { onDelete: "restrict" }),
  grantedBy: uuid("granted_by").references(() => users.id, { onDelete: "set null" }),
  grantedAt: now("granted_at"),
}, (t) => [primaryKey({ columns: [t.userId, t.roleId] })]);

export type SignupProfile = { firstName: string; lastName: string; expertise: string[]; institution: string; designation: string; track: "article" | "research" };
export const pendingSignups = pgTable("pending_signups", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: citext("email").notNull().unique(), passwordHash: text("password_hash").notNull(),
  profile: jsonb("profile").$type<SignupProfile>().notNull(),
  tokenHash: text("token_hash").notNull().unique(), otpHash: text("otp_hash").notNull(),
  otpExpiresAt: ts("otp_expires_at").notNull(), expiresAt: ts("expires_at").notNull(),
  attempts: integer("attempts").notNull().default(0), lastSentAt: now("last_sent_at"),
  termsAcceptedAt: ts("terms_accepted_at").notNull(), termsVersion: text("terms_version").notNull(),
  agreementVersion: text("agreement_version").notNull(), createdAt: now("created_at"),
});
export const blockedEmails = pgTable("blocked_emails", {
  emailHash: text("email_hash").primaryKey(), reason: text("reason").notNull(),
  blockedBy: uuid("blocked_by").references(() => users.id, { onDelete: "set null" }), createdAt: now("created_at"),
});
export const contributorApplications = pgTable("contributor_applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  track: text("track").notNull(), kind: text("kind").notNull().default("signup"), status: text("status").notNull().default("draft"),
  profile: jsonb("profile").$type<SignupProfile>().notNull(),
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
  version: integer("version").notNull().default(1), attempt: integer("attempt").notNull().default(0),
  submittedAt: ts("submitted_at"), ip: text("ip"), userAgent: text("user_agent"),
  signupContext: jsonb("signup_context").$type<SecurityContext>(),
  submissionContext: jsonb("submission_context").$type<SecurityContext>(),
  formStartedAt: now("form_started_at"), completionSeconds: integer("completion_seconds"),
  decisionNote: text("decision_note"), decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
  decidedAt: ts("decided_at"), termsVersion: text("terms_version").notNull(), agreementVersion: text("agreement_version").notNull(),
  createdAt: now("created_at"), updatedAt: now("updated_at"),
}, (t) => [uniqueIndex("contributor_applications_user_track").on(t.userId, t.track), index("contributor_applications_status").on(t.status)]);

export const mfaRecoveryCodes = pgTable("mfa_recovery_codes", {
  id: uuid("id").primaryKey().defaultRandom(), userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").notNull().unique(), usedAt: ts("used_at"), createdAt: now("created_at"),
}, (t) => [index("mfa_recovery_user_idx").on(t.userId)]);
export const userInvitations = pgTable("user_invitations", {
  id: uuid("id").primaryKey().defaultRandom(), userId: uuid("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(), expiresAt: ts("expires_at").notNull(), usedAt: ts("used_at"), revokedAt: ts("revoked_at"),
  invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }), createdAt: now("created_at"),
  linkNonce: text("link_nonce"), requestHash: text("request_hash"),
});


/** Private documents are never reachable through the public media route. */
export const privateFiles = pgTable("private_files", {
  id: uuid("id").primaryKey().defaultRandom(),
  uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  purpose: text("purpose").notNull(), originalName: text("original_name").notNull(),
  mime: text("mime").notNull(), bytes: integer("bytes").notNull(),
  sourceKey: text("source_key").notNull().unique(), storageKey: text("storage_key"), sha256: text("sha256").notNull(),
  status: text("status").notNull().default("processing"),
  scanAttempts: integer("scan_attempts").notNull().default(0), nextScanAt: now("next_scan_at"), scanLeaseUntil: ts("scan_lease_until"),
  rejectionReason: text("rejection_reason"), pageCount: integer("page_count"),
  authorMetadataWarning: boolean("author_metadata_warning").notNull().default(false),
  scannedAt: ts("scanned_at"), deletedAt: ts("deleted_at"), deleteAfter: ts("delete_after"), createdAt: now("created_at"),
}, (t) => [index("private_files_owner_idx").on(t.uploadedBy), index("private_files_scan_idx").on(t.status, t.nextScanAt), index("private_files_retention_idx").on(t.deleteAfter)]);

/** Private author correspondence about an already published item. */
export const publicationUpdateRequests = pgTable("publication_update_requests", {
  id: uuid("id").primaryKey(), // Caller UUID makes a retry safe after a lost response.
  postId: uuid("post_id").notNull().references(() => posts.id, {onDelete:"cascade"}),
  requesterId: uuid("requester_id").references(() => users.id, {onDelete:"set null"}),
  changes: text("changes").notNull(), reason: text("reason").notNull(),
  attachmentId: uuid("attachment_id").references(() => privateFiles.id, {onDelete:"restrict"}),
  state: text("state").notNull().default("open"), version: integer("version").notNull().default(1),
  inputHash: text("input_hash").notNull(), publishedHash: text("published_hash").notNull(),
  resolvedHash: text("resolved_hash"), response: text("response"),
  createdAt: now("created_at"), updatedAt: now("updated_at"),
}, t => [index("publication_updates_post_created_idx").on(t.postId,t.createdAt),
  index("publication_updates_requester_idx").on(t.requesterId),
  index("publication_updates_pending_idx").on(t.state,t.createdAt).where(sql`${t.state} in ('open','in_progress')`),
  uniqueIndex("publication_updates_one_open_idx").on(t.postId,t.requesterId).where(sql`${t.state} in ('open','in_progress')`),
  check("publication_updates_state_check",sql`${t.state} in ('open','in_progress','resolved','declined')`)]);
export const publicationUpdateEvents = pgTable("publication_update_events", {
  id: uuid("id").primaryKey(), requestId: uuid("request_id").notNull().references(() => publicationUpdateRequests.id, {onDelete:"cascade"}),
  actorId: uuid("actor_id").references(() => users.id, {onDelete:"set null"}),
  state: text("state").notNull(), message: text("message").notNull(),
  inputHash: text("input_hash").notNull(), version: integer("version").notNull(), createdAt: now("created_at"),
}, t => [index("publication_update_events_request_idx").on(t.requestId,t.createdAt)]);

/* ------------------------------ editorial featured placements */
export const featuredPlacements = pgTable("featured_placements", {
  id: uuid("id").primaryKey().defaultRandom(),
  slotKey: text("slot_key").notNull(), position: integer("position").notNull(),
  postId: uuid("post_id").notNull().references(() => posts.id, {onDelete:"restrict"}),
  startsAt: ts("starts_at").notNull(), endsAt: ts("ends_at"),
  state: text("state").notNull().default("scheduled"),
  endedAt: ts("ended_at"), endReason: text("end_reason"),
  version: integer("version").notNull().default(1),
  createdBy: uuid("created_by").references(() => users.id,{onDelete:"set null"}),
  updatedBy: uuid("updated_by").references(() => users.id,{onDelete:"set null"}),
  createdAt: now("created_at"), updatedAt: now("updated_at"),
}, t => [index("featured_slot_position_idx").on(t.slotKey,t.position,t.startsAt),index("featured_post_idx").on(t.postId),index("featured_state_idx").on(t.state)]);

/* ------------------------------ Global Watch editorial status and settings */
export const globeStatusEntries = pgTable("globe_status_entries", {
 id: uuid("id").primaryKey().defaultRandom(),
 countryId: text("country_id").notNull().references(()=>locations.id,{onDelete:"restrict"}),
 regionName: text("region_name").notNull().default(""),
 status: text("status").notNull(), note: text("note").notNull(),
 startsAt: ts("starts_at").notNull(), reviewBy: ts("review_by").notNull(), endedAt: ts("ended_at"),
 linkedItems: jsonb("linked_items").notNull().default(sql`'[]'::jsonb`).$type<{kind:"article"|"report"|"research"|"newsroom";id:string}[]>(),
 version: integer("version").notNull().default(1),
 createdBy: uuid("created_by").references(()=>users.id,{onDelete:"set null"}),
 updatedBy: uuid("updated_by").references(()=>users.id,{onDelete:"set null"}),
 createdAt: now("created_at"), updatedAt: now("updated_at"),
},t=>[index("globe_status_country_idx").on(t.countryId),index("globe_status_review_idx").on(t.endedAt,t.reviewBy)]);
export const globeSettings = pgTable("globe_settings", {
 id: text("id").primaryKey(), defaultRange: text("default_range").notNull().default("90"),
 coverageOn: boolean("coverage_on").notNull().default(true), statusOn: boolean("status_on").notNull().default(true), bordersOn: boolean("borders_on").notNull().default(true),
 rotationSpeed: doublePrecision("rotation_speed").notNull().default(5), homeEnabled: boolean("home_enabled").notNull().default(true),
 disclaimer: text("disclaimer").notNull(), version: integer("version").notNull().default(1),
 updatedBy: uuid("updated_by").references(()=>users.id,{onDelete:"set null"}), updatedAt: now("updated_at"),
});


/* ------------------------------------------- dynamic editorial classification */
export const taxonomyCategories = pgTable("taxonomy_categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(), parentId: uuid("parent_id"),
  name: text("name").notNull(), slug: text("slug").notNull(),
  description: text("description").notNull().default(""),
  heroMediaId: uuid("hero_media_id").references(() => media.id, { onDelete: "restrict" }),
  iconMediaId: uuid("icon_media_id").references(() => media.id, { onDelete: "restrict" }),
  seoTitle: text("seo_title").notNull().default(""), seoDescription: text("seo_description").notNull().default(""),
  active: boolean("active").notNull().default(false), showInNav: boolean("show_in_nav").notNull().default(true),
  showQuickAccess: boolean("show_quick_access").notNull().default(false), showHomeDesk: boolean("show_home_desk").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0), version: integer("version").notNull().default(1),
  legacy: boolean("legacy").notNull().default(false), mergedIntoId: uuid("merged_into_id"), deletedAt: ts("deleted_at"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: now("created_at"), updatedAt: now("updated_at"),
}, t => [
  uniqueIndex("taxonomy_category_slug").on(t.kind, sql`coalesce(${t.parentId}::text, '')`, t.slug),
  uniqueIndex("taxonomy_category_name").on(t.kind, sql`coalesce(${t.parentId}::text, '')`, sql`lower(${t.name})`),
  index("taxonomy_parent_order").on(t.parentId, t.sortOrder),
]);

/** Every used category path stays reserved and resolves through its stable identity. */
export const taxonomyAliases = pgTable("taxonomy_aliases", {
  path: text("path").primaryKey(),
  categoryId: uuid("category_id").notNull().references(() => taxonomyCategories.id, { onDelete: "restrict" }),
  createdAt: now("created_at"),
});

/** Tag aliases project editorial renames/removals without rewriting frozen versions. */
export const taxonomyTags = pgTable("taxonomy_tags", {
 id:uuid("id").primaryKey(),key:text("key").notNull().unique(),name:text("name").notNull(),
 version:integer("version").notNull().default(1),mergedIntoId:uuid("merged_into_id"),deletedAt:ts("deleted_at"),
 createdBy:uuid("created_by").references(()=>users.id,{onDelete:"set null"}),updatedBy:uuid("updated_by").references(()=>users.id,{onDelete:"set null"}),
 createdAt:now("created_at"),updatedAt:now("updated_at"),
});
export const taxonomyTagAliases=pgTable("taxonomy_tag_aliases",{
 key:text("key").primaryKey(),tagId:uuid("tag_id").notNull().references(()=>taxonomyTags.id,{onDelete:"restrict"}),createdAt:now("created_at"),
});

/* ------------------------------------------ private workspace notifications */
export const notifications=pgTable("notifications",{
 id:uuid("id").primaryKey().defaultRandom(),userId:uuid("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
 kind:text("kind").notNull(),category:text("category").notNull(),title:text("title").notNull(),body:text("body").notNull(),href:text("href").notNull(),
 templateKey:text("template_key"),templateVariables:jsonb("template_variables").$type<Record<string,string>>(),
 requiresPermission:text("requires_permission"),reviewId:uuid("review_id").references(()=>reviewAssignments.id,{onDelete:"cascade"}),
 dedupeKey:text("dedupe_key").notNull(),readAt:ts("read_at"),emailState:text("email_state").notNull().default("none"),createdAt:now("created_at"),
},t=>[uniqueIndex("notifications_user_dedupe_idx").on(t.userId,t.dedupeKey),index("notifications_user_created_idx").on(t.userId,t.createdAt,t.id),index("notifications_digest_idx").on(t.emailState,t.createdAt)]);
export const notificationPreferences=pgTable("notification_preferences",{
 userId:uuid("user_id").primaryKey().references(()=>users.id,{onDelete:"cascade"}),
 email:jsonb("email").$type<Record<string,boolean>>().notNull().default(sql`'{}'::jsonb`),dailyDigest:boolean("daily_digest").notNull().default(false),
 version:integer("version").notNull().default(1),updatedAt:now("updated_at"),
});
export const platformSettings=pgTable("platform_settings",{
 key:text("key").primaryKey(),value:jsonb("value").$type<Record<string,unknown>|unknown[]>().notNull(),version:integer("version").notNull().default(1),
 updatedBy:uuid("updated_by").references(()=>users.id,{onDelete:"set null"}),updatedAt:now("updated_at"),
});

/* --------------------------------------- staff card verification (no personal holder data) */
export const idCards=pgTable("id_cards",{
 id:uuid("id").primaryKey(),cardId:citext("card_id").notNull().unique(),designation:text("designation").notNull(),
 token:text("token").notNull().unique(),active:boolean("active").notNull().default(true),version:integer("version").notNull().default(1),
 scanCount:bigint("scan_count",{mode:"number"}).notNull().default(0),firstScannedAt:ts("first_scanned_at"),lastScannedAt:ts("last_scanned_at"),
 createdBy:uuid("created_by").references(()=>users.id,{onDelete:"set null"}),updatedBy:uuid("updated_by").references(()=>users.id,{onDelete:"set null"}),
 createdAt:now("created_at"),updatedAt:now("updated_at"),
},t=>[index("id_cards_created_idx").on(t.createdAt,t.id),index("id_cards_status_idx").on(t.active,t.createdAt)]);
export const idCardScans=pgTable("id_card_scans",{
 id:bigserial("id",{mode:"number"}).primaryKey(),cardId:uuid("card_id").notNull().references(()=>idCards.id,{onDelete:"cascade"}),
 country:text("country"),scannedAt:now("scanned_at"),
},t=>[index("id_card_scans_card_date_idx").on(t.cardId,t.scannedAt),index("id_card_scans_retention_idx").on(t.scannedAt)]);
export const idCardScanDays=pgTable("id_card_scan_days",{
 cardId:uuid("card_id").notNull().references(()=>idCards.id,{onDelete:"cascade"}),day:date("day",{mode:"string"}).notNull(),
 count:bigint("count",{mode:"number"}).notNull().default(0),countries:jsonb("countries").$type<Record<string,number>>().notNull().default(sql`'{}'::jsonb`),
 auditedAt:ts("audited_at"),
},t=>[primaryKey({columns:[t.cardId,t.day]}),index("id_card_scan_days_pending_idx").on(t.auditedAt,t.day)]);

/* Public enquiries: originals are immutable; staff history is append-only. */
export const inboxThreads=pgTable("inbox_threads",{
 id:uuid("id").primaryKey().defaultRandom(),number:bigserial("number",{mode:"number"}).notNull().unique(),
 source:text("source").notNull(),pageUrl:text("page_url").notNull(),name:text("name").notNull(),email:text("email").notNull(),subject:text("subject").notNull(),
 fields:jsonb("fields").$type<Record<string,unknown>>().notNull(),status:text("status").notNull().default("new"),
 assignedTo:uuid("assigned_to").references(()=>users.id,{onDelete:"set null"}),attachmentId:uuid("attachment_id").references(()=>privateFiles.id,{onDelete:"restrict"}),
 country:text("country"),ipHash:text("ip_hash"),emailHash:text("email_hash").notNull(),
 requestId:uuid("request_id").notNull().unique(),requestHash:text("request_hash").notNull(),privacyVersion:text("privacy_version").notNull(),
 acknowledgementId:uuid("acknowledgement_id").references(()=>emailOutbox.id,{onDelete:"set null"}),acknowledgementState:text("acknowledgement_state").notNull().default("not_configured"),
 version:integer("version").notNull().default(1),createdAt:now("created_at"),updatedAt:now("updated_at"),
},t=>[index("inbox_source_created_idx").on(t.source,t.createdAt,t.id),index("inbox_status_assigned_idx").on(t.status,t.assignedTo)]);
export const inboxEntries=pgTable("inbox_entries",{
 id:uuid("id").primaryKey().defaultRandom(),threadId:uuid("thread_id").notNull().references(()=>inboxThreads.id,{onDelete:"cascade"}),
 kind:text("kind").notNull(),body:text("body").notNull(),actorId:uuid("actor_id").references(()=>users.id,{onDelete:"set null"}),actorName:text("actor_name").notNull(),
 mailId:uuid("mail_id").references(()=>emailOutbox.id,{onDelete:"set null"}),fromAddress:text("from_address"),deliveryState:text("delivery_state"),threadVersion:integer("thread_version"),requestId:uuid("request_id"),createdAt:now("created_at"),
},t=>[index("inbox_entries_thread_idx").on(t.threadId,t.createdAt,t.id),uniqueIndex("inbox_entries_request_idx").on(t.threadId,t.requestId)]);
export const inboxBlocks=pgTable("inbox_blocks",{
 id:uuid("id").primaryKey().defaultRandom(),threadId:uuid("thread_id").notNull().references(()=>inboxThreads.id,{onDelete:"cascade"}),
 kind:text("kind").notNull(),hash:text("hash").notNull(),active:boolean("active").notNull().default(true),createdAt:now("created_at"),
},t=>[uniqueIndex("inbox_blocks_thread_kind_idx").on(t.threadId,t.kind),index("inbox_blocks_lookup_idx").on(t.kind,t.hash,t.active)]);
/* Fixed registry from FRD15. Campaign booking is a separate module. */
export const adSlots=pgTable("ad_slots",{
 key:text("key").primaryKey(),active:boolean("active").notNull().default(true),version:integer("version").notNull().default(1),updatedAt:now("updated_at"),
});

/* ------------------------------------- advertising bookings and private creatives */
export const adCampaigns=pgTable("ad_campaigns",{
 id:uuid("id").primaryKey().defaultRandom(),sequence:bigserial("sequence",{mode:"number"}).notNull(),number:text("number").notNull().unique(),brand:text("brand").notNull(),name:text("name").notNull(),notes:text("notes").notNull().default(""),
 contactName:text("contact_name").notNull().default(""),contactEmail:text("contact_email").notNull().default(""),enquiryId:uuid("enquiry_id").references(()=>inboxThreads.id,{onDelete:"restrict"}),
 state:text("state").notNull().default("draft"),version:integer("version").notNull().default(1),requestHash:text("request_hash").notNull(),
 createdBy:uuid("created_by").references(()=>users.id,{onDelete:"set null"}),updatedBy:uuid("updated_by").references(()=>users.id,{onDelete:"set null"}),createdAt:now("created_at"),updatedAt:now("updated_at"),
},t=>[index("ad_campaign_state_idx").on(t.state,t.createdAt),index("ad_campaign_enquiry_idx").on(t.enquiryId)]);
export const adCreatives=pgTable("ad_creatives",{
 id:uuid("id").primaryKey().defaultRandom(),slotKey:text("slot_key").notNull().references(()=>adSlots.key,{onDelete:"restrict"}),variant:text("variant").notNull(),storageKey:text("storage_key").notNull().unique(),originalName:text("original_name").notNull(),mime:text("mime").notNull(),bytes:integer("bytes").notNull(),width:integer("width").notNull(),height:integer("height").notNull(),frames:integer("frames").notNull().default(1),durationMs:integer("duration_ms").notNull().default(0),sha256:text("sha256").notNull(),uploadedBy:uuid("uploaded_by").references(()=>users.id,{onDelete:"set null"}),createdAt:now("created_at"),
},t=>[index("ad_creative_owner_idx").on(t.uploadedBy,t.createdAt)]);
export const adPlacements=pgTable("ad_placements",{
 id:uuid("id").primaryKey().defaultRandom(),campaignId:uuid("campaign_id").notNull().references(()=>adCampaigns.id,{onDelete:"restrict"}),slotKey:text("slot_key").notNull().references(()=>adSlots.key,{onDelete:"restrict"}),startsAt:ts("starts_at").notNull(),endsAt:ts("ends_at").notNull(),removedAt:ts("removed_at"),createdAt:now("created_at"),updatedAt:now("updated_at"),
},t=>[index("ad_placement_slot_window_idx").on(t.slotKey,t.startsAt,t.endsAt),index("ad_placement_campaign_idx").on(t.campaignId)]);
export const adPlacementSlides=pgTable("ad_placement_slides",{
 id:uuid("id").primaryKey().defaultRandom(),placementId:uuid("placement_id").notNull().references(()=>adPlacements.id,{onDelete:"restrict"}),position:integer("position").notNull(),desktopId:uuid("desktop_id").notNull().references(()=>adCreatives.id,{onDelete:"restrict"}),mobileId:uuid("mobile_id").references(()=>adCreatives.id,{onDelete:"restrict"}),alt:text("alt").notNull(),url:text("url").notNull().default(""),newTab:boolean("new_tab").notNull().default(true),removedAt:ts("removed_at"),
},t=>[index("ad_slide_placement_idx").on(t.placementId,t.position)]);

/* First-party measurement. Raw events are monthly-partitioned by the migration. */
export const analyticsEvents=pgTable("analytics_events",{
 id:uuid("id").notNull().defaultRandom(),at:now("at"),kind:text("kind").notNull(),
 campaignId:uuid("campaign_id"),placementId:uuid("placement_id"),slideId:uuid("slide_id"),
 visitorHash:text("visitor_hash").notNull(),ip:text("ip"),country:text("country"),device:text("device").notNull(),
 sessionStart:boolean("session_start").notNull().default(false),pageViewId:uuid("page_view_id"),sessionId:uuid("session_id"),path:text("path"),itemId:uuid("item_id"),itemKind:text("item_kind"),topic:text("topic"),subtopic:text("subtopic"),contentLabel:text("content_label"),
 region:text("region"),city:text("city"),browser:text("browser"),os:text("os"),screen:text("screen"),referrer:text("referrer"),acquisition:text("acquisition"),utmSource:text("utm_source"),utmMedium:text("utm_medium"),utmCampaign:text("utm_campaign"),
 returning:boolean("returning").notNull().default(false),duration:integer("duration").notNull().default(0),scrollDepth:integer("scroll_depth").notNull().default(0),value:text("value"),resultCount:integer("result_count"),
},t=>[primaryKey({columns:[t.id,t.at]}),index("analytics_event_campaign_at_idx").on(t.campaignId,t.at),index("analytics_event_at_idx").on(t.at),index("analytics_event_item_at_idx").on(t.itemId,t.at),index("analytics_event_view_idx").on(t.pageViewId),index("analytics_event_session_at_idx").on(t.sessionId,t.at)]);
export const analyticsReceipts=pgTable("analytics_receipts",{
 key:text("key").primaryKey(),createdAt:now("created_at"),expiresAt:ts("expires_at").notNull(),
},t=>[index("analytics_receipt_expiry_idx").on(t.expiresAt)]);
export const adDailyStats=pgTable("ad_daily_stats",{
 day:date("day",{mode:"string"}).notNull(),campaignId:uuid("campaign_id").notNull(),dimension:text("dimension").notNull(),key:text("key").notNull(),
 impressions:bigint("impressions",{mode:"number"}).notNull().default(0),clicks:bigint("clicks",{mode:"number"}).notNull().default(0),uniqueViewers:bigint("unique_viewers",{mode:"number"}).notNull().default(0),
},t=>[primaryKey({columns:[t.day,t.campaignId,t.dimension,t.key]}),index("ad_daily_campaign_idx").on(t.campaignId,t.day)]);

/* Measurement leases contain no raw IP or account identity and expire automatically. */
export const analyticsSessions=pgTable("analytics_sessions",{
 key:text("key").primaryKey(),id:uuid("id").notNull(),startedAt:now("started_at"),lastAt:now("last_at"),expiresAt:ts("expires_at").notNull(),
},t=>[index("analytics_session_expiry_idx").on(t.expiresAt)]);
export const analyticsViews=pgTable("analytics_views",{
 id:uuid("id").primaryKey(),binding:text("binding").notNull(),path:text("path").notNull(),sessionId:uuid("session_id").notNull(),context:jsonb("context").$type<Record<string,unknown>>().notNull(),
 startedAt:now("started_at"),updatedAt:now("updated_at"),expiresAt:ts("expires_at").notNull(),duration:integer("duration").notNull().default(0),scrollDepth:integer("scroll_depth").notNull().default(0),
},t=>[index("analytics_view_expiry_idx").on(t.expiresAt)]);
export const analyticsReadLocks=pgTable("analytics_read_locks",{
 key:text("key").primaryKey(),expiresAt:ts("expires_at").notNull(),
},t=>[index("analytics_read_expiry_idx").on(t.expiresAt)]);
export const itemReadCounts=pgTable("item_read_counts",{
 itemId:uuid("item_id").notNull(),itemKind:text("item_kind").notNull(),reads:bigint("reads",{mode:"number"}).notNull().default(0),updatedAt:now("updated_at"),
},t=>[primaryKey({columns:[t.itemId,t.itemKind]})]);
export const dailyPageStats=pgTable("daily_page_stats",{
 day:date("day",{mode:"string"}).notNull(),path:text("path").notNull(),views:bigint("views",{mode:"number"}).notNull(),visitors:bigint("visitors",{mode:"number"}).notNull(),sessions:bigint("sessions",{mode:"number"}).notNull(),duration:bigint("duration",{mode:"number"}).notNull(),
},t=>[primaryKey({columns:[t.day,t.path]})]);
export const dailyItemStats=pgTable("daily_item_stats",{
 firstWeekReads:bigint("first_week_reads",{mode:"number"}).notNull().default(0),
 day:date("day",{mode:"string"}).notNull(),itemId:uuid("item_id").notNull(),itemKind:text("item_kind").notNull(),reads:bigint("reads",{mode:"number"}).notNull(),views:bigint("views",{mode:"number"}).notNull(),shares:bigint("shares",{mode:"number"}).notNull(),downloads:bigint("downloads",{mode:"number"}).notNull(),duration:bigint("duration",{mode:"number"}).notNull(),
},t=>[primaryKey({columns:[t.day,t.itemId,t.itemKind]}),index("daily_item_stats_item_idx").on(t.itemId,t.day)]);
export const dailyGeoStats=pgTable("daily_geo_stats",{
 day:date("day",{mode:"string"}).notNull(),country:text("country").notNull(),region:text("region").notNull(),city:text("city").notNull(),views:bigint("views",{mode:"number"}).notNull(),reads:bigint("reads",{mode:"number"}).notNull(),visitors:bigint("visitors",{mode:"number"}).notNull(),
},t=>[primaryKey({columns:[t.day,t.country,t.region,t.city]})]);
export const hourlyTraffic=pgTable("hourly_traffic",{
 day:date("day",{mode:"string"}).notNull(),hour:integer("hour").notNull(),views:bigint("views",{mode:"number"}).notNull(),reads:bigint("reads",{mode:"number"}).notNull(),visitors:bigint("visitors",{mode:"number"}).notNull(),sessions:bigint("sessions",{mode:"number"}).notNull(),
},t=>[primaryKey({columns:[t.day,t.hour]})]);
export const analyticsDailyTotals=pgTable("analytics_daily_totals",{
 day:date("day",{mode:"string"}).primaryKey(),data:jsonb("data").$type<Record<string,unknown>>().notNull(),updatedAt:now("updated_at"),
});

/** Public YouTube metadata; editorial controls are retained independently of sync. */
export const videos=pgTable("videos",{
 id:text("id").primaryKey(),channelId:text("channel_id").notNull(),title:text("title").notNull(),description:text("description").notNull().default(""),publishedAt:ts("published_at").notNull(),durationSeconds:integer("duration_seconds").notNull(),thumbnailUrl:text("thumbnail_url").notNull(),viewCount:bigint("view_count",{mode:"number"}),playlistIds:text("playlist_ids").array().notNull().default(sql`'{}'`),available:boolean("available").notNull().default(true),embeddable:boolean("embeddable").notNull().default(true),hidden:boolean("hidden").notNull().default(false),pinRank:integer("pin_rank"),version:integer("version").notNull().default(1),fetchedAt:now("fetched_at"),updatedBy:uuid("updated_by").references(()=>users.id,{onDelete:"set null"}),
},t=>[index("videos_channel_published_idx").on(t.channelId,t.publishedAt)]);
export const videoPlaylists=pgTable("video_playlists",{
 id:text("id").primaryKey(),channelId:text("channel_id").notNull(),title:text("title").notNull(),description:text("description").notNull().default(""),position:integer("position").notNull().default(0),fetchedAt:now("fetched_at"),
});
export const videoSync=pgTable("video_sync",{
 channelId:text("channel_id").primaryKey(),attemptedAt:ts("attempted_at"),succeededAt:ts("succeeded_at"),status:text("status").notNull().default("never"),error:text("error"),videoCount:integer("video_count").notNull().default(0),
});

/** Fixed-template page content; drafts never substitute for published content. */
export const sitePages=pgTable("site_pages",{
 key:text("key").primaryKey(),version:integer("version").notNull().default(1),draft:jsonb("draft").$type<import('@psf/site-content').PageDocument>(),published:jsonb("published").$type<import('@psf/site-content').PageDocument>(),updatedAt:now("updated_at"),updatedBy:uuid("updated_by").references(()=>users.id,{onDelete:"set null"}),publishedAt:ts("published_at"),publishedBy:uuid("published_by").references(()=>users.id,{onDelete:"set null"}),
});
export const sitePageRevisions=pgTable("site_page_revisions",{
 id:uuid("id").primaryKey().defaultRandom(),pageKey:text("page_key").notNull().references(()=>sitePages.key,{onDelete:"restrict"}),version:integer("version").notNull(),content:jsonb("content").$type<import('@psf/site-content').PageDocument>().notNull(),changedFields:text("changed_fields").array().notNull(),reason:text("reason").notNull(),createdAt:now("created_at"),createdBy:uuid("created_by").references(()=>users.id,{onDelete:"set null"}),policyReviewed:boolean("policy_reviewed").notNull().default(false),
},t=>[uniqueIndex("site_page_revision_version_idx").on(t.pageKey,t.version)]);
export const sitePageMedia=pgTable("site_page_media",{
 pageKey:text("page_key").notNull().references(()=>sitePages.key,{onDelete:"restrict"}),stage:text("stage").notNull(),mediaId:uuid("media_id").notNull().references(()=>media.id,{onDelete:"restrict"}),
},t=>[primaryKey({columns:[t.pageKey,t.stage,t.mediaId]}),index("site_page_media_asset_idx").on(t.mediaId)]);

/** Private per-account Admin listing preferences; never a record access grant. */
export const workspaceViews=pgTable("workspace_views",{
 id:uuid("id").primaryKey(),userId:uuid("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),module:text("module").notNull(),name:citext("name").notNull(),config:jsonb("config").$type<import('../../../shared/workspace-tables').TableViewConfig>().notNull(),version:integer("version").notNull().default(1),createdAt:now("created_at"),updatedAt:now("updated_at"),
},t=>[uniqueIndex("workspace_view_owner_name_idx").on(t.userId,t.module,t.name),index("workspace_view_owner_idx").on(t.userId)]);


/** Short-lived encrypted self-service data exports; metadata contains no bearer link. */
export const accountExports = pgTable("account_exports", {
  id: uuid("id").primaryKey(), userId: uuid("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
  state: text("state").notNull().default("queued"), identityRevision: text("identity_revision").notNull(),
  payload: text("payload"), tokenHash: text("token_hash"), mailId: uuid("mail_id"),
  attempts: integer("attempts").notNull().default(0), error: text("error"),
  readyAt: ts("ready_at"), expiresAt: ts("expires_at"), createdAt: now("created_at"),
},t=>[index("account_exports_user_created_idx").on(t.userId,t.createdAt),index("account_exports_state_idx").on(t.state,t.createdAt)]);

/** Deletion requests are reviewable cases. No automatic account or publication erasure. */
export const accountRequests = pgTable("account_requests", {
  id: uuid("id").primaryKey(), userId: uuid("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}),
  state: text("state").notNull().default("pending"), reason: text("reason").notNull(),
  version: integer("version").notNull().default(1), createdAt: now("created_at"), updatedAt: now("updated_at"),
},t=>[index("account_requests_state_idx").on(t.state,t.createdAt),index("account_requests_user_idx").on(t.userId,t.createdAt),uniqueIndex("account_requests_one_open_idx").on(t.userId).where(sql`${t.state} in ('pending','in_review','waiting_owner')`)]);
export const accountRequestEvents = pgTable("account_request_events", {
  id: uuid("id").primaryKey(), requestId: uuid("request_id").notNull().references(()=>accountRequests.id,{onDelete:"cascade"}),
  actorId: uuid("actor_id").references(()=>users.id,{onDelete:"set null"}), kind: text("kind").notNull(), message: text("message").notNull(), createdAt: now("created_at"),
},t=>[index("account_request_events_request_idx").on(t.requestId,t.createdAt)]);
export const accountOnboarding = pgTable("account_onboarding", {
  userId: uuid("user_id").primaryKey().references(()=>users.id,{onDelete:"cascade"}),
  agreementReadVersion: text("agreement_read_version"), agreementReadAt: ts("agreement_read_at"), dismissedAt: ts("dismissed_at"), updatedAt: now("updated_at"),
});

/** Report codes stay reserved through corrections and retained publication history. */
export const reportNumberCounters = pgTable("report_number_counters", {
  year: integer("year").primaryKey(), sequence: integer("sequence").notNull(),
}, t => [check("report_counter_bounds", sql`${t.year} between 1900 and 9999 and ${t.sequence} between 1 and 99999999`)]);
export const reportNumbers = pgTable("report_numbers", {
  number: text("number").primaryKey(),
  postId: uuid("post_id").references(() => posts.id, {onDelete:"set null"}),
  createdAt: now("created_at"),
}, t => [index("report_numbers_post_idx").on(t.postId), check("report_number_format", sql`${t.number} ~ '^PSF-R-[0-9]{4}-[0-9]{3,8}$'`)]);

/** Rebuildable public search projection. Original publications and archive files remain authoritative. */
const tsvector=customType<{data:string}>({dataType:()=> 'tsvector'});
export const publicSearchState=pgTable('public_search_state',{
 id:integer('id').primaryKey().default(1),sourceRevision:bigint('source_revision',{mode:'number'}).notNull().default(0),indexedRevision:bigint('indexed_revision',{mode:'number'}).notNull().default(-1),indexedAt:ts('indexed_at'),refreshAfter:ts('refresh_after'),
},t=>[check('public_search_singleton',sql`${t.id}=1`)]);
export const publicSearchDocuments=pgTable('public_search_documents',{
 key:text('key').primaryKey(),kind:text('kind').notNull(),slug:text('slug').notNull(),contentId:uuid('content_id'),
 title:text('title').notNull(),summary:text('summary').notNull(),meta:text('meta').notNull(),body:text('body').notNull(),
 topic:text('topic').notNull().default(''),subtopic:text('subtopic').notNull().default(''),label:text('label').notNull().default(''),categoryId:uuid('category_id'),categoryParentId:uuid('category_parent_id'),publishedAt:ts('published_at'),
 authors:text('authors').array().notNull().default(sql`'{}'::text[]`),institutions:text('institutions').array().notNull().default(sql`'{}'::text[]`),tags:text('tags').array().notNull().default(sql`'{}'::text[]`),countries:jsonb('countries').notNull().$type<{code:string;name:string}[]>().default([]),
 payload:jsonb('payload').notNull().$type<import('@psf/contracts').PublicBrowseItem|{key:string;title:string;href:string;description:string}>(),
 vector:tsvector('vector').generatedAlwaysAs(sql`setweight(to_tsvector('english'::regconfig, title),'A') || setweight(to_tsvector('english'::regconfig, summary),'B') || setweight(to_tsvector('english'::regconfig, meta),'C') || setweight(to_tsvector('english'::regconfig, body),'D')`),
},t=>[index('public_search_vector_idx').using('gin',t.vector),index('public_search_kind_date_idx').on(t.kind,t.publishedAt,t.key),index('public_search_content_idx').on(t.contentId),index('public_search_topic_idx').on(t.topic,t.subtopic),check('public_search_kind_check',sql`${t.kind} in ('article','report','research','newsroom','author','topic')`)]);
export const publicSearchTerms=pgTable('public_search_terms',{
 term:text('term').primaryKey(),
},t=>[index('public_search_terms_trgm_idx').using('gin',sql`${t.term} gin_trgm_ops`)]);

/** Permanent public URL redirects, with explicit disable and immutable audit history. */
export const siteRedirects=pgTable('site_redirects',{
 id:uuid('id').primaryKey(),fromPath:text('from_path').notNull(),toPath:text('to_path').notNull(),enabled:boolean('enabled').notNull().default(true),version:integer('version').notNull().default(1),reason:text('reason').notNull(),createdAt:now('created_at'),updatedAt:now('updated_at'),updatedBy:uuid('updated_by').references(()=>users.id,{onDelete:'set null'}),
},t=>[uniqueIndex('site_redirects_source_idx').on(t.fromPath),check('site_redirect_version_positive',sql`${t.version}>0`),check('site_redirect_not_self',sql`${t.fromPath}<>${t.toPath}`)]);

/** One operational status row per worker. Never contains payloads, recipients or stack traces. */
export const backgroundJobs=pgTable('background_jobs',{
 key:text('key').primaryKey(),startedAt:ts('started_at'),heartbeatAt:ts('heartbeat_at'),finishedAt:ts('finished_at'),succeededAt:ts('succeeded_at'),
 running:boolean('running').notNull().default(false),consecutiveFailures:integer('consecutive_failures').notNull().default(0),attempts:integer('attempts').notNull().default(0),durationMs:integer('duration_ms'),failureCode:text('failure_code'),
});
