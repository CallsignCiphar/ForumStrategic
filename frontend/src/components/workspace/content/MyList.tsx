"use client";
/* The prototype's contributor lists (My Articles, My Reports, My Research) on the author's own records. */
import type {ReactNode} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import clsx from 'clsx';
import {Pencil} from 'lucide-react';
import {formatShortDate} from '@/lib/format';
import {EDITABLE_STATUSES,editorialStatus} from '@/lib/content-status';
import {STATUS_LABEL} from '@/lib/workspace';
import type {Family} from '@/lib/submissions';
import {ListFilters,type FilterSelect,type FilterChoice} from '@/components/proto/ListFilters';
import {PillTabs,type PillTab} from '@/components/proto/PillTabs';
import {Pagination} from '@/components/proto/Pagination';
import {Status} from '../WorkspaceKit';
import {ContentRowActions} from '../ContentRowActions';

export type MyRow={id:string;code:string;type:string;title:string;status:string;topicName:string;reportCategory:string|null;currentVersion:number;submittedAt:string|null;updatedAt:string;publishedAt:string|null;publishedSlug:string|null;publishedPostId:string|null;reads:number};
type Props={family:Family;rows:MyRow[];total:number;page:number;pageCount:number;pageSize:number;query:string;tabs:PillTab[];selects:FilterSelect[];sorts:FilterChoice[];empty?:ReactNode};

const day=(value:string|null)=>value?formatShortDate(value).replace(/\bSept\b/,'Sep'):'None';
const researchStage=(status:string)=>({draft:'Draft',submitted:'Submitted',desk_review:'Screening',in_review:'Under review',under_review:'Under review',revisions_requested:'Revisions requested',returned_formatting:'Changes requested',minor_edits:'Minor revisions',editor_decision:'Editor decision needed',awaiting_approval:'Awaiting final approval',approved:'Approved',scheduled:'Scheduled',published:'Published',inactive:'Inactive',pending_reactivation:'Inactive',unpublished:'Inactive',rejected:'Rejected',withdrawn:'Withdrawn',deleted:'Deleted',removed_ban:'Deleted'}as Record<string,string>)[status]||STATUS_LABEL[status]||status.replaceAll('_',' ');
const live=(status:string)=>status==='published'||status==='retracted';
const published=(row:MyRow)=>row.publishedAt&&live(row.status)?'Published '+day(row.publishedAt):null;
function subtitle(row:MyRow,family:Family){
 if(row.status==='pending_reactivation')return 'Reactivation awaiting approval';
 if(family==='research')return published(row)??(row.submittedAt?'Submitted '+day(row.submittedAt):'Not submitted yet');
 if(published(row))return published(row);
 if(family==='reports')return [row.reportCategory||row.type,row.status==='draft'?'draft':''].filter(Boolean).join(' · ');
 return row.status==='draft'?'Draft':row.type;
}

