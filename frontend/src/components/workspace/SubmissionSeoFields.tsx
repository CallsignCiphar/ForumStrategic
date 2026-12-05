"use client";
import type {Family,SubmissionDetails} from '@/lib/submissions';
export const draftSlug=(title:string)=>title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,160).replace(/-$/,'');
export function draftSeo(details:SubmissionDetails,title:string,summary:string){return {seoTitle:details.seoTitle??title.slice(0,60),seoDescription:details.seoDescription??summary.slice(0,160),slug:details.slug??draftSlug(title)};}
/** Stored values that only repeat the generated default stay automatic, so they keep following the title and summary. */
export function autoSeo<T extends Pick<SubmissionDetails,'seoTitle'|'seoDescription'|'slug'>>(details:T,title:string,summary:string,keepSlug=false):T{
 const next={...details};
 if(next.seoTitle===title.slice(0,60))delete next.seoTitle;
 if(next.seoDescription===summary.slice(0,160))delete next.seoDescription;
 if(!keepSlug&&next.slug===draftSlug(title))delete next.slug;
 return next;
}
export function SubmissionSeoFields({details,title,summary,family,onChange,onChooseShare,slugLocked=false}:{details:SubmissionDetails;title:string;summary:string;family:Family;onChange:(patch:Partial<SubmissionDetails>)=>void;onChooseShare:()=>void;slugLocked?:boolean}){
 const seo=draftSeo(details,title,summary),imageId=details.shareImageId,imageVersion=details.shareImageVersion;
 const image=imageId?'/api/v1/me/media/'+imageId+'/file'+(imageVersion?'?version='+imageVersion:''):null;
 const shown={title:seo.seoTitle||'Your title',text:seo.seoDescription||'Your standfirst appears here.'};
 const head=(id:string,label:string,count:string)=><span className="editor-counted-head"><label htmlFor={id}>{label}</label><small>{count}</small></span>;
 return <><div className="auth-field">{head('draft-seo-title','SEO title',(details.seoTitle||title.slice(0,60)).length+' / 60')}<input id="draft-seo-title" value={details.seoTitle??''} placeholder={title.slice(0,60)||'Uses your title'} maxLength={60} onChange={e=>onChange({seoTitle:e.target.value||undefined})}/><small>Optional. Filled from your title.</small></div>
 <div className="auth-field">{head('draft-seo-description','Meta description',(details.seoDescription||summary.slice(0,160)).length+' / 160')}<textarea id="draft-seo-description" rows={3} value={details.seoDescription??''} placeholder={summary.slice(0,160)||'Uses your standfirst'} maxLength={160} onChange={e=>onChange({seoDescription:e.target.value||undefined})}/><small>Optional. Filled from your {family==='articles'?'standfirst':family==='reports'?'summary':'abstract'}.</small></div>
 <label><span>URL slug</span><input value={details.slug??''} placeholder={draftSlug(title)||'your-'+(family==='reports'?'report':family==='research'?'paper':'article')} maxLength={160} readOnly={slugLocked} onChange={e=>onChange({slug:e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,'')||undefined})}/><small>{slugLocked?'The published address is permanent.':'Optional. Generated from your title.'}</small></label>
 <section className="editor-search-preview" aria-label="Search result preview"><h3>Search preview</h3><small>forumstrategic.com/{family}/{seo.slug||'your-'+(family==='reports'?'report':'article')}</small><strong>{shown.title} | Pakistan Strategic Forum</strong><p>{shown.text}</p></section>
 <section className="editor-share-card" aria-label="Share card preview"><h3>Share card (WhatsApp, X, Facebook)</h3>
  {image?<img src={image} width={1200} height={630} alt="Selected share artwork"/>:<div className="editor-share-art"><span>Pakistan Strategic Forum</span><strong>{shown.title}</strong><i aria-hidden/></div>}
  <div className="editor-share-caption"><strong>{shown.title}</strong><p>{shown.text}</p></div></section>
 <div className="editor-share-actions"><button type="button" className="editor-text-action" onClick={e=>{e.currentTarget.focus();onChooseShare();}}>{details.shareImageId?'Change share image':'Use your own share image'}</button>{details.shareImageId&&<button type="button" className="editor-text-action" onClick={()=>onChange({shareImageId:null,shareImageVersion:undefined})}>Remove share image</button>}<small>Optional. 1200 × 630 px · JPG or PNG · max 1 MB.</small></div></>;
}
