'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import type {Topic} from '@psf/contracts';
import {accountApi} from '@/lib/auth-client';
import {ProfileFields,profileFields,type ProfileData,type ProfilePhoto} from './ProfileFields';
import {firstInvalidProfileField,focusProfileIssue,profileSaveIssue,type ProfileIssue} from './profile-form-errors';
import {ProfileLivePreview} from './ProfileLivePreview';
import {publicProfileDraft} from '../../../../shared/profile-preview';
import {ProfilePhotoField} from './ProfilePhotoField';
import {SettingsLeaveGuard} from './SettingsLeaveGuard';
import {WorkspaceDialog} from './WorkspaceDialog';
import {Card,PageHead} from './WorkspaceKit';
import {Save} from 'lucide-react';
import {btn} from '@/components/ui';
export type {ProfileData} from './ProfileFields';
export function ProfileForm({data,topics,researchEnabled=true,photographer=false}:{data:ProfileData;topics:Topic[];researchEnabled?:boolean;photographer?:boolean}){
 const errorId=useId(),formId=errorId+'-profile';const [issue,setIssue]=useState<ProfileIssue>();
 const [previewDraft,setPreviewDraft]=useState(()=>publicProfileDraft(data.profile||{},data.name));
 const router=useRouter(),[record,setRecord]=useState(data),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false),[expertise,setExpertise]=useState(data.profile?.expertise||[]),[photo,setPhoto]=useState<ProfilePhoto|null>(data.photo||null),[cover,setCover]=useState<ProfilePhoto|null>(data.cover||null),[key,setKey]=useState(0),[dirty,setDirty]=useState(false),[discard,setDiscard]=useState<'reset'|'reload'|null>(null);
 const formRef=useRef<HTMLFormElement>(null),feedback=useRef<HTMLParagraphElement>(null),success=useRef<HTMLParagraphElement>(null);
 const stale=!!issue?.stale;
 useEffect(()=>{if(issue&&!busy)focusProfileIssue(issue,formRef.current,feedback.current);},[issue,busy]);
 useEffect(()=>{if(saved)success.current?.focus();},[saved]);
 function markEdited(){setDirty(true);setSaved(false);if(!stale)setIssue(undefined);}
 function restore(next:ProfileData){setRecord(next);setPreviewDraft(publicProfileDraft(next.profile||{},next.name));setExpertise(next.profile?.expertise||[]);setPhoto(next.photo||null);setCover(next.cover||null);setDirty(false);setIssue(undefined);setKey(k=>k+1);}
 async function discardChanges(){const action=discard;setDiscard(null);setBusy(true);try{restore(action==='reload'?await accountApi<ProfileData>('/me/profile'):record);setSaved(false);requestAnimationFrame(()=>formRef.current?.querySelector<HTMLInputElement>('input[name=firstName]')?.focus());}catch(e){setIssue({...profileSaveIssue(e),stale});}finally{setBusy(false);}}
 return <><SettingsLeaveGuard dirty={dirty||busy}/>
 <PageHead title="Profile" desc="What readers see on your author page and bylines" actions={<>
  <button type="button" className={btn('ghost','md','rounded-full')} disabled={busy||!dirty} onClick={()=>setDiscard('reset')}>Cancel</button>
  <button type="submit" form={formId} className={btn('primary','md','rounded-full')} disabled={busy||stale}><Save className="size-4" aria-hidden />{busy?'Saving…':'Save changes'}</button>
 </>}/>
 <div className="profile-editor-layout source-profile-layout"><div className="profile-editor-main"><form id={formId} method="post" ref={formRef} className="space-y-5" noValidate onChange={e=>{
  if(!e.currentTarget.contains(e.target as Node))return;
  markEdited();
  setPreviewDraft(publicProfileDraft(Object.fromEntries(new FormData(e.currentTarget)),record.name));
 }} onSubmit={async e=>{
  e.preventDefault();
  if(busy||stale)return;
  const invalid=firstInvalidProfileField(e.currentTarget);
  if(invalid){setIssue(invalid);return;}
  const fields=profileFields(e.currentTarget,expertise,!!record.profile?.expertise.length,record);
  setBusy(true);setIssue(undefined);setSaved(false);
  try{
   const result=await accountApi<ProfileData>('/me/profile','PATCH',{...fields,photoId:photo?.id||null,coverPhotoId:cover?.id||null,revision:record.revision});
   restore(result);setSaved(true);router.refresh();
  }catch(e){setIssue(profileSaveIssue(e));}
  finally{setBusy(false);}
 }}>
 {issue&&<p ref={feedback} tabIndex={-1} role="alert" className="auth-error">{issue.message}</p>}
 {stale&&<p className="profile-conflict">Your edits remain here. <button className="text-link" type="button" disabled={busy} onClick={()=>setDiscard('reload')}>Reload saved profile</button></p>}
 <Card title="Photos"><div className="space-y-6">
  <ProfilePhotoField sourceProfile title="Profile picture" name={previewDraft.name==='Your name'?undefined:previewDraft.name} photo={photo} disabled={busy||stale} onChange={next=>{setPhoto(next);markEdited();}}/>
  <ProfilePhotoField sourceProfile title="Cover photo" kind="profile-cover" endpoint="/api/v1/me/profile/cover" photo={cover} disabled={busy||stale} onChange={next=>{setCover(next);markEdited();}}/>
 </div></Card>
 <fieldset disabled={busy||stale} className="profile-fields profile-fields-sectioned min-w-0 border-0 p-0 m-0 space-y-5"><ProfileFields sectioned issue={issue} onLinksEdited={markEdited} key={key} data={record} topics={topics} expertise={expertise} onExpertise={value=>{setExpertise(value);markEdited();}}/></fieldset>
 {saved&&<p ref={success} tabIndex={-1} role="status" className="auth-success">Your profile has been saved.</p>}

 <p className="text-sm text-ink-600 empty:hidden" aria-live="polite">{dirty?'Unsaved changes':''}</p></form></div><ProfileLivePreview draft={previewDraft} photo={photo} cover={cover} expertise={expertise} topics={topics} hasSaved={!!record.profile} revision={record.revision} dirty={dirty} researchEnabled={researchEnabled} photographer={photographer}/></div>
 {discard&&<WorkspaceDialog title="Discard unsaved profile changes?" onClose={()=>setDiscard(null)}><div className="workspace-modal-body"><p>Your unsaved text and photo selection will be discarded. {discard==='reload'?'The latest saved profile will be loaded.':'Your last saved profile will be restored.'}</p></div><footer className="workspace-modal-actions"><button type="button" className="btn btn-outline" data-dialog-cancel onClick={()=>setDiscard(null)}>Keep editing</button><button type="button" className="btn btn-primary" onClick={()=>void discardChanges()}>Discard changes</button></footer></WorkspaceDialog>}</>;
}
