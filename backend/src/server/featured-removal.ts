import {and,eq,isNull} from "drizzle-orm";
import {db,schema} from "@/db/client";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
/** End placements in the same transaction as a publication's removal. */
export async function endFeaturedForPost(tx:Tx,id:string,reason="publication_unavailable"){
 await tx.update(schema.featuredPlacements).set({state:"ended",endedAt:new Date(),endReason:reason,updatedAt:new Date()}).where(and(eq(schema.featuredPlacements.postId,id),isNull(schema.featuredPlacements.endedAt)));
}
