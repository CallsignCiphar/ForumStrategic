import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {ReaderEvents,trackReaderEvents} from '@/server/analytics-tracking';
export const POST=api(async req=>ok(await trackReaderEvents(req,await body(req,ReaderEvents,15000))));
