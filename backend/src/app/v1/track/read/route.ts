import {randomUUID} from 'node:crypto';
import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {ReaderRead,trackReaderEvents} from '@/server/analytics-tracking';
export const POST=api(async req=>{const input=await body(req,ReaderRead,2000);return ok(await trackReaderEvents(req,{token:input.token,events:[{id:randomUUID(),kind:'read',duration:input.duration,scrollDepth:input.scrollDepth,value:''}]}));});
