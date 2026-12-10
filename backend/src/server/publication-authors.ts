import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import type { LiveSnapshot } from "@/db/schema";
import { authorEmailKey } from "./email-blocklist";
import { conflict } from "./http";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Post = typeof schema.posts.$inferSelect;
export const isSuperAdmin = (u: { roles: string[]; platformRoles: {key:string}[] }) => u.roles.includes("super_admin") || u.platformRoles.some(r => r.key === "super_admin");

/** A PSF desk item has no personal author, so its writer keeps managing it while they still hold the family's write_direct permission. */
export function isDeskOwner(u:{id:string;permissions:{has(p:string):boolean}},p:{authorId:string|null},s:{authorId:string}|undefined,family:string){
  return p.authorId===null&&!!s&&s.authorId===u.id&&family!=="research"&&u.permissions.has(`${family}.write_direct`);
}

/** Resolve identities against the publication's frozen version, never a newer working draft. */
export async function indexPostAuthors(tx: Tx, post: Post, details?: Record<string, unknown>, persist = true) {
  const existing = await tx.select().from(schema.postAuthors).where(eq(schema.postAuthors.postId, post.id)).orderBy(schema.postAuthors.position);
  const publication = post.live?.publication ?? post.publication;
  if (existing.length && existing.every(a=>a.publicationVersion===(publication?.version??null))) return existing;
  if (!post.authorId && !publication?.authors.length) return [];
  if (!details && publication) {
    const [s] = await tx.select({id:schema.submissions.id}).from(schema.submissions).where(eq(schema.submissions.publishedPostId,post.id));
    const [v] = s ? await tx.select({metadata:schema.submissionVersions.metadata}).from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,publication.version))) : [];
    details = v?.metadata?.details as Record<string, unknown> | undefined;
  }
  const coauthors = Array.isArray(details?.coauthors) ? details.coauthors : [];
  const users = await tx.select({id:schema.users.id,email:schema.users.email,status:schema.users.status}).from(schema.users);
  const byEmail = new Map(users.map(u => [authorEmailKey(u.email),u]));
  const blocked = new Set((await tx.select({key:schema.blockedEmails.emailHash}).from(schema.blockedEmails)).map(b=>b.key));
  const count = publication?.authors.length || 1;
  const authors = Array.from({length:count}, (_, position) => {
    const raw = position ? coauthors[position-1] : null;
    const email = raw && typeof raw === "object" && typeof raw.email === "string" ? raw.email : "";
    const user = position ? (raw && typeof raw === "object" && typeof raw.userId === "string" && typeof raw.requestId === "string" ? users.find(u=>u.id===raw.userId) : email ? byEmail.get(authorEmailKey(email)) : undefined) : users.find(u=>u.id===post.authorId);
    const emailHash = email ? authorEmailKey(email) : user ? authorEmailKey(user.email) : null;
    return {postId:post.id,position,publicationVersion:publication?.version??null,userId:user?.id??null,emailHash,removedAt:user?.status==="banned" || emailHash && blocked.has(emailHash) ? new Date() : null, removedBy:null, createdAt:new Date()};
  });
  if(!persist)return authors;
  if(existing.length)await tx.delete(schema.postAuthors).where(eq(schema.postAuthors.postId,post.id));
  return tx.insert(schema.postAuthors).values(authors).returning();
}

export async function assertPostPublishable(tx: Tx, post: Post) {
  if(post.retraction)throw conflict("A retracted paper cannot be republished. Its public notice is permanent.");
  if (post.status === "removed_ban") throw conflict("This item was permanently removed and is read-only.");
  const authors = await indexPostAuthors(tx,post);
  if (authors.length && authors.every(a=>a.removedAt)) throw conflict("This item has no eligible author and cannot be published.");
}

/** Remove bylines only in the public view; retain original approved snapshots for the editorial record. */
export function publicAuthorView(view: LiveSnapshot, authors: (typeof schema.postAuthors.$inferSelect)[]) {
  if (!authors.some(a=>a.removedAt)) return view;
  const removed = new Set(authors.filter(a=>a.removedAt).map(a=>a.position));
  const remaining = view.publication?.authors.filter((_,i)=>!removed.has(i));
  return {...view, byline:remaining?.map(a=>a.name).join(", ") || null,
    ...(view.publication ? {publication:{...view.publication,authors:remaining??[]}} : {})};
}
