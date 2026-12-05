'use client';
import {useState} from 'react';
import {Initials} from './WorkspaceKit';

export function UserAvatar({name,url,large=false}:{name:string;url?:string|null;large?:boolean}){
 const [failed,setFailed]=useState<string|null>(null);
 const size=large?72:36;
 // Skip honorifics and bracketed notes so "Dr Imran Siddiqui" reads IS, as in the prototype.
 const words=name.replace(/\([^)]*\)/g,' ').split(/\s+/).filter(word=>/^\p{L}/u.test(word)&&!/^(dr|prof|mr|mrs|ms|col|colonel|brig|brigadier|gen|general|maj|major|capt|captain|lt|air|vice|cdre|commodore|cmdr|adm|admiral|marshal|gp|wg|sqn|flt|ldr|amb|ambassador|justice|retd)\.?$/i.test(word));
 const initials=(words.length?words:[name.trim()||'?']).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase();
 return <span aria-hidden="true" className="inline-flex shrink-0">
  {url&&failed!==url
   ?<img src={url} alt="" loading="lazy" style={{width:size,height:size}} className="rounded-full object-cover" onError={()=>setFailed(url)}/>
   :<Initials i={initials} size={size} tone={large?'brand':'mint'}/>}
 </span>;
}
