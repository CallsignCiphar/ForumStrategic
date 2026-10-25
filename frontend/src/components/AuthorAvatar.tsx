"use client";
import {useState} from 'react';
export function AuthorAvatar({name,src,large=false}:{name:string;src?:string;large?:boolean}){
 const [failed,setFailed]=useState(false),initials=name.split(/\s+/).map(w=>w[0]).slice(0,2).join('');
 return src&&!failed?<img className={'reader-author-avatar'+(large?' large':'')} src={src} alt="" width={large?72:44} height={large?72:44} loading="lazy" onError={()=>setFailed(true)}/>:<span className={'author-initials'+(large?' large':'')} aria-hidden="true">{initials}</span>;
}
