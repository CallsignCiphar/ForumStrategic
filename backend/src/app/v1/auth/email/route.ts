import {api} from '@/server/route';
import {HttpError} from '@/server/http';
import {requireUser} from '@/server/session';
const retired=api(async req=>{await requireUser(req);throw new HttpError(410,'email_managed_by_admin','Email addresses are managed by PSF administrators. Contact PSF to request a correction.');});
export const POST=retired;export const PATCH=retired;export const DELETE=retired;
