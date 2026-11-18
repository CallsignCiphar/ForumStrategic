"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {notificationGroups} from "../../../../shared/notification-groups";
import {SettingsLeaveGuard} from "./SettingsLeaveGuard";
import {WorkspaceTabs} from "./WorkspaceTabs";
import {useEffect,useRef,useState} from "react";
import {Bell,CheckCheck,FileText,ShieldCheck,LockKeyhole,Mail,Settings2} from "lucide-react";
import {PageHead,Card,Empty} from "./WorkspaceKit";
import {btn} from "@/components/ui";
import {Modal} from "@psf/editor";
import {accountApi} from "@/lib/auth-client";
import {workspaceDate} from "@/lib/workspace";
export type Notice={id:string;category:string;title:string;body:string;href:string;readAt:string|null;createdAt:string};
export type Notices={items:Notice[];unread:number;total:number;page:number;pageCount:number;asOf:string};
export type Preferences={canDigest:boolean;canReadSummary?:boolean;email:Record<string,boolean>;dailyDigest:boolean;version:number;updatedAt:string|null;mandatory:string[]};
const labels:Record<string,string>={all:"All",unread:"Unread",submissions:"Submissions",reviews:"Reviews",coauthors:"Co-authored work",account:"Account",editorial:"Editorial",featured:"Featured",globe:"Global Watch",campaigns:"Campaigns",inbox:"Inbox",readership:"Monthly reads summary"};
const signalChange=()=>window.dispatchEvent(new Event("psf-notifications-changed"));
export function NotificationTabs({base,active,unread=0,admin=false}:{base:string;active:string;unread?:number;admin?:boolean}){return <WorkspaceTabs className={admin?"notification-tabs":"portal-source-tabs"} label="Notification filters" active={active}>{["all","unread","submissions","reviews","account",...(admin?["editorial","featured","globe","campaigns","inbox"]:[])].map(key=><Link key={key} href={base+(key==="unread"?"?state=unread":key==="all"?"":"?category="+key)} aria-current={active===key?"page":undefined}>{labels[key]}{key==="unread"&&unread>0?` (${unread})`:""}</Link>)}<Link href={base+"/preferences"} aria-current={active==="preferences"?"page":undefined}>Preferences</Link></WorkspaceTabs>;}
function NoticeIcon({category}:{category:string}){return category==="account"?<ShieldCheck size={19} aria-hidden/>:category==="reviews"?<FileText size={19} aria-hidden/>:<Mail size={19} aria-hidden/>;}
export function NotificationList({initial,base,category="all",state="all",admin=false}:{initial:Notices;base:string;category?:string;state?:string;admin?:boolean}){
 const router=useRouter();
 const [data,setData]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");const feedback=useRef<HTMLParagraphElement>(null),requestVersion=useRef(0);
 useEffect(()=>{requestVersion.current++;setData(initial);setBusy(false);setError("");setMessage("");return()=>{requestVersion.current++;};},[initial]);useEffect(()=>{if(error||message)feedback.current?.focus();},[error,message]);
 const query=new URLSearchParams({category,state,page:String(data.page)}).toString();
 async function mark(payload:unknown){const request=++requestVersion.current;setBusy(true);setError("");setMessage("");try{await accountApi("/me/notifications","PATCH",payload);signalChange();if(request!==requestVersion.current){router.refresh();return;}const next=await accountApi<Notices>("/me/notifications?"+query);if(request!==requestVersion.current){router.refresh();return;}setData(next);setMessage("Notification status updated.");}catch(e){if(request===requestVersion.current)setError((e as Error).message);}finally{if(request===requestVersion.current)setBusy(false);}}
 const pages=(page:number)=>base+"?"+new URLSearchParams({category,state,page:String(page)});
 return <>
  <PageHead title="Notifications" actions={<Link prefetch={false} href={base+"/preferences"} className={btn("secondary","md","rounded-full")}><Settings2 className="size-4" aria-hidden />Email preferences</Link>}/>
  <div className={admin?undefined:"max-w-3xl"}>
   <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-4">
    <span className="text-sm text-ink-600">{data.unread} unread</span>
    <button type="button" className={btn("secondary","md","rounded-full")} disabled={busy||data.unread===0} onClick={()=>mark({action:"read_all",before:data.asOf})}><CheckCheck className="size-4" aria-hidden />{busy?"Updating…":"Mark all as read"}</button>
   </div>
   <NotificationTabs base={base} active={state==="unread"?"unread":category} unread={data.unread} admin={admin}/>
   {(error||message)&&<p ref={feedback} tabIndex={-1} role={error?"alert":"status"} className={error?"auth-error":"auth-success"}>{error||message}</p>}
   {!data.items.length?<Card pad={false}><Empty icon={Bell} title={state==="unread"?"You’re all caught up":"No notifications yet"} desc={state==="unread"?"You have no unread updates in this view.":"Updates will appear here when there is activity on your account or work."}
    action={state==="unread"?<Link prefetch={false} className={btn("secondary","md","rounded-full")} href={base}>View all notifications</Link>:undefined}/></Card>:
    notificationGroups(data.items,data.asOf).map(group=><section key={group.key} className="mt-6" aria-labelledby={"notification-group-"+group.key}>
     <h2 className="eyebrow text-ink-600 mb-3" id={"notification-group-"+group.key}>{group.label}</h2>
     <ol className="rounded-[22px] bg-white shadow-soft divide-y divide-line overflow-hidden">
      {group.items.map(notice=><li key={notice.id} className={'flex flex-wrap sm:flex-nowrap items-start gap-2 pr-4 sm:pr-5 '+(!notice.readAt?'bg-mint-100/35':'')}>
       <Link prefetch={false} href={notice.href} className="flex min-w-0 flex-1 basis-full sm:basis-auto items-start gap-3 p-4 sm:p-5 hover:bg-canvas" aria-label={'View update: '+notice.title}>
        <span className={'grid size-10 shrink-0 place-items-center rounded-xl '+(!notice.readAt?'bg-brand-800 text-white':'bg-canvas text-brand-700')}><NoticeIcon category={notice.category}/></span>
        <span className="min-w-0 flex-1">
         <span className="block text-[14.5px] leading-snug font-semibold wrap-anywhere">{notice.title}{!notice.readAt&&<span className="sr-only"> — unread</span>}</span>
         <span className="mt-1 block text-[13px] text-ink-600 preserve-lines wrap-anywhere">{notice.body}</span>
         <span className="mt-1 block text-[12.5px] text-ink-600">{labels[notice.category]||notice.category} · <time dateTime={notice.createdAt}>{workspaceDate(notice.createdAt)}</time></span>
        </span>
        {!notice.readAt&&<span className="mt-2 size-2.5 rounded-full bg-mint-500 shrink-0" aria-hidden />}
       </Link>
       <button type="button" className={btn("ghost","sm","mt-0 sm:mt-4 mb-2 ml-auto min-h-11 rounded-full")} disabled={busy} onClick={()=>mark({action:"read",ids:[notice.id],read:!notice.readAt})} aria-label={(notice.readAt?"Mark unread: ":"Mark as read: ")+notice.title}>{notice.readAt?"Mark unread":"Mark as read"}</button>
      </li>)}
     </ol>
    </section>)}
   <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-600"><span>{data.total} {data.total===1?"update":"updates"} · Page {data.page} of {data.pageCount}</span><div className="flex flex-wrap gap-2">
    {data.page>1&&<Link prefetch={false} className={btn("secondary","md","rounded-full")} href={pages(data.page-1)}>Previous</Link>}
    {data.page<data.pageCount&&<Link prefetch={false} className={btn("secondary","md","rounded-full")} href={pages(data.page+1)}>Load older</Link>}
   </div></div>
  </div>
 </>;
}

