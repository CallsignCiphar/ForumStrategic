import {assertPublicationAccess} from "./publication-access";
import { eq } from "drizzle-orm";
import { db,schema } from "@/db/client";
import { conflict,notFound } from "./http";
import { isSuperAdmin } from "./publication-authors";
import type { AuthUser } from "./session";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function mutablePost(tx:Tx,id:string,actor:AuthUser){
 const [post]=await tx.select().from(schema.posts).where(eq(schema.posts.id,id)).for("update");
 if(!post||post.purgedAt)throw notFound("Publication not found.");
 await assertPublicationAccess(tx,actor,post);
 if(post.status==="deleted")throw conflict("Restore this item from Deleted before editing it.");
 if(post.retraction)throw conflict("Retracted papers retain their public notice and are read-only here.");
 if(post.status==="removed_ban")throw conflict("Permanently removed items are read-only.");
 return post;
}
export async function readablePost(actor:AuthUser,id:string){
 const [post]=await db.select().from(schema.posts).where(eq(schema.posts.id,id));
 if(!post||post.purgedAt||post.status==="removed_ban"&&!isSuperAdmin(actor))throw notFound("Publication not found.");
 await assertPublicationAccess(db,actor,post);
 return post;
}