export function MyList({family,rows,total,page,pageCount,pageSize,query,tabs,selects,sorts,empty}:Props){
 const router=useRouter(),research=family==='research',base='/portal/'+family;
 const noun=research?'submissions':family;
 const gone=(r:MyRow)=>r.status==='deleted'||r.status==='removed_ban';
 const editable=(r:MyRow)=>EDITABLE_STATUSES.includes(r.status);
 const href=(r:MyRow)=>base+'/'+r.id+(editable(r)?'/edit':'');
 const open=(event:React.MouseEvent,r:MyRow)=>{if(!gone(r)&&!(event.target as HTMLElement).closest('a,button,input,label,[role=menu],[role=dialog],dialog'))router.push(href(r));};
 const title=(r:MyRow)=><span className="block min-w-0">{gone(r)?<span className="block font-semibold text-[14.5px] leading-snug text-ink-900 wrap-anywhere">{r.title}</span>:<Link prefetch={false} href={href(r)} className="block font-semibold text-[14.5px] leading-snug text-ink-900 no-underline wrap-anywhere">{r.title}</Link>}<span className="block text-[12.5px] text-ink-500 mt-0.5 wrap-anywhere">{subtitle(r,family)}</span></span>;
 const status=(r:MyRow)=><Status s={research?researchStage(r.status):editorialStatus(r.status)}/>;
 const updated=(r:MyRow)=><span className="text-ink-600 whitespace-nowrap">{day(r.updatedAt)}</span>;
 const reads=(r:MyRow)=>live(r.status)?<span className="font-semibold tabular-nums">{r.reads.toLocaleString('en-GB')}</span>:<span className="text-ink-400 whitespace-nowrap">Not live</span>;
 const code=(r:MyRow)=><span className="font-mono text-[12.5px] font-semibold text-ink-600 whitespace-nowrap">{r.code}</span>;
 const pill=(r:MyRow)=>{
  if(!editable(r))return null;
  const label=research?(r.status==='draft'?'Continue':'Respond'):'Edit';
  return <Link prefetch={false} href={href(r)} aria-label={label+' '+r.title} className={clsx('hidden lg:inline-flex h-9 px-3.5 rounded-full text-[13px] font-semibold items-center gap-1.5 no-underline',research?'bg-brand-800 text-white hover:bg-brand-700':'bg-canvas text-ink-800 ring-1 ring-line hover:bg-mint-100 hover:text-brand-800')}>{!research&&<Pencil className="size-3.5" aria-hidden/>}{label}</Link>;
 };
 const actions=(r:MyRow)=><span className="inline-flex items-center gap-1.5 justify-end">{pill(r)}<ContentRowActions item={r} family={family}/></span>;
 const th=(label:string,className='')=><th scope="col" key={label} className={clsx('px-3 xl:px-4 py-3.5 font-semibold',className)}>{label}</th>;
 const td='px-3 xl:px-4 py-3.5 align-middle';
 return <div className="min-w-0">
  <PillTabs items={tabs} label="Filter by status"/>
  <div className="mt-4"><ListFilters search={{placeholder:research?'Search by title or ID':'Search my '+family,maxLength:100}} selects={selects} sorts={sorts} count={total} noun={noun}/></div>
  <div id="my-content-results" className="mt-4 bg-white rounded-[22px] shadow-soft overflow-hidden">
   {!rows.length?(empty??<p className="m-0 p-10 text-center text-ink-500">No {noun} match these filters.</p>):<>
    <table className="hidden md:table w-full text-[14px] border-collapse">
     <thead><tr className="text-left text-[12.5px] text-ink-500 border-b border-line">
      {research?<>{th('ID','pl-5')}{th('Title')}{th('Stage')}{th('Round','text-right hidden lg:table-cell')}{th('Last updated','hidden lg:table-cell')}</>
       :<>{th('Title','pl-5 xl:pl-5')}{th('Status')}{th(family==='reports'?'Category':'Topic','hidden lg:table-cell')}{th('Last updated')}{th('Reads','text-right')}</>}
      <th scope="col" className="pr-4"><span className="sr-only">Actions</span></th>
     </tr></thead>
     <tbody>{rows.map(r=><tr key={r.id} onClick={e=>open(e,r)} className={clsx('border-b border-line last:border-0 transition hover:bg-brand-50/50',!gone(r)&&'cursor-pointer')}>
      {research?<>
       <td className={clsx(td,'pl-5 xl:pl-5')}>{code(r)}</td><td className={td}>{title(r)}</td><td className={td}>{status(r)}</td>
       <td className={clsx(td,'text-right tabular-nums hidden lg:table-cell')}>{r.status==='draft'?'':r.currentVersion}</td><td className={clsx(td,'hidden lg:table-cell')}>{updated(r)}</td>
      </>:<>
       <td className={clsx(td,'pl-5 xl:pl-5')}>{title(r)}</td><td className={td}>{status(r)}</td>
       <td className={clsx(td,'text-ink-600 hidden lg:table-cell')}>{family==='reports'?r.reportCategory||'Not set':r.topicName}</td><td className={td}>{updated(r)}</td><td className={clsx(td,'text-right')}>{reads(r)}</td>
      </>}
      <td className="py-3.5 pr-4 pl-2 text-right whitespace-nowrap">{actions(r)}</td>
     </tr>)}</tbody>
    </table>
    <ul role="list" className="md:hidden m-0 p-0 list-none divide-y divide-line">{rows.map(r=><li key={r.id} className="flex gap-3 p-4">
     <div className="min-w-0 flex-1" onClick={e=>open(e,r)}>{title(r)}<div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-ink-500">{research&&code(r)}{status(r)}{updated(r)}{!research&&reads(r)}</div></div>
     <div className="shrink-0 self-center">{actions(r)}</div>
    </li>)}</ul>
   </>}
  </div>
  <Pagination path={base} query={query} page={page} pageCount={pageCount} total={total} shown={rows.length} pageSize={pageSize}/>
 </div>;
}
