'use client';
/* The prototype's single "Invite user" form, saving through the reviewed invitation endpoint. */
import Link from 'next/link';
import clsx from 'clsx';
import {useRouter} from 'next/navigation';
import {useEffect,useId,useRef,useState} from 'react';
import {Camera,ClipboardCheck,Crown,FileText,GraduationCap,PenSquare,Send,ShieldCheck,Star,type LucideIcon} from 'lucide-react';
import type {Topic} from '@psf/contracts';
import {accountApi,AccountError} from '@/lib/auth-client';
import type {PlatformRole} from '@/lib/roles';
import {btn} from '@/components/ui';
import {Field,TextArea,TextInput,inputCls} from '@/components/form';
import {toast} from '@/components/proto/toast';
import {PageHead} from './WorkspaceKit';
import {ProfilePhotoField} from './ProfilePhotoField';
import type {ProfilePhoto} from './ProfileFields';
import {ProfileLinksEditor} from './ProfileLinksEditor';
import type {ProfileLink} from '../../../../shared/profile-links';
import {SettingsLeaveGuard} from './SettingsLeaveGuard';

export type InvitationOptions={items:PlatformRole[];mandatoryMfaRoleIds:string[];topics:Topic[]};
type Result={userId:string;invitationId:string;expiresAt:string;replayed:boolean};
const roleCopy:Record<string,[LucideIcon,string]>={
 article_writer:[FileText,'Submits articles and reports for editorial review.'],
 research_writer:[GraduationCap,'Submits research papers for peer review.'],
 academic_reviewer:[ClipboardCheck,'Reviews research papers.'],
 psf_reviewer:[ClipboardCheck,'Reviews research papers.'],
 expert:[Star,'Listed on the Experts page, can write by invitation.'],
 photographer:[Camera,'Contributes photographs to the gallery.'],
 editor:[PenSquare,'Reviews and publishes articles and reports.'],
 admin:[Crown,'Manages content, accounts and editorial work.'],
};
// Roles the supplied design offers first, followed by the other roles this account may grant.
const roleRank=(key:string)=>{const index=['academic_reviewer','psf_reviewer','expert','editor','admin'].indexOf(key);return index<0?5:index;};
export function splitName(full:string){const parts=full.trim().split(/\s+/);return {firstName:parts[0]||'',lastName:parts.slice(1).join(' ')};}