export function NotificationPreferences({initial,base,admin=false,deliveryEmail}:{initial:Preferences;base:string;admin?:boolean;deliveryEmail?:string}){
 const [data,setData]=useState(initial),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),[stale,setStale]=useState(false);const saved=useRef(JSON.stringify({email:initial.email,dailyDigest:initial.dailyDigest})),dirty=JSON.stringify({email:data.email,dailyDigest:data.dailyDigest})!==saved.current;const status=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(error||message)status.current?.focus();},[error,message]);
 const descriptions:Record<string,string>={submissions:"Submission receipts, editorial decisions and publication updates.",reviews:"Review invitations, deadlines and review progress.",coauthors:"Co-author credits, invitations and updates to shared work.",editorial:"Applications and manuscripts requiring an editorial decision.",featured:"Featured placements requiring attention.",globe:"Status entries awaiting editorial review.",campaigns:"Campaign starts, approaching end dates and expiry.",inbox:"New messages assigned to your editorial inbox.",readership:"First Monday of each month at 08:00 PKT. A summary of the previous calendar month’s consented reads on your currently published work. Off by default."};
 const categories=["submissions","reviews","coauthors",...(data.canReadSummary||data.email.readership===true?["readership"]:[]),...(admin?["editorial","featured","globe","campaigns","inbox"]:[])];
 const change=()=>{setMessage("");setError("");};
 return <><SettingsLeaveGuard dirty={dirty||busy}/><PageHead title="Notification preferences" desc="Choose which updates you receive by email. In-app updates remain available in Notifications." /><NotificationTabs base={base} active="preferences" admin={admin}/><div className="notification-preferences-layout"><form method="post" onSubmit={async e=>{e.preventDefault();setBusy(true);setError("");setMessage("");try{const result=await accountApi<Preferences>("/me/notifications/preferences","PUT",{version:data.version,email:data.email,dailyDigest:data.canDigest&&data.dailyDigest});saved.current=JSON.stringify({email:result.email,dailyDigest:result.dailyDigest});setData(result);setStale(false);setMessage("Preferences saved.");}catch(e){setError((e as Error).message);setStale((e as {code?:string}).code==="conflict");}finally{setBusy(false);}}}>
 <section className="workspace-panel"><h2>Email preferences</h2>{deliveryEmail&&<p className="notification-delivery">Email delivery to <span>{deliveryEmail}</span></p>}{categories.map(key=><label className="notification-preference-row" key={key}><span><strong>{labels[key]}</strong><small id={"preference-"+key}>{descriptions[key]}</small></span><span className="notification-switch"><input type="checkbox" role="switch" aria-label={labels[key]+" emails"} aria-describedby={"preference-"+key} checked={key==='readership'?data.email[key]===true:data.email[key]!==false} disabled={busy||stale} onChange={e=>{setData({...data,email:{...data.email,[key]:e.target.checked}});change();}}/><span aria-hidden>{(key==='readership'?data.email[key]===true:data.email[key]!==false)?"On":"Off"}</span></span></label>)}{data.canDigest&&<label className="notification-preference-row"><span><strong>Daily digest</strong><small id="preference-digest">A summary of new applications, submissions and research decisions at 08:00 PKT. Review invitations and deadline reminders are sent promptly.</small></span><span className="notification-switch"><input type="checkbox" role="switch" aria-label="Daily digest" aria-describedby="preference-digest" checked={data.dailyDigest} disabled={busy||stale} onChange={e=>{setData({...data,dailyDigest:e.target.checked});change();}}/><span aria-hidden>{data.dailyDigest?"On":"Off"}</span></span></label>}</section>
 <section className="workspace-panel"><h2>Account and security</h2><p><ShieldCheck size={18} aria-hidden/> These emails cannot be disabled.</p>{[["Account emails","Email verification, account access and important account changes."],["Security emails","Password changes, sign-in protection and two-factor authentication."]].map(([name,help])=><div className="notification-preference-row" key={name}><span><strong>{name}</strong><small>{help}</small></span><span className="notification-always"><LockKeyhole size={16} aria-hidden/><input type="checkbox" role="switch" aria-label={name} checked disabled/><span>Always on</span></span></div>)}<p className="editor-help">Mandatory account and security messages are always sent, regardless of your digest or category preferences.</p></section>
 {(error||message)&&<p ref={status} tabIndex={-1} role={error?"alert":"status"} className={error?"auth-error":"auth-success"}>{error||message}</p>}{stale&&<button type="button" className="btn btn-outline" onClick={async()=>{setBusy(true);try{const current=await accountApi<Preferences>("/me/notifications/preferences");saved.current=JSON.stringify({email:current.email,dailyDigest:current.dailyDigest});setData(current);setStale(false);setError("");setMessage("Preferences reloaded. Review your choices before saving.");}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>Reload preferences</button>}<div className="notification-save"><Link className="btn btn-outline" href={base}>Cancel</Link><button className="btn btn-primary" disabled={busy||stale}>{busy?"Saving…":"Save preferences"}</button></div>{data.updatedAt&&<p className="editor-help">Last saved {workspaceDate(data.updatedAt)}</p>}</form>
 <aside><section className="workspace-panel"><h2>Stay informed</h2><p className="workspace-badge">Email + in-app</p><p className="notification-explanation">Turning off a category stops optional emails only. Its updates still appear in your notification list.</p><p>Editorial staff can receive applications and decision requests in a daily digest. Security and account emails are always sent promptly.</p><Link className="workspace-backlink" href={base}>Back to all notifications →</Link></section></aside></div></>;
}
export function NotificationBell({admin=false}:{admin?:boolean}){
 const base=admin?"/admin/notifications":"/portal/notifications",[open,setOpen]=useState(false),[data,setData]=useState<Notices|null>(null),[error,setError]=useState(""),[retry,setRetry]=useState(0);
 useEffect(()=>{const controller=new AbortController();let pending=false;async function refresh(){if(pending||document.hidden)return;pending=true;try{const d=await accountApi<Notices>("/me/notifications?compact=true","GET",undefined,controller.signal);if(!controller.signal.aborted){setData(d);setError("");}}catch(e){if(!controller.signal.aborted)setError((e as Error).message);}finally{pending=false;}}void refresh();const timer=setInterval(refresh,60000);document.addEventListener("visibilitychange",refresh);window.addEventListener("psf-notifications-changed",refresh);return()=>{controller.abort();clearInterval(timer);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("psf-notifications-changed",refresh);};},[retry]);
 return <><button type="button" className="notification-bell" aria-label={error?"Notifications unavailable — open to retry":`Notifications${data?", "+data.unread+" unread":""}`} aria-haspopup="dialog" onClick={()=>{setOpen(true);setRetry(n=>n+1);}}><Bell size={20} aria-hidden/>{!!data?.unread&&<span aria-hidden>{data.unread>99?"99+":data.unread}</span>}{error&&<span aria-hidden>!</span>}</button>{open&&<Modal title="Notifications" onClose={()=>setOpen(false)}><div className="notification-bell-content">{error?<div role="alert"><p>{error}</p><button className="btn btn-outline" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>:!data?<p role="status">Loading updates…</p>:data.items.length?<ul role="list">{data.items.map(n=><li key={n.id} className={n.readAt?"":"is-unread"}><Link href={n.href} onClick={()=>setOpen(false)}>{n.title}{!n.readAt&&<span className="sr-only"> — unread</span>}</Link><small>{workspaceDate(n.createdAt)}</small></li>)}</ul>:<p>You have no notifications yet.</p>}</div><div className="modal-actions"><button className="btn btn-outline" onClick={()=>setOpen(false)}>Close</button><Link className="btn btn-primary" href={base} onClick={()=>setOpen(false)}>View all notifications</Link></div></Modal>}</>;
}
