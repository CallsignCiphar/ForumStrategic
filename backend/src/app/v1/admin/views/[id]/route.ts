import {z} from 'zod';import {api} from '@/server/route';import {requireUser} from '@/server/session';import {body,ok} from '@/server/http';import {limit} from '@/server/rate-limit';import {updateView,deleteView,UpdateView,DeleteView} from '@/server/workspace-views';
type Context={params:{id:string}};
export const PUT=api(async(req,context:Context)=>{const u=await requireUser(req),id=z.uuid().parse(context.params.id);await limit('workspace-views:write:'+u.id,40,60);return ok(await updateView(req,u,id,await body(req,UpdateView,12000)));});
export const DELETE=api(async(req,context:Context)=>{const u=await requireUser(req),id=z.uuid().parse(context.params.id);await limit('workspace-views:write:'+u.id,40,60);return ok(await deleteView(req,u,id,(await body(req,DeleteView,1000)).version));});
