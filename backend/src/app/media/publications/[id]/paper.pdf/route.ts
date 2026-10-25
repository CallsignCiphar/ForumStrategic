import {eq} from "drizzle-orm";
import {z} from "zod";
import {db,schema} from "@/db/client";
import {api} from "@/server/route";
import {notFound,clientIp} from "@/server/http";
import {limit} from "@/server/rate-limit";
import {publicResearchPdf,pdfResponse} from "@/server/publisher-pdf";
export const GET=api<{id:string}>(async(req,{params})=>{await limit('publication-pdf:'+clientIp(req),60,60);const [post]=await db.select().from(schema.posts).where(eq(schema.posts.id,z.uuid().parse(params.id)));if(!post)throw notFound();return pdfResponse((await publicResearchPdf(post)).bytes);});