export function InviteUser({items:roles,topics,mandatoryMfaRoleIds,canViewUsers=false}:InvitationOptions&{canViewUsers?:boolean}){
 const router=useRouter();
 const [socialLinks,setSocialLinks]=useState<ProfileLink[]>([]),[selected,setSelected]=useState<string[]>([]),[expertise,setExpertise]=useState<string[]>([]),[values,setValues]=useState<Record<string,string>>({}),[photo,setPhoto]=useState<ProfilePhoto|null>(null),[isPublic,setPublic]=useState(false),[visibilityTouched,setVisibilityTouched]=useState(false),[requireMfa,setMfa]=useState(false),[error,setError]=useState(''),[errorField,setErrorField]=useState<string>(),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[created,setCreated]=useState<Result|null>(null);
 const requestId=useRef(''),pending=useRef<unknown>(null),feedback=useRef<HTMLParagraphElement>(null),errorId=useId();
 const chosen=roles.filter(r=>selected.includes(r.id)),reviewer=chosen.some(r=>r.permissions.includes('research.review')),research=chosen.some(r=>r.key==='research_writer'),expert=chosen.some(r=>r.key==='expert'),contributor=reviewer||chosen.some(r=>['article_writer','research_writer','expert'].includes(r.key)),mandatory=selected.some(id=>mandatoryMfaRoleIds.includes(id)),bioMax=expert?120:160,designationRequired=research||reviewer||expert;
 const publicDetails=visibilityTouched?isPublic:contributor&&!reviewer;
 const choices=topics.flatMap(t=>[{slug:t.slug,name:t.name},...t.subtopics.map(s=>({slug:t.slug+'/'+s.slug,name:t.name+' / '+s.name}))]);
 const done=canViewUsers?'/admin/users?tab=invited':'/portal/account';
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 // Leave only after the guard has seen that nothing is unsaved.
 useEffect(()=>{if(created){toast('Invitation sent to '+values.email+'. The link expires in 72 hours.');router.push(done);router.refresh();}},[created]); // eslint-disable-line react-hooks/exhaustive-deps
 const changed=(key:string,value:string)=>setValues(v=>({...v,[key]:value}));
 const invalid=(key:string)=>({'aria-invalid':errorField===key||undefined,'aria-describedby':errorField===key?errorId:undefined});
 const text=(key:string,label:string,required=false,maxLength=120,type='text',hint?:string)=><Field label={label} required={required} hint={hint} htmlFor={'invite-'+key}><TextInput id={'invite-'+key} name={key} type={type} value={values[key]||''} onChange={e=>changed(key,e.target.value)} required={required} maxLength={maxLength} {...errorField===key?{'aria-invalid':true}:{}}/></Field>;
 function fail(message:string,field:string){setError(message);setErrorField(field);}
 async function send(){
  if(busy)return;setError('');setErrorField(undefined);
  if(!pending.current){
   const name=splitName(values.fullName||'');
   if(name.firstName.length<2||name.lastName.length<2)return fail('Enter a first name and a last name, each at least 2 characters.','fullName');
   if(name.firstName.length>50||name.lastName.length>50)return fail('Keep the first name and the rest of the name within 50 characters each.','fullName');
   if(!selected.length)return fail('Choose at least one role.','roleIds');
   if(contributor&&!expertise.length)return fail('Select at least one area of expertise.','expertise');
   requestId.current||=crypto.randomUUID();
   pending.current={requestId:requestId.current,...name,email:values.email,personalMessage:values.personalMessage?.trim()||undefined,roleIds:selected,photoId:photo?.id||null,designation:values.designation||'',requireMfa,isPublic:contributor&&publicDetails,...contributor?{institution:values.institution||'',description:values.description||'',expertise,department:values.department||'',socialLinks}:{},...research?{programme:values.programme||'',graduationStatus:values.graduationStatus||null,graduationYear:['enrolled','graduated'].includes(values.graduationStatus)&&values.graduationYear?Number(values.graduationYear):null}:{}};
  }
  setBusy(true);
  try{setCreated(await accountApi<Result>('/admin/invitations','POST',pending.current));setUncertain(false);}
  catch(e){setError((e as Error).message);if(e instanceof AccountError&&['bad_request','invalid','validation_error','invalid_request','forbidden','conflict'].includes(e.code)){pending.current=null;setUncertain(false);setErrorField(['firstName','lastName'].includes(e.field||'')?'fullName':e.field);}else setUncertain(true);}
  finally{setBusy(false);}
 }
 const dirty=!created&&(busy||selected.length>0||Object.values(values).some(Boolean)||!!photo);
 return <>
  <SettingsLeaveGuard dirty={dirty}/>
  <PageHead title="Invite user" desc="Invited users set their own password. Writers apply through the public signup instead." crumbs={canViewUsers?[{label:'Users',href:'/admin/users'},{label:'Invite user'}]:undefined}/>
  <form method="post" className="invite-form flex max-w-3xl flex-col gap-6 rounded-[28px] bg-white p-5 shadow-soft sm:p-8" onChange={()=>{if(error&&!uncertain){setError('');setErrorField(undefined);}}} onSubmit={e=>{e.preventDefault();void send();}}>
   {error&&<p id={errorId} ref={feedback} tabIndex={-1} role="alert" className="m-0 rounded-xl bg-danger-50 px-4 py-3 text-[14px] text-danger-700">{error}</p>}
   <fieldset disabled={busy||uncertain} className="m-0 min-w-0 border-0 p-0"><div className="flex min-w-0 flex-col gap-6">
    <div className="grid gap-5 sm:grid-cols-2">
     {text('fullName','Full name',true,101)}
     {text('email','Email',true,254,'email','The invitation goes here. It expires after 72 hours.')}
    </div>
    <fieldset className="m-0 min-w-0 border-0 p-0" {...invalid('roleIds')}>
     <legend className="mb-1 p-0 text-sm font-semibold">Role<span className="text-danger-700" aria-hidden>*</span></legend>
     <p className="mt-0 mb-3 text-[13px] text-ink-500">Select one or more. The list depends on your own permissions.</p>
     <div className="grid gap-3 sm:grid-cols-2">{[...roles].sort((a,b)=>roleRank(a.key)-roleRank(b.key)).map(role=>{const [Icon,copy]=roleCopy[role.key]||[ShieldCheck,role.permissions.length+' permissions'],on=selected.includes(role.id);return <label key={role.id} className={clsx('relative flex cursor-pointer gap-3 rounded-2xl p-4 ring-1 transition has-focus-visible:outline-2 has-focus-visible:outline-brand-600',on?'bg-mint-100/50 ring-2 ring-brand-600':'ring-line-strong hover:ring-brand-300')}>
      <input type="checkbox" className="sr-only" checked={on} onChange={event=>{const {checked}=event.currentTarget;setSelected(prev=>checked?[...prev,role.id]:prev.filter(id=>id!==role.id));}}/>
      <span className={clsx('grid size-10 shrink-0 place-items-center rounded-xl',on?'bg-brand-800 text-white':'bg-canvas text-brand-700')}><Icon className="size-5" aria-hidden/></span>
      <span className="min-w-0"><span className="block font-semibold">{role.name}</span><span className="block text-[13px] text-ink-500">{(role.description||copy).replace(/\.?$/,'.')}{mandatoryMfaRoleIds.includes(role.id)?' 2FA required.':''}</span></span>
     </label>;})}</div>
     {!roles.length&&<p>No roles are available for you to invite. Ask a higher-ranked administrator to create the account.</p>}
    </fieldset>
    <div className="grid gap-5 sm:grid-cols-2">
     {text('designation','Designation',designationRequired,80)}
     {text('institution','Institution',research||reviewer,120)}
    </div>
    {contributor&&<>
     <Field label={reviewer?'Professional description':expert?'Short biography':'Biography'} required={reviewer||expert} counter={(values.description||'').length+' / '+bioMax} htmlFor="invite-description"><TextArea id="invite-description" name="description" rows={4} value={values.description||''} onChange={e=>changed('description',e.target.value)} required={reviewer||expert} minLength={reviewer?20:undefined} maxLength={bioMax}/></Field>
     <fieldset className="m-0 min-w-0 border-0 p-0" {...invalid('expertise')}><legend className="mb-1 p-0 text-sm font-semibold">Expertise<span className="text-danger-700" aria-hidden>*</span></legend><p className="mt-0 mb-3 text-[13px] text-ink-500">Choose 1 to 5. {expertise.length} selected.</p>
      <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto p-0.5">{choices.map(c=>{const on=expertise.includes(c.slug);return <button key={c.slug} type="button" aria-pressed={on} disabled={!on&&expertise.length>=5} onClick={()=>setExpertise(prev=>on?prev.filter(v=>v!==c.slug):[...prev,c.slug])} className={clsx('min-h-9 cursor-pointer rounded-full border-0 px-3.5 text-sm font-medium transition disabled:cursor-default disabled:opacity-45',on?'bg-brand-800 text-white':'bg-canvas text-ink-700 ring-1 ring-line')}>{c.name}</button>;})}</div>
     </fieldset>
    </>}
    <Field label="Personal message" hint="Optional. Added to the invitation email. Leave out passwords or confidential details." htmlFor="invite-personalMessage"><TextArea id="invite-personalMessage" name="personalMessage" rows={4} maxLength={500} value={values.personalMessage||''} onChange={e=>changed('personalMessage',e.target.value)}/></Field>
    <details className="rounded-2xl ring-1 ring-line">
     <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">More options</summary>
     <div className="auth-form space-y-5 border-t border-line p-4">
      <ProfilePhotoField photo={photo} onChange={setPhoto} endpoint="/api/v1/admin/invitations/photo" visibilityHint="This photo is scanned and saved privately for this invitation. Unused uploads expire after 24 hours and are removed by daily cleanup."/>
      {contributor&&<>{text('department','Department / faculty')}<ProfileLinksEditor initial={socialLinks} onChange={setSocialLinks} error={errorField?.startsWith('socialLinks')?error:undefined} disabled={busy}/></>}
      {research&&<div className="space-y-4"><p className="m-0 text-[13px] text-ink-500">Education details stay private.</p>{text('programme','Programme / degree')}<Field label="Graduation status" htmlFor="invite-graduationStatus"><select id="invite-graduationStatus" className={inputCls} value={values.graduationStatus||''} onChange={e=>changed('graduationStatus',e.target.value)}><option value="">Not provided</option><option value="enrolled">Currently enrolled</option><option value="graduated">Graduated</option><option value="professional">Not applicable (faculty / professional)</option></select></Field>{['enrolled','graduated'].includes(values.graduationStatus)&&<Field label={values.graduationStatus==='enrolled'?'Expected graduation year':'Graduation year'} required htmlFor="invite-graduationYear"><TextInput id="invite-graduationYear" type="number" required min={1950} max={new Date().getFullYear()+(values.graduationStatus==='enrolled'?15:0)} value={values.graduationYear||''} onChange={e=>changed('graduationYear',e.target.value)}/></Field>}</div>}
      {contributor&&<><label className="auth-check"><input type="checkbox" checked={publicDetails} onChange={e=>{setPublic(e.target.checked);setVisibilityTouched(true);}}/>Show public profile details after account setup</label><p className="small">The recipient can decline this during setup. Email and education details remain private.</p></>}
      <label className="auth-check"><input type="checkbox" checked={mandatory||requireMfa} disabled={mandatory} onChange={e=>setMfa(e.target.checked)}/>Require two-factor authentication</label><p className="small">{mandatory?'This is mandatory for at least one selected role.':'If enabled, the recipient must set up an authenticator before using their workspace.'}</p>
     </div>
    </details>
   </div></fieldset>
   {uncertain&&<p role="status" className="m-0 rounded-xl bg-attn-50 px-4 py-3 text-[14px]">The response could not be confirmed. Your details are preserved. Check the invitation again to recover the result without creating another account.</p>}
   <div className="flex flex-col-reverse justify-end gap-2 border-t border-line pt-4 sm:flex-row"><Link href={canViewUsers?'/admin/users':'/portal/account'} className={btn('ghost','lg','rounded-full')}>Cancel</Link><button className={btn('primary','lg','rounded-full')} disabled={busy||!!created||!roles.length}><Send className="size-4" aria-hidden/>{busy?'Sending…':uncertain?'Check invitation':'Send invitation'}</button></div>
  </form>
 </>;
}
