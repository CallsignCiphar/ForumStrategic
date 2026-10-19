import {eq} from "drizzle-orm";
import {z} from "zod";
import {db,schema} from "@/db/client";
import {audit} from "./audit";
import {conflict} from "./http";
import {lockedSettingsUser} from "./platform-settings";
import type {AuthUser} from "./session";
export const ResearchSettings=z.object({reviewDueDays:z.number().int().min(7).max(60),reviewers:z.literal(2),publisher:z.string().trim().min(2).max(150),issn:z.string().trim().refine(v=>!v||/^\d{4}-\d{3}[\dX]$/.test(v)&&[...v.replace('-','')].reduce((sum,c,i)=>sum+(c==='X'?10:Number(c))*(8-i),0)%11===0,"Enter a valid assigned ISSN, or leave it empty."),licenceLabel:z.string().trim().max(120),licenceUrl:z.union([z.literal(""),z.string().url().max(500).refine(v=>v.startsWith("https://"),"Use an HTTPS licence URL.")])}).strict().refine(v=>!!v.licenceLabel===!!v.licenceUrl,"Enter both the approved licence label and its URL, or leave both empty.");
export const ResearchSettingsInput=z.object({version:z.number().int().positive(),settings:ResearchSettings,reason:z.string().trim().min(20).max(1000)}).strict();
const defaults={reviewDueDays:21,reviewers:2 as const,publisher:"Pakistan Strategic Forum",issn:"",licenceLabel:"",licenceUrl:""};
export async function researchSettings(tx:Pick<typeof db,"select">=db){const [row]=await tx.select().from(schema.platformSettings).where(eq(schema.platformSettings.key,"research"));return {settings:row?ResearchSettings.parse(row.value):defaults,version:row?.version??1,updatedAt:row?.updatedAt??null};}
export async function saveResearchSettings(req:Request,actor:AuthUser,input:z.infer<typeof ResearchSettingsInput>){return db.transaction(async tx=>{
 const u=await lockedSettingsUser(tx,actor);await tx.insert(schema.platformSettings).values({key:"research",value:defaults}).onConflictDoNothing();
 const [row]=await tx.select().from(schema.platformSettings).where(eq(schema.platformSettings.key,"research")).for("update");
 if(row.version!==input.version)throw conflict("Research settings changed. Reload before saving.");
 await tx.update(schema.platformSettings).set({value:input.settings,version:row.version+1,updatedBy:u.id,updatedAt:new Date()}).where(eq(schema.platformSettings.key,"research"));
 await audit(req,u,"settings.research_updated",{type:"settings",id:"research"},row.value,{...input.settings,reason:input.reason},tx);return researchSettings(tx);
});}
