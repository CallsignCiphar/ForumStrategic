"use client";
import {useEffect,useState} from 'react';
import {WorkspaceDialog} from './WorkspaceDialog';
/** Preserve local crop and metadata work until the user explicitly leaves it. */
export function useMediaDiscard(dirty:boolean,busy=false,copy:{title:string;description:string}={title:'Discard unsaved image changes?',description:'Your selected file and unsaved image information will be discarded.'}){
 useEffect(()=>{const fn=(e:BeforeUnloadEvent)=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',fn);return()=>window.removeEventListener('beforeunload',fn);},[dirty]);
 const [action,setAction]=useState<null|(()=>void)>(null);
 return {attempt:(next:()=>void)=>{if(busy)return;if(dirty)setAction(()=>next);else next();},prompt:action?<WorkspaceDialog title={copy.title} onClose={()=>setAction(null)}><div className="workspace-modal-body"><p>{copy.description}</p></div><footer className="workspace-modal-actions"><button type="button" className="btn btn-outline" data-dialog-cancel onClick={()=>setAction(null)}>Keep editing</button><button type="button" className="btn btn-primary" onClick={()=>{setAction(null);action();}}>Discard changes</button></footer></WorkspaceDialog>:null};
}
