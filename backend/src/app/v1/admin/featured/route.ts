import {featuredGallery} from '@/server/gallery-featured';
import { z } from "zod";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { body,ok } from "@/server/http";
import { PlacementInput,featuredOverview,featuredCandidates,previewPlacement,savePlacement,removePlacement,PlacementOrderInput,reorderPlacements } from "@/server/featured";
export const GET=api(async req=>{const u=await requireUser(req,"featured.manage"),p=new URL(req.url).searchParams;if(p.get("gallery")==="true")return ok({gallery:await featuredGallery(u,p.get("q")||"")});if(p.get("candidates")==="true")return ok(await featuredCandidates(u,p.get("slot")||"",p.get("q")||"",p.get("selected")||undefined));return ok({...await featuredOverview(u,p.get("slot")||undefined),gallery:await featuredGallery(u)});});
const Input=z.discriminatedUnion("action",[
 PlacementOrderInput.extend({action:z.literal("reorder")}),
 PlacementInput.extend({action:z.literal("preview"),id:z.uuid().optional()}),
 PlacementInput.extend({action:z.literal("save"),id:z.uuid().optional(),version:z.number().int().positive().optional()}),
 z.object({action:z.literal("remove"),id:z.uuid(),version:z.number().int().positive()}),
]);
export const POST=api(async req=>{const u=await requireUser(req,"featured.manage"),input=await body(req,Input);if(input.action==="reorder")return ok(await reorderPlacements(req,u,{slotKey:input.slotKey,order:input.order}));if(input.action==="preview")return ok(await previewPlacement(u,input,input.id));if(input.action==="remove"){await removePlacement(req,u,input.id,input.version);return ok({ok:true});}return ok(await savePlacement(req,u,input,input.id,input.version));});
