import {api} from '@/server/route';
import {ok} from '@/server/http';
import {preflight} from '@/lib/http';

/** New subscriptions are outside Platform v1; existing preferences remain intact. */
export const POST=api(async()=>ok({error:{code:'signup_closed',message:'New briefing subscriptions are currently closed.'}},{status:410}));
export const OPTIONS=(req:Request)=>preflight(req,'POST, OPTIONS');
