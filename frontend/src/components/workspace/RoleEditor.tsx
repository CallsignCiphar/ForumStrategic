'use client';
import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import clsx from 'clsx';
import {Copy,Save,Trash2} from 'lucide-react';
import {btn} from '@/components/ui';
import {toast} from '@/components/proto/toast';
import {Field,TextInput,inputCls} from '@/components/form';
import {PermMatrix} from './roles/PermMatrix';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {accountApi,AccountError} from '@/lib/auth-client';
import {ROLE_COLORS,REVIEWER_CONFLICTS,type PlatformRole} from '@/lib/roles';
import {RoleBadge,PermissionSummary} from './RoleDetails';
import {Card,PageHead,Status} from './WorkspaceKit';
import {WorkspaceDialog} from './WorkspaceDialog';
import {SettingsLeaveGuard} from './SettingsLeaveGuard';
import {useMediaDiscard} from './MediaDiscardPrompt';
const changedOn=(value:string)=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',day:'numeric',month:'short',year:'numeric'}).format(new Date(value));
export function RoleEditor({role,permissions,grantable,editable,duplicate=false,actorRank,canCreate=false,members}:{role?:PlatformRole;permissions:string[];grantable:string[];editable:boolean;duplicate?:boolean;actorRank:number;canCreate?:boolean;members?:ReactNode}){
 const roleGrants=grantable.filter(p=>!['roles.view','roles.manage','settings.maintenance','users.impersonate_view'].includes(p));
 const router=useRouter(),creating=!role||duplicate,ranks=editable?[1,2,3,4].filter(n=>n<actorRank):[role?.rank??1];
 const [name,setName]=useState(role?role.name+(duplicate?' copy':''):''),[description,setDescription]=useState(role?.description||''),[color,setColor]=useState(role?.color||'green'),[rank,setRank]=useState(role&&ranks.includes(role.rank)?role.rank:ranks[0]||1),[selected,setSelected]=useState(new Set(role?.permissions||[])),[version,setVersion]=useState(role?.version||1);
 const [error,setError]=useState(''),[field,setField]=useState<string>(),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false),[stale,setStale]=useState(false),[uncertain,setUncertain]=useState(false),[ack,setAck]=useState(false),[deleting,setDeleting]=useState(false);
 const errorId=useId(),formId=useId(),feedback=useRef<HTMLParagraphElement>(null),removeTrigger=useRef<HTMLButtonElement>(null),pending=useRef<Record<string,unknown>|null>(null),submitted=useRef(false);
 const leave=useMediaDiscard(dirty,busy,{title:'Discard unsaved role changes?',description:'Your role name, colour and permission changes have not been saved.'});
 useEffect(()=>{if(error||message)feedback.current?.focus();},[error,message]);
 const conflict=selected.has('research.review')&&REVIEWER_CONFLICTS.some(p=>selected.has(p)),locked=!editable||busy||uncertain||stale;
 const change=()=>{setDirty(true);setMessage('');pending.current=null;};
 const invalid=(key:string)=>({'aria-invalid':field===key||undefined,'aria-describedby':field===key?errorId:undefined});
 const toggle=(list:string[],checked:boolean)=>{setSelected(previous=>{const next=new Set(previous);for(const p of list)if(roleGrants.includes(p)&&p!=='users.impersonate_view'){if(checked)next.add(p);else next.delete(p);}return next;});change();};
 async function reload(){setBusy(true);setError('');try{const data=await accountApi<{items:PlatformRole[]}>('/admin/roles'),saved=data.items.find(r=>r.id===role?.id);if(!saved)throw new Error('This role is no longer available. Return to the role list.');setName(saved.name);setDescription(saved.description);setRank(saved.rank);setSelected(new Set(saved.permissions));setColor(saved.color||'green');setVersion(saved.version);setAck(false);setStale(false);setUncertain(false);setDirty(false);pending.current=null;setMessage('Current role loaded. Review its permissions before editing.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function save(){setError('');setField(undefined);setMessage('');setBusy(true);pending.current??={requestId:crypto.randomUUID(),name,description,color,rank,permissions:[...selected],...creating?{}:{version,acknowledgeSystemChange:ack}};
  try{const result=await accountApi<{item:PlatformRole}>('/admin/roles'+(creating?'':'/'+role!.id),creating?'POST':'PATCH',pending.current);setVersion(result.item.version);pending.current=null;setDirty(false);setUncertain(false);setAck(false);toast((creating?'Role created. ':'Role saved. ')+'Updated access applies when affected accounts sign in again.');submitted.current=true;router.push('/admin/roles');router.refresh();}
  catch(e){setError((e as Error).message);if(e instanceof AccountError){setField(e.field);const unknown=['network','server_error','request_failed'].includes(e.code);setUncertain(unknown);setStale(e.code==='conflict'&&!e.field);if(!unknown)pending.current=null;}}finally{setBusy(false);}
 }
 const system=!!role?.system&&!duplicate,title=creating?'New role':role!.name;
 return <><SettingsLeaveGuard dirty={(dirty||busy)&&!submitted.current}/><PageHead title={title}
  crumbs={[{label:'Roles and permissions',href:'/admin/roles'},{label:title}]}
  badge={<span className="inline-flex flex-wrap gap-1.5"><Status s={system?'System':'Custom'}/><Status s="Super Admin only"/></span>}
  desc={creating?'Choose what this role can do':(system?'System':'Custom')+' role · '+role!.userCount+(role!.userCount===1?' user':' users')+' · last changed '+changedOn(role!.updatedAt)}/>
 <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
  <form id={formId} method="post" className="role-editor-form min-w-0 space-y-5" onSubmit={e=>{e.preventDefault();void save();}}>
   {error&&<p id={errorId} ref={feedback} tabIndex={-1} className="m-0 rounded-xl bg-danger-50 px-4 py-3 text-[14px] text-danger-700" role="alert">{error}</p>}
   {message&&<p ref={feedback} tabIndex={-1} className="auth-success m-0" role="status">{message}</p>}
   {stale&&<p className="role-reload m-0">Your unsaved choices are preserved. <button type="button" className="text-link" onClick={()=>leave.attempt(()=>void reload())}>Reload saved role</button></p>}
   <Card title="Role details">
    <div className="grid gap-5 sm:grid-cols-2">
     <Field label="Role name" required htmlFor="ro-name"><TextInput id="ro-name" value={name} onChange={e=>{setName(e.target.value);change();}} minLength={2} maxLength={80} readOnly={locked} required {...invalid('name')}/></Field>
     <Field label="Description" htmlFor="ro-description"><TextInput id="ro-description" value={description} onChange={e=>{setDescription(e.target.value);change();}} maxLength={500} readOnly={locked}/></Field>
     <Field label="Management rank" htmlFor="ro-rank" hint="A role cannot manage accounts at the same or a higher rank."><select id="ro-rank" className={inputCls} value={rank} disabled={locked} onChange={e=>{setRank(+e.target.value);change();}}>{ranks.map(n=><option key={n} value={n}>{n} · {n===1?'Contributor':n===5?'Super Admin':n===4?'Administrator':'Staff'}</option>)}</select></Field>
     <fieldset className="m-0 min-w-0 border-0 p-0" disabled={locked}><legend className="mb-2 p-0 text-sm font-semibold text-ink-800">Role chip colour</legend>
      <div className="flex min-h-12 flex-wrap items-center gap-2">{ROLE_COLORS.map(c=><label key={c} title={c[0].toUpperCase()+c.slice(1)} className={clsx('grid size-9 cursor-pointer place-items-center rounded-full transition has-focus-visible:outline-2 has-focus-visible:outline-brand-600',color===c?'ring-2 ring-brand-600':'ring-1 ring-line hover:ring-brand-300')}><input type="radio" name="roleColor" className="sr-only" value={c} checked={color===c} onChange={()=>{setColor(c);change();}}/><span className="role-swatch block size-5 rounded-full bg-(--role-ink)" data-color={c} aria-hidden/><span className="sr-only">{c[0].toUpperCase()+c.slice(1)}</span></label>)}<span className="ml-1"><span className="sr-only">Preview: </span><RoleBadge name={name||'Role name'} color={color}/></span></div>
     </fieldset>
    </div>
   </Card>
   <Card title="Permissions">
    <PermMatrix permissions={permissions} selected={selected} grantable={roleGrants} locked={locked} onToggle={toggle}/>
    {!editable&&<p className="mt-4 mb-0 text-[13px] text-ink-500">This role is read-only for your account.</p>}
    {conflict&&<p className="mt-4 mb-0 rounded-xl bg-danger-50 px-4 py-3 text-[14px] text-danger-700" role="alert">Reviewing research cannot be combined with editorial identity or decision access.</p>}
    {!creating&&system&&editable&&<div className="mt-4 rounded-2xl bg-attn-50 p-4"><p className="m-0 text-[14px]"><strong>System role.</strong> Changing this shared template affects every account assigned to it.</p><label className="auth-check mt-2"><input type="checkbox" checked={ack} disabled={locked} onChange={e=>setAck(e.target.checked)} {...invalid('acknowledgeSystemChange')}/>I understand that this system-role change affects every assigned account.</label></div>}
    {uncertain&&<p className="mt-4 mb-0" role="status">The response was interrupted. Check this same save before making more changes.</p>}
   </Card>
  </form>
  <aside className="min-w-0 space-y-5">
   {role&&!duplicate?members:<Card title="Assigned users"><p className="m-0 text-[14px] text-ink-500">Create the role first, then assign people to it.</p></Card>}
   <div className="flex flex-col gap-2">
    {editable&&<><button form={formId} className={btn('primary','lg','rounded-full')} disabled={busy||stale||selected.size===0||conflict||!creating&&!dirty||!creating&&system&&!ack}><Save className="size-4" aria-hidden/>{busy?'Saving…':uncertain?'Check save':creating?'Create role':'Save role'}</button><p className="m-0 text-center text-[12.5px] text-ink-500">Saving signs out affected accounts.</p></>}
    <Link className={btn('ghost','lg','rounded-full')} href="/admin/roles">Cancel</Link>
    {role&&!duplicate&&canCreate&&<Link className={btn('ghost','md','rounded-full')} href={'/admin/roles/new?copy='+role.id}><Copy className="size-4" aria-hidden/>Duplicate role</Link>}
    {role&&!system&&!duplicate&&editable&&<button type="button" ref={removeTrigger} className={btn('ghost','lg','rounded-full text-danger-700')} disabled={busy||uncertain} onClick={()=>leave.attempt(()=>setDeleting(true))}><Trash2 className="size-4" aria-hidden/>Delete role</button>}
   </div>
  </aside>
 </div>
 {deleting&&role&&<DeleteRole id={role.id} trigger={removeTrigger.current} onClose={()=>setDeleting(false)} onDeleted={()=>{setDirty(false);submitted.current=true;setDeleting(false);toast('Role removed. Any replacement you reviewed has been applied.');router.replace('/admin/roles');router.refresh();}}/>}{leave.prompt}</>;
}
function DeleteRole({id,trigger,onClose,onDeleted}:{id:string;trigger:HTMLElement|null;onClose:()=>void;onDeleted:()=>void}){
 type Preview={name:string;userCount:number;revision:string;roles:PlatformRole[];canReassign:boolean};
 const [data,setData]=useState<Preview|null>(null),[loading,setLoading]=useState(true),[replacement,setReplacement]=useState(''),[reason,setReason]=useState(''),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[stale,setStale]=useState(false),[uncertain,setUncertain]=useState(false);const alert=useRef<HTMLParagraphElement>(null),pending=useRef<Record<string,unknown>|null>(null),done=useRef(false);
 const load=async(signal?:AbortSignal)=>{setLoading(true);setError('');try{setData(await accountApi('/admin/roles/'+id,'GET',undefined,signal));setStale(false);setReplacement('');setConfirm(false);pending.current=null;}catch(e){if(!signal?.aborted)setError((e as Error).message);}finally{if(!signal?.aborted)setLoading(false);}};
 useEffect(()=>{const c=new AbortController();void load(c.signal);return()=>c.abort();},[id]);useEffect(()=>{if(error)alert.current?.focus();},[error]);const selected=data?.roles.find(r=>r.id===replacement);
 return <WorkspaceDialog title="Remove custom role" trigger={trigger} restoreFocus={()=>!done.current} onClose={()=>{if(!busy)onClose();}}><form method="post" className="workspace-modal-form" onSubmit={async e=>{e.preventDefault();if(!data)return;setBusy(true);setError('');pending.current??={requestId:crypto.randomUUID(),revision:data.revision,...selected?{reassignTo:selected.id,replacementVersion:selected.version}:{},reason};try{await accountApi('/admin/roles/'+id,'DELETE',pending.current);done.current=true;onDeleted();}catch(e){setError((e as Error).message);if(e instanceof AccountError){setStale(e.code==='conflict');const unknown=['network','server_error','request_failed'].includes(e.code);setUncertain(unknown);if(!unknown)pending.current=null;}}finally{setBusy(false);}}}><div className="workspace-modal-body auth-form">{loading&&<p role="status">Reviewing current assignments…</p>}{error&&<p ref={alert} tabIndex={-1} className="auth-error" role="alert">{error}</p>}{(stale||!data&&!loading)&&<button type="button" className="text-link" onClick={()=>void load()}>Reload removal review</button>}{data&&!loading&&<><p><strong>{data.name}</strong> is assigned to {data.userCount} account(s). The role will be removed permanently; account records and published content are retained.</p>{data.userCount>0&&<>{!data.canReassign?<p className="auth-feedback">Reassignment also requires permission to assign user roles.</p>:<label>Replacement role<select value={replacement} required disabled={busy||uncertain||stale} onChange={e=>{setReplacement(e.target.value);setConfirm(false);}}><option value="">Choose a role</option>{data.roles.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select><small>Unrelated roles are retained. Every account is validated together; one failed check cancels the entire operation.</small></label>}{selected&&<PermissionSummary subject="role" permissions={selected.permissions}/>}<p>Reassignment signs out every affected account. New staff and reviewer access requires two-factor authentication.</p></>}<label>Reason (optional)<textarea maxLength={500} value={reason} disabled={busy||uncertain||stale} onChange={e=>setReason(e.target.value)}/></label><label className="auth-check"><input type="checkbox" checked={confirm} disabled={busy||uncertain||stale} onChange={e=>setConfirm(e.target.checked)}/>I have reviewed the affected accounts and understand that this custom role will be removed.</label>{uncertain&&<p role="status">Check this same removal before starting another action.</p>}</>}</div><footer className="workspace-modal-actions"><div className="btn-row"><button className="btn btn-outline" type="button" data-dialog-cancel disabled={busy} onClick={onClose}>Cancel</button><button className="btn btn-danger" disabled={!data||loading||busy||stale||!confirm||!!data.userCount&&(!data.canReassign||!selected)}>{busy?'Removing…':uncertain?'Check removal':data?.userCount?'Reassign and remove':'Remove role'}</button></div></footer></form></WorkspaceDialog>;
}
