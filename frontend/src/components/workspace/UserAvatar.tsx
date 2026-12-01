'use client';
import {useState} from 'react';
import {Initials} from './WorkspaceKit';

export function UserAvatar({name,url,large=false}:{name:string;url?:string|null;large?:boolean}){
 const [failed,setFailed]=useState<string|null>(null);
 const size=large?72:36;
 const initials=name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase();
 return <span aria-hidden="true" className="inline-flex shrink-0">
  {url&&failed!==url
   ?<img src={url} alt="" loading="lazy" style={{width:size,height:size}} className="rounded-full object-cover" onError={()=>setFailed(url)}/>
   :<Initials i={initials} size={size} tone={large?'brand':'mint'}/>}
 </span>;
}
