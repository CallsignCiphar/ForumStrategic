import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {PageViewInput,openReaderView} from '@/server/analytics-tracking';
export const POST=api(async req=>{const result=await openReaderView(req,await body(req,PageViewInput,5000));return ok({token:result.token,...('reset' in result?{reset:result.reset}:{})},result.cookie?{headers:{'Set-Cookie':result.cookie}}:{});});
