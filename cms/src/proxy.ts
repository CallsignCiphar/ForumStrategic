import {NextResponse,type NextRequest} from 'next/server';
import {documentPolicy,HSTS,secureTransport} from '../../shared/security-headers';
export function proxy(req:NextRequest){
 if(req.nextUrl.pathname.startsWith('/api/'))return NextResponse.next();
 const nonce=Buffer.from(crypto.randomUUID()).toString('base64'),policy=documentPolicy(nonce),headers=new Headers(req.headers);
 headers.set('x-nonce',nonce);headers.set('Content-Security-Policy',policy);
 const response=NextResponse.next({request:{headers}});response.headers.set('Content-Security-Policy',policy);
 response.headers.set('Cache-Control','private, no-store, max-age=0');
 if(secureTransport())response.headers.set('Strict-Transport-Security',HSTS);
 return response;
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico).*)']};
