"use client";
/* The prototype's three-dot menu for articles, reports and research. What it offers still comes
   from the record's own server-side controls, and every change goes through the reviewed dialog. */
import {useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {Eye,EyeOff,Pencil,RotateCcw,Trash2,UserPlus} from 'lucide-react';
import {accountApi} from '@/lib/auth-client';
import type {ManagedPublication,EditorialSubmission} from '@/lib/editorial';
import type {Family,Submission} from '@/lib/submissions';
import type {PublicationAvailability} from '../../../../shared/publication-availability';
import {RowMenu,type RowMenuItem} from '@/components/proto/RowMenu';
import {toast} from '@/components/proto/toast';
import {AvailabilityConfirmation} from './ContentAvailability';
import {RecoveryConfirmation,type ContentRecoveryState} from './ContentRecovery';
import {PermanentConfirmation} from './ContentPermanentDeletion';
import {SubmissionActions} from './SubmissionActions';

type Item={id:string;title:string;status:string;publishedSlug?:string|null;publishedPostId?:string|null;kind?:'publication'|'submission';slug?:string|null};
type Dialog=
 |{type:'availability';action:'deactivate'|'reactivate'|'decline_reactivation';path:string;state:PublicationAvailability;title:string}
 |{type:'recovery';action:'delete'|'restore';state:ContentRecoveryState}
 |{type:'purge';state:ContentRecoveryState}
 |{type:'draft';submission:Submission};
const noun:Record<Family,string>={articles:'article',reports:'report',research:'paper'};
const EDITABLE=['draft','revisions_requested','returned_formatting','minor_edits'];

export function ContentRowActions({item,family,admin=false,canFeature=false,canAssign=false}:{item:Item;family:Family;admin?:boolean;canFeature?:boolean;canAssign?:boolean}){
 const router=useRouter(),[items,setItems]=useState<RowMenuItem[]|null>(null),[dialog,setDialog]=useState<{value:Dialog;trigger:HTMLElement}|null>(null);
 const request=useRef<AbortController|null>(null);
 const target=(admin?'/admin/':'/portal/')+family+(admin&&item.kind==='publication'?'/published':'')+'/'+item.id,thing=noun[family];
 useEffect(()=>()=>request.current?.abort(),[]);
 useEffect(()=>{setItems(null);},[item.status,item.title]);
 const close=()=>setDialog(null);
 const done=(message:string)=>{setDialog(null);setItems(null);toast(message);router.refresh();};
 const ask=(value:Dialog)=>(trigger:HTMLButtonElement)=>setDialog({value,trigger});
 const publicLink=(path:string):RowMenuItem=>({label:'Copy public link',run:()=>{navigator.clipboard.writeText(window.location.origin+path).then(()=>toast('Link copied'),()=>toast('Copy is blocked. Open View to copy the address.'));}});
 const availability=(path:string,state:PublicationAvailability,owner:boolean):RowMenuItem[]=>[
  ...state.canDeactivate?[{label:'Deactivate',icon:EyeOff,run:ask({type:'availability',action:'deactivate',path,state,title:'Deactivate this '+thing})}]:[],
  ...state.canReactivate&&!owner?[{label:state.requestedAt?'Approve reactivation':'Reactivate',icon:RotateCcw,run:ask({type:'availability',action:'reactivate',path,state,title:'Reactivate this '+thing})}]:[],
  ...state.canRequestReactivation&&owner?[{label:'Reactivate (sends for approval)',icon:RotateCcw,run:ask({type:'availability',action:'reactivate',path,state,title:'Reactivate this '+thing})}]:[],
  ...state.canDecline&&!owner?[{label:'Decline reactivation',icon:EyeOff,run:ask({type:'availability',action:'decline_reactivation',path,state,title:'Decline this request'})}]:[],
 ];
 async function load(){
  request.current?.abort();const controller=new AbortController();request.current=controller;setItems(null);
  try{
   if(admin){
    const data=await accountApi<{publication?:ManagedPublication;submission?:EditorialSubmission}>(item.kind==='publication'?'/admin/publications/'+item.id:'/submissions/'+item.id,'GET',undefined,controller.signal);
    const record=data.publication||data.submission!,slug=data.publication?.slug||data.submission?.published?.slug,status=data.publication?.status||data.submission?.status||'',deletion=record.deletion;
    const live=['published','retracted'].includes(status)&&slug?'/'+family+'/'+slug:null,gone=!!deletion?.deletedAt;
    setItems([
     {label:'View',icon:Eye,href:target},
     ...record.canEdit&&!gone?[{label:'Edit',icon:Pencil,href:target+'/edit'}]:[],
     ...canAssign&&item.kind==='submission'&&!gone?[{label:'Assign reviewers',icon:UserPlus,href:target+'?tab=reviewers'}]:[],
     ...item.kind==='publication'&&canFeature&&['published','scheduled'].includes(status)?[{label:'Feature on a page',href:'/admin/featured?post='+item.id}]:[],
     ...live?[publicLink(live)]:[],
     ...data.publication?.availability&&!gone?availability('/admin/publications/'+item.id+'/availability',data.publication.availability,false):[],
     ...deletion?.canRestore?[{label:'Restore',icon:RotateCcw,run:ask({type:'recovery',action:'restore',state:deletion})}]:[],
     ...deletion?.canDelete?[{label:'Delete',icon:Trash2,danger:true,run:ask({type:'recovery',action:'delete',state:deletion})}]:[],
     ...deletion?.canHardDelete?[{label:'Delete permanently',icon:Trash2,danger:true,run:ask({type:'purge',state:deletion})}]:[],
    ]);
   }else{
    const live=['published','retracted'].includes(item.status)&&item.publishedSlug?'/'+family+'/'+item.publishedSlug:null;
    const view:RowMenuItem[]=item.status==='deleted'?[{label:'Deleted work is kept in our records. An authorised editor can restore it.',note:true}]:[{label:'View',icon:Eye,href:live||target},...EDITABLE.includes(item.status)?[{label:'Edit',icon:Pencil,href:target+'/edit'}]:[]];
    const extra:RowMenuItem[]=[];
    if(item.publishedPostId&&['published','inactive','pending_reactivation'].includes(item.status)){
     const path='/me/publications/'+item.publishedPostId+'/availability';
     extra.push(...availability(path,await accountApi<PublicationAvailability>(path,'GET',undefined,controller.signal),true));
    }
    if(item.status==='draft'){
     const {submission}=await accountApi<{submission:Submission}>('/submissions/'+item.id,'GET',undefined,controller.signal);
     extra.push({label:'Delete',icon:Trash2,danger:true,run:ask({type:'draft',submission})});
    }
    setItems([...view,...extra]);
   }
  }catch(e){if(!controller.signal.aborted)setItems([{label:'View',icon:Eye,href:target},{label:(e as Error).message,note:true}]);}
 }
 const open=dialog?.value;
 return <>
  <RowMenu title={item.title} onOpen={()=>void load()} items={items??[{label:'View',icon:Eye,href:target},{label:'Checking actions…',note:true}]}/>
  {open?.type==='availability'&&<AvailabilityConfirmation cta={open.action==='deactivate'?'Deactivate':open.action==='decline_reactivation'?'Decline request':admin?'Reactivate':'Send for approval'} action={open.action} title={open.title} path={open.path} recordLabel={thing} state={open.state} owner={!admin} trigger={dialog!.trigger} onClose={close} onSaved={()=>done(open.action==='deactivate'?thing[0].toUpperCase()+thing.slice(1)+' deactivated':open.action==='decline_reactivation'?'Reactivation declined':admin?thing[0].toUpperCase()+thing.slice(1)+' reactivated':thing[0].toUpperCase()+thing.slice(1)+' sent for approval')}/>}
  {open?.type==='recovery'&&<RecoveryConfirmation noun={thing} id={item.id} state={open.state} action={open.action} trigger={dialog!.trigger} onClose={close} onReload={()=>done('Record reloaded. Review it before trying again.')} onSaved={()=>done(open.action==='delete'?thing[0].toUpperCase()+thing.slice(1)+' deleted. You can find it under Deleted.':thing[0].toUpperCase()+thing.slice(1)+' restored')}/>}
  {open?.type==='purge'&&<PermanentConfirmation id={item.id} kind={open.state.kind} family={family} title={item.title} version={open.state.version} trigger={dialog!.trigger} onClose={close} onSaved={()=>done(thing[0].toUpperCase()+thing.slice(1)+' permanently deleted')}/>}
  {open?.type==='draft'&&<SubmissionActions item={open.submission} family={family} initialAction="delete" canDuplicate={false} dialogOnly={{onClose:close,onDone:done}}/>}
 </>;
}
