import Link from 'next/link';
import {BadgeCheck,IdCard,MailCheck} from 'lucide-react';
import {CONTRIBUTOR_NAMES,type ContributorTrack} from '../../../../../shared/contributor-tracks';
import {PageHead,Person,Tag} from '@/components/workspace/WorkspaceKit';
import {DataTable} from '@/components/proto/DataTable';
import {ListFilters,type FilterChoice,type FilterSelect} from '@/components/proto/ListFilters';
import {PillTabs} from '@/components/proto/PillTabs';
import {Pagination} from '@/components/proto/Pagination';
import {requireWorkspaceUser,privateApi} from '@/lib/account-server';
import {formatShortDate} from '@/lib/format';
import {daysSince,workingDaysSince,initials} from '@/lib/list-format';

type Item={id:string;name:string;email:string;track:string;status:string;submittedAt:string|null;institution:string;emailVerified:boolean;hasId:boolean};
type Result={items:Item[];counts:{status:string;n:number}[];total:number;page:number;pageSize:number;pageCount:number};
const TABS:[string,string,string[]][]=[['Pending','pending',['pending']],['More info requested','info',['info_requested','returned']],['Approved','approved',['approved']],['Rejected','temporarily_rejected',['temporarily_rejected']],['Permanently rejected','permanently_rejected',['permanently_rejected']]];
const OPEN=['pending'];
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const actor=await requireWorkspaceUser('applications.view'),raw=await searchParams,value=(key:string)=>typeof raw[key]==='string'?raw[key] as string:'';
 const status=['pending','info','info_requested','returned','approved','temporarily_rejected','permanently_rejected','withdrawn','draft','all'].includes(value('status'))?value('status'):'pending';
 const shown=new URLSearchParams();
 if(value('q'))shown.set('q',value('q').slice(0,100));
 shown.set('status',status);
 if(['article','research','photographer'].includes(value('track')))shown.set('track',value('track'));
 if(value('direction')==='desc')shown.set('direction','desc');
 const page=/^[1-9]\d{0,4}$/.test(value('page'))?value('page'):'1';
 const query=new URLSearchParams(shown);query.set('page',page);query.set('pageSize','25');if(!query.has('direction'))query.set('direction','asc');
 const data=await privateApi<Result>('/admin/contributor-applications?'+query);
 const count=(states:string[])=>data.counts.filter(c=>states.includes(c.status)).reduce((n,c)=>n+c.n,0);
 const tabs=TABS.map(([label,key,states])=>{const next=new URLSearchParams(shown);next.set('status',key);return {label,href:'/admin/applications?'+next,active:key===status||status!=='pending'&&states.includes(status)&&key==='info',count:count(states)};});
 const selects:FilterSelect[]=[{key:'role',label:'Role',options:(['article','research','photographer']as const).map(track=>({label:CONTRIBUTOR_NAMES[track],params:{track}}))}];
 const sorts:FilterChoice[]=[{label:'Oldest first',params:{}},{label:'Newest first',params:{direction:'desc'}}];
 const day=(v:string|null)=>v?formatShortDate(v).replace(/\bSept\b/,'Sep'):'None';
 const rows=data.items.map(a=>{
  const href='/admin/applications/'+a.id,waiting=OPEN.includes(a.status)&&a.submittedAt;
  const age=waiting?daysSince(a.submittedAt!):0,late=!!waiting&&workingDaysSince(a.submittedAt!)>5;
  const badge=(on:boolean,title:string,Icon:typeof IdCard)=><span title={title} className={on?'size-7 rounded-lg bg-mint-100 text-brand-800 grid place-items-center':'size-7 rounded-lg bg-canvas text-ink-300 grid place-items-center'}><Icon className="size-4" aria-hidden/><span className="sr-only">{title}</span></span>;
  return {id:a.id,href,label:a.name,cells:{
   a:<Person i={initials(a.name)} name={a.name} sub={a.email}/>,
   role:<Tag>{CONTRIBUTOR_NAMES[a.track as ContributorTrack]}</Tag>,
   inst:<span className="text-ink-600">{a.institution||'Not supplied'}</span>,
   sub:<span className="text-ink-600 whitespace-nowrap">{day(a.submittedAt)}</span>,
   wait:<span className={late?'font-semibold text-attn-700 whitespace-nowrap':'text-ink-600 whitespace-nowrap'}>{!waiting?'None':age===0?'Today':age+(age===1?' day':' days')}</span>,
   ver:<span className="flex gap-1">{badge(a.emailVerified,a.emailVerified?'Email verified':'Email not verified',MailCheck)}{badge(a.hasId,a.hasId?'ID card uploaded':'No ID card',IdCard)}</span>,
   act:<Link prefetch={false} href={href} aria-label={'Review '+a.name} className="h-9 px-4 rounded-full bg-brand-800 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 no-underline hover:bg-brand-700"><BadgeCheck className="size-4" aria-hidden/>Review</Link>,
  }};
 });
 return <>
  <PageHead crumbs={actor.permissions.includes('users.view')?[{label:'Users',href:'/admin/users'},{label:'Pending applications'}]:undefined} title="Pending applications" desc="Target: decide within 5 working days"/>
  <div className="min-w-0">
   <PillTabs items={tabs} label="Application status"/>
   <div className="mt-4"><ListFilters search={{placeholder:'Search applicants',maxLength:100}} selects={selects} sorts={sorts} count={data.total} noun="applications"/></div>
   <DataTable noun="applications" rows={rows} mobile={{title:'a',meta:['role','wait','ver'],end:'act'}}
    cols={[{key:'a',label:'Applicant'},{key:'role',label:'Role'},{key:'inst',label:'Institution',className:'hidden lg:table-cell'},{key:'sub',label:'Submitted',className:'hidden xl:table-cell'},{key:'wait',label:'Waiting'},{key:'ver',label:'Verification',className:'hidden lg:table-cell'},{key:'act',label:'',className:'text-right'}]}/>
   <Pagination path="/admin/applications" query={shown.toString()} page={data.page} pageCount={data.pageCount} total={data.total} shown={data.items.length} pageSize={data.pageSize}/>
  </div>
 </>;
}
