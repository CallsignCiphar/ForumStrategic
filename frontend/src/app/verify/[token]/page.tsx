import {statePage,publicationBrand} from '@/lib/page-content';
import {CMSPreviewNotice} from '@/components/CMSPreviewNotice';
import Image from 'next/image';
import Link from 'next/link';
import {headers} from 'next/headers';
import type {Metadata} from 'next';
import type {VerificationView} from '@/lib/card-verification';
import {CARD_VERIFICATION_CSS} from '@/lib/card-verification-style';
import {cardVerificationPresentation,CARD_VERIFICATION_INTRO,VERIFICATION_SCAN_PATHS} from '@/lib/card-verification-presentation';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Card verification',description:'Verify a Pakistan Strategic Forum identification card.',robots:{index:false,follow:false,noarchive:true,googleBot:{index:false,follow:false,noarchive:true}},alternates:{canonical:null,types:{}},openGraph:null,twitter:null,referrer:'no-referrer'};
/** Normal QR responses are handled once in Proxy; only the authorized CMS preview can choose a sample state. */
export default async function VerifyCard({searchParams}:{searchParams:Promise<{previewState?:string}>}){
 const page=await statePage('verification'),brand=await publicationBrand();let result:VerificationView={state:'unknown'};
 if(page.preview){const state=(await searchParams).previewState;if(state==='active'||state==='inactive')result=state==='active'?{state,cardId:'PREVIEW',designation:'Preview designation',verifiedAt:new Date().toISOString()}:{state,cardId:'PREVIEW',verifiedAt:new Date().toISOString()};else if(state==='unknown'||state==='limited'||state==='unavailable')result={state};}
 const view=cardVerificationPresentation(result,page.content.fields),card=view.card;
 return <><style nonce={(await headers()).get('x-nonce')||undefined}>{CARD_VERIFICATION_CSS}</style>{page.preview&&<CMSPreviewNotice pageKey="verification"/>}<main className="card-verification">
  <header className="verification-intro"><span className="verification-scan" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">{VERIFICATION_SCAN_PATHS.map(d=><path key={d} d={d}/>)}</svg></span><h1>{CARD_VERIFICATION_INTRO.title}</h1><p>{CARD_VERIFICATION_INTRO.description}</p></header>
  <section className={'verification-panel verification-state-'+view.state} aria-labelledby="verification-title">
   <div className="verification-status"><span className="verification-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/>{view.paths.map(d=><path key={d} d={d}/>)}</svg></span><div><h2 id="verification-title">{view.title}</h2>{view.message&&<p>{view.message}</p>}</div></div>
   {card&&<dl className="verification-details"><div><dt>Card ID</dt><dd>{card.cardId}</dd></div>{card.state==='active'&&<div><dt>Designation</dt><dd>{card.designation}</dd></div>}<div className="verification-time"><dt>Checked</dt><dd><time dateTime={card.verifiedAt}>{view.checked}</time></dd></div></dl>}
   <div className="verification-issuer"><Image src={brand.logo} width={28} height={28} alt=""/><p>{card?'Issued by ':''}{brand.name}. Questions?</p></div>
   <nav className="verification-support" aria-label="PSF support"><Link href="/">Visit PSF</Link><Link href="/contact">Contact PSF</Link></nav>
  </section>
 </main></>;
}
