'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import {Save} from 'lucide-react';
import {accountApi} from '@/lib/auth-client';
import {Card} from '@/components/workspace/WorkspaceKit';
import {Field,TextInput} from '@/components/form';
import {ProfilePhotoField} from '@/components/workspace/ProfilePhotoField';
import {SettingsLeaveGuard} from '@/components/workspace/SettingsLeaveGuard';
import {toast} from '@/components/proto/toast';
import {btn} from '@/components/ui';
import type {ProfileData,ProfilePhoto} from '@/components/workspace/ProfileFields';

/** Name, job title and photo on the staff account page. Saves through the same profile endpoint as the full editor. */
export function useAdminProfile(enabled:boolean,onSaved:()=>void){
 const router=useRouter(),[record,setRecord]=useState<ProfileData>(),[name,setName]=useState(''),[title,setTitle]=useState(''),[photo,setPhoto]=useState<ProfilePhoto|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[field,setField]=useState('');
 const restore=(data:ProfileData)=>{setRecord(data);setName(data.name);setTitle(data.profile?.title||'');setPhoto(data.photo||null);setError('');setField('');};
 useEffect(()=>{if(enabled)accountApi<ProfileData>('/me/profile').then(restore).catch(e=>setError((e as Error).message));},[enabled]);
 const dirty=!!record&&(name!==record.name||title!==(record.profile?.title||'')||(photo?.id||null)!==(record.photo?.id||null));
 async function save(){
  if(!record||busy||!dirty)return;
  const trimmed=name.trim();
  if(trimmed.length<2){setField('name');setError('Enter your name.');return;}
  setBusy(true);setError('');setField('');
  try{
   restore(await accountApi<ProfileData>('/me/profile','PATCH',{...(trimmed!==record.name?{name:trimmed,displayName:trimmed}:{}),title,photoId:photo?.id||null,revision:record.revision}));
   toast('Changes saved');onSaved();router.refresh();
  }catch(e){setError((e as Error).message);setField((e as {field?:string}).field||'');}
  finally{setBusy(false);}
 }
 const actions=<><button type="button" className={btn('ghost','md','rounded-full')} disabled={!dirty||busy} onClick={()=>record&&restore(record)}>Discard</button><button type="button" className={btn('primary','md','rounded-full')} disabled={!dirty||busy} onClick={()=>void save()}><Save className="size-4" aria-hidden/>{busy?'Saving…':'Save changes'}</button></>;
 const card=<Card title="Profile"><SettingsLeaveGuard dirty={dirty||busy}/>
  {error&&<p role="alert" className="auth-error mb-4">{error}</p>}
  {record?<div className="space-y-5">
   <div className="admin-account-photo"><ProfilePhotoField sourceProfile title="Profile picture" name={name} photo={photo} disabled={busy} onChange={setPhoto}/></div>
   <div className="grid gap-5 sm:grid-cols-2"><Field label="Name" required htmlFor="account-name" error={field==='name'?error:undefined}><TextInput id="account-name" value={name} maxLength={101} disabled={busy} onChange={e=>setName(e.target.value)}/></Field><Field label="Job title" htmlFor="account-title"><TextInput id="account-title" value={title} maxLength={120} disabled={busy} onChange={e=>setTitle(e.target.value)}/></Field></div>
   <Link href="/admin/account/profile" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-brand-700">Edit author profile</Link>
  </div>:!error&&<p role="status" className="text-[13.5px] text-ink-500">Loading profile…</p>}
 </Card>;
 return {card,actions};
}
