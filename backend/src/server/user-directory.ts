import { isSuperAdmin } from "./publication-authors";
import { and,inArray,notInArray,or,sql,type SQL } from "drizzle-orm";
import { schema } from "@/db/client";
import type { AuthUser } from "./session";
import { canReadAll,PEER_REVIEWED } from "./submission-access";
const research=[...PEER_REVIEWED],reports=["Report","OSINT report"];
/** A user-management permission must not reveal anonymous research authorship. */
export function visibleUserSubmissions(actor:AuthUser):SQL{
 const scopes:SQL[]=[];
 if(canReadAll(actor,"Analysis"))scopes.push(notInArray(schema.submissions.type,[...research,...reports]));
 if(canReadAll(actor,"Report"))scopes.push(inArray(schema.submissions.type,reports));
 if(canReadAll(actor,"Research paper")&&actor.permissions.has("research.see_identities"))scopes.push(inArray(schema.submissions.type,research));
 return and(or(...scopes)||sql`false`,isSuperAdmin(actor)?undefined:sql`${schema.submissions.status} <> 'removed_ban'`)!;
}
export function userSubmissionFamily(family:string|null){
 return family==="research"?inArray(schema.submissions.type,research):family==="reports"?inArray(schema.submissions.type,reports):family==="articles"?notInArray(schema.submissions.type,[...research,...reports]):undefined;
}

export function userPublicationCount(userId:SQL|string){
 return sql<number>`(select count(*)::int from posts p where p.status='published' and (p.published_at is null or p.published_at<=now()) and
   (exists(select 1 from post_authors pa where pa.post_id=p.id and pa.user_id=${userId} and pa.removed_at is null)
    or (p.author_id=${userId} and not exists(select 1 from post_authors pa where pa.post_id=p.id))))`;
}
