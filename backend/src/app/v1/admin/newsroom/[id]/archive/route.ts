import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {NewsroomArchiveInput,setNewsroomArchive} from '@/server/newsroom-management';

export const POST=api<{id:string}>(async(req,{params})=>{
 const actor=await requireUser(req,'newsroom.manage');
 return ok(await setNewsroomArchive(req,actor,z.uuid().parse(params.id),await body(req,NewsroomArchiveInput)));
});
