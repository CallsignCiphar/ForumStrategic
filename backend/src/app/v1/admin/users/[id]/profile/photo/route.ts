import {z} from 'zod';
import {api} from '@/server/route';
import {ok} from '@/server/http';
import {uploadProfilePhoto} from '@/server/profile-photos';
export const POST=api<{id:string}>(async(req,{params})=>ok(await uploadProfilePhoto(req,z.uuid().parse(params.id)),{status:201}));
