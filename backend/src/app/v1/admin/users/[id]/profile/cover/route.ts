import {api} from '@/server/route';
import {ok} from '@/server/http';
import {uploadProfilePhoto} from '@/server/profile-photos';
export const POST=api(async(req,{params})=>ok(await uploadProfilePhoto(req,params.id,false,'profile-cover'),{status:201}));
