import {api} from '@/server/route';
import {ok} from '@/server/http';
import {uploadProfilePhoto} from '@/server/profile-photos';
export const POST=api(async(req)=>ok(await uploadProfilePhoto(req,undefined,false,'profile-cover'),{status:201}));
