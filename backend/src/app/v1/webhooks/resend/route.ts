import {receiveResendWebhook} from '@/server/mail-feedback';
import {errorResponse,ok} from '@/server/http';
export const runtime='nodejs';
/** Provider signatures authenticate this endpoint; browser sessions and origins grant no access. */
export async function POST(req:Request){try{return ok(await receiveResendWebhook(req));}catch(error){return errorResponse(error);}}
