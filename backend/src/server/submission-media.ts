import { eq,inArray } from "drizzle-orm";
import { db,schema } from "@/db/client";
import { docMediaIds,type RichNode } from "@/lib/richtext";
import { bad } from "./http";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function publishSubmissionMedia(tx:Tx,authorId:string,doc:unknown,details:Record<string,unknown>){
 const ids=[...new Set([...docMediaIds(doc as RichNode),...['cardImageId','coverImageId','heroImageId','shareImageId'].flatMap(k=>typeof details[k]==='string'?[details[k] as string]:[])])];
 if(!ids.length)return;
 const rows=await tx.select().from(schema.media).where(inArray(schema.media.id,ids));
 if(rows.length!==ids.length)throw bad("A manuscript image is missing. Restore it before publishing.");
 for(const m of rows){
  if(m.isPublic)continue;if(m.uploadedBy!==authorId)throw bad("A private image does not belong to this submission's author.");
  const storageKey=m.storageKey.replace(/^private\//,"");if(storageKey===m.storageKey)throw bad("Invalid private image storage.");
  await tx.update(schema.media).set({storageKey,isPublic:true}).where(eq(schema.media.id,m.id));
 }
}
