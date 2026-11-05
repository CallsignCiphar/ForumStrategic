import type {NextRequest} from 'next/server';
import {customPageCandidate} from './custom-page-path';
import {publicStateResponse} from './public-state-response';
/** Public-only availability preflight; failures use the same Next rewrite for documents and client navigation. */
export async function customPageAvailability(req:NextRequest,headers:Headers){
 if(!['GET','HEAD'].includes(req.method))return null;
 const slug=customPageCandidate(req.nextUrl.pathname);if(slug===null)return null;
 let status=404;
 if(slug.length<=55&&/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(slug)){
  try{const response=await fetch((process.env.API_URL||'http://localhost:4000').replace(/\/$/,'')+'/v1/pages/custom/'+encodeURIComponent(slug),{method:req.method,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});status=response.status;await response.body?.cancel();}
  catch{status=503;}
 }
 if(status===200)return null;
 return publicStateResponse(req,headers,status===404?'unknown':'temporary',status===404?404:503);
}
