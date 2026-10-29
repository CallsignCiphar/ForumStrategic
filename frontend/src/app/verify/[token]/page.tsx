import {statePage,publicationBrand} from '@/lib/page-content';
import {pageValues} from '@/lib/page-values';
import {CMSPreviewNotice} from '@/components/CMSPreviewNotice';
import Image from "next/image";
import Link from "next/link";
import {headers} from "next/headers";
import {Check,X} from "lucide-react";
import type {Metadata} from "next";
import {CARD_RESULT_HEADER,readVerificationView,type VerificationView} from "@/lib/card-verification";
import "@/styles/card-verification.css";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Card verification",description:"Verify a Pakistan Strategic Forum identification card.",robots:{index:false,follow:false,noarchive:true,googleBot:{index:false,follow:false,noarchive:true}},alternates:{canonical:null,types:{}},openGraph:null,twitter:null,referrer:"no-referrer"};
const time=(v:string)=>new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:false,timeZone:"Asia/Karachi"}).format(new Date(v))+" PKT";
export default async function VerifyCard({searchParams}:{searchParams:Promise<{previewState?:string}>}){
 const page=await statePage('verification'),v=pageValues(page),brand=await publicationBrand();
 let result:VerificationView=readVerificationView((await headers()).get(CARD_RESULT_HEADER));
 if(page.preview){const state=(await searchParams).previewState;if(state==='active'||state==='inactive')result=state==='active'?{state,cardId:'PREVIEW',designation:'Preview designation',verifiedAt:new Date().toISOString()}:{state,cardId:'PREVIEW',verifiedAt:new Date().toISOString()};else if(state==='unknown'||state==='limited')result={state};}
 const view=result;
 const known=view.state==="active"||view.state==="inactive";
 return <>{page.preview&&<CMSPreviewNotice pageKey="verification"/>}<main className="card-verification"><section className="verification-panel" aria-labelledby="verification-title">
  <div className="verification-brand"><Image src={brand.logo} width={64} height={48} alt="" priority/><span>{brand.name==='Pakistan Strategic Forum'?<>Pakistan<br/>Strategic Forum</>:brand.name}</span></div>
  <span className="verification-mark" aria-hidden="true">{view.state==="active"?<Check className="verification-success" size={28} aria-hidden/>:view.state==="inactive"?<X className="verification-invalid" size={28} aria-hidden/>:null}</span>
  <h1 id="verification-title">{v.text(view.state+'Title')}</h1>
  {v.text(view.state+'Body')&&<p>{v.text(view.state+'Body')}</p>}{known&&<><dl><div><dt>Card ID</dt><dd>{view.cardId}</dd></div>{view.state==="active"&&<div><dt>Designation</dt><dd>{view.designation}</dd></div>}</dl><p className="verification-time">Verified on <time dateTime={view.verifiedAt}>{time(view.verifiedAt)}</time></p></>}
  <nav className="verification-support" aria-label="PSF support"><Link href="/">Visit PSF</Link><Link href="/contact">Contact PSF</Link></nav>
 </section></main></>;
}
