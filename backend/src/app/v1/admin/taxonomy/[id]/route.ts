import {api} from "@/server/route";
import {requireUser} from "@/server/session";
import {body,ok} from "@/server/http";
import {CategoryInput,Version,saveCategory,deleteCategory} from "@/server/taxonomy-management";
export const PATCH=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,"taxonomy.manage"),{version,...input}=await body(req,CategoryInput.merge(Version));return ok({item:await saveCategory(req,u,input,params.id,version)});});
export const DELETE=api<{id:string}>(async(req,{params})=>{const u=await requireUser(req,"taxonomy.manage"),{version}=await body(req,Version);await deleteCategory(req,u,params.id,version);return ok({ok:true});});
