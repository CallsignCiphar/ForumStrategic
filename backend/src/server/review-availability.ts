type Assignment = { status: string; version: number; createdAt: Date };
type Manuscript = { status: string; currentVersion: number };

/** Derived availability preserves historical reviews without offering impossible actions. */
export function reviewAvailability(review: Assignment, submission: Manuscript, now = Date.now()) {
  if (["deleted","removed_ban"].includes(submission.status)) return {state:"closed",canOpen:false,canRespond:false,reason:"This manuscript is no longer available."};
  if (["cancelled", "declined"].includes(review.status)) return { state: "closed", canOpen: false, canRespond: false, reason: review.status === "declined" ? "You declined this assignment." : "The editorial team closed this assignment." };
  if (review.status === "invited" && review.createdAt.getTime() + 5 * 86400000 <= now) return { state: "closed", canOpen: false, canRespond: false, reason: "This invitation expired. Contact the editorial team if you would still like to review it." };
  if (review.status === "submitted") return { state: "completed", canOpen: true, canRespond: false, reason: null };
  if (review.version !== submission.currentVersion || !["submitted", "desk_review", "in_review"].includes(submission.status)) return { state: "closed", canOpen: true, canRespond: false, reason: "This review round is closed. You can still read your saved feedback." };
  return { state: "open", canOpen: true, canRespond: true, reason: null };
}
