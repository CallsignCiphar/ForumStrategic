import {z} from 'zod';
import {api} from '@/server/route';
import {identityPreview} from '@/server/identity-preview';
export const GET=api<{id:string}>(async(req,{params})=>{
 const {page}=z.object({page:z.coerce.number().int().min(1).max(1500).default(1)}).strict().parse(Object.fromEntries(new URL(req.url).searchParams));
 return identityPreview(req,z.uuid().parse(params.id),page);
});
