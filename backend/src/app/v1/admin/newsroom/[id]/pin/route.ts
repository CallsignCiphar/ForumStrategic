import {z} from 'zod';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {NewsroomPinInput,setNewsroomPin} from '@/server/newsroom-management';

export const POST=api<{id:string}>(async(req,{params})=>{
 const actor=await requireUser(req,'newsroom.manage');
 return ok(await setNewsroomPin(req,actor,z.uuid().parse(params.id),await body(req,NewsroomPinInput)));
});
