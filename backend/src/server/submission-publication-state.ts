import {availabilityStatus} from '../../../shared/publication-availability';
import { sql } from "drizzle-orm";
import { schema } from "@/db/client";
/** Preserve workflow approvals while showing the actual availability of the linked publication. */
export function displayedSubmissionStatus(status:string,post?:{active?:boolean;reactivationRequestedAt?:unknown;status:string;publishedAt:Date|null;retraction?:unknown}|null) {
  if(post?.status==="published"&&post.active===false)return availabilityStatus(post);
  if(post?.status==="published"&&post.retraction)return "retracted";
  if(status==="approved"&&post?.status==="scheduled")return "scheduled";
  if(status!=="published"||!post||post.status==="published")return status;
  return post.status==="archived"||post.status==="draft"&&post.publishedAt?"unpublished":post.status;
}
export const displayedSubmissionStatusSql=sql<string>`case when ${schema.submissions.status}='approved' and exists(select 1 from ${schema.posts} where ${schema.posts.id}=${schema.submissions.publishedPostId} and ${schema.posts.status}='scheduled') then 'scheduled'
  when ${schema.submissions.status}='published' then coalesce(
  (select case when ${schema.posts.status}='published' and ${schema.posts.active}=false then case when ${schema.posts.reactivationRequestedAt} is not null then 'pending_reactivation' else 'inactive' end when ${schema.posts.status}='published' and ${schema.posts.retraction} is not null then 'retracted' when ${schema.posts.status}='archived' or (${schema.posts.status}='draft' and ${schema.posts.publishedAt} is not null)
    then 'unpublished' else ${schema.posts.status}::text end from ${schema.posts} where ${schema.posts.id}=${schema.submissions.publishedPostId}),
  ${schema.submissions.status}::text) else ${schema.submissions.status}::text end`;
