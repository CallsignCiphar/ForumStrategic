"use client";
import {createContext,useCallback,useRef,useState} from "react";

type UploadTracker=(id:string,active:boolean)=>void;
/** One editor may upload several independent files. Keep its draft snapshot stable until every request settles. */
export const PrivateUploadContext=createContext<UploadTracker|null>(null);
export function usePrivateUploads(){
 const requests=useRef(new Set<string>()),[count,setCount]=useState(0);
 const track=useCallback<UploadTracker>((id,active)=>{
  const changed=active?!requests.current.has(id):requests.current.has(id);
  if(!changed)return;
  if(active)requests.current.add(id);else requests.current.delete(id);
  setCount(requests.current.size);
 },[]);
 const isUploading=useCallback(()=>requests.current.size>0,[]);
 return {track,isUploading,uploading:count>0};
}
