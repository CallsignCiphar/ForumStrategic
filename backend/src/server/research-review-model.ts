import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { blindMetadata } from "./submission-access";
export type ReviewModel = "legacy_double_blind" | "academic_psf";
export type ReviewerSlot = "academic" | "psf";
export const reviewerRole = { academic: "academic_reviewer", psf: "psf_reviewer" } as const;
export const reviewerSlotLabel = (slot: ReviewerSlot) => slot === "academic" ? "Reviewer 1 (academic)" : "Reviewer 2 (PSF)";
export function hasRequiredReviewSlots(submission: { reviewModel?: string }, reviews: { slot?: string | null }[]) {
  return submission.reviewModel === "academic_psf" ? reviews.length === 2 &&
    reviews.some(r => r.slot === "academic") && reviews.some(r => r.slot === "psf") : reviews.length >= 2;
}
/** Only public professional identity. Neither email, ID documents nor private cover notes enter reviewer views. */
export async function reviewerAuthor(reader: Pick<typeof db, "select">, submission: { reviewModel: ReviewModel; authorId: string }) {
  if (submission.reviewModel !== "academic_psf") return null;
  const [author] = await reader.select({ name: schema.users.name, institution: schema.profiles.affiliation, designation: schema.profiles.title })
    .from(schema.users).leftJoin(schema.profiles, eq(schema.profiles.userId, schema.users.id)).where(eq(schema.users.id, submission.authorId));
  return author || null;
}
export function reviewerMetadata(model: ReviewModel, metadata: Record<string, unknown> | null | undefined) {
  const projected = blindMetadata(metadata);
  if (!projected || model !== "academic_psf") return projected;
  const coauthors = (metadata?.details as Record<string, unknown>)?.coauthors;
  return { ...projected, details: { ...projected.details, coauthors: Array.isArray(coauthors) ? coauthors.map(person => ({
    name: typeof person?.name === "string" ? person.name : "",
    institution: typeof person?.institution === "string" ? person.institution : "",
  })) : [] } };
}
