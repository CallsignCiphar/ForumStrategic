import {apiPolicy,HSTS,secureTransport} from '../../shared/security-headers';
import {NextResponse,type NextRequest} from 'next/server';
import {assertOperationalAccess} from '@/server/operational-access';
import {errorResponse} from '@/server/http';
import {recordSecurityFailure} from '@/server/security-audit';
/** Public legacy handlers and media routes obey the same operational gate as the newer API wrapper. */
export async function proxy(req:NextRequest){
 let response:Response;
 try{if(req.method!=='OPTIONS')await assertOperationalAccess(req);response=NextResponse.next();}
 catch(e){try{await recordSecurityFailure(req,e);}catch{console.warn('[security audit] recording unavailable');}response=errorResponse(e);}
 response.headers.set('Content-Security-Policy',apiPolicy(req.nextUrl.pathname.startsWith('/media/uploads/')||req.nextUrl.pathname.endsWith('/export')));
 if(secureTransport())response.headers.set('Strict-Transport-Security',HSTS);
 return response;
}
export const config={matcher:['/v1/:path*','/media/:path*']};
