import {api} from '@/server/route';
import {HttpError} from '@/server/http';
/** Corrections are retained on each publication; the aggregated public log is retired. */
export const GET=api(async()=>{throw new HttpError(410,'retired','Read dated correction notes on the affected publication. To report an error, use /corrections.');});
