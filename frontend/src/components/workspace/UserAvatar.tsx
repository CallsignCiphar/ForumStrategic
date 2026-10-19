'use client';
import {useState} from 'react';
export function UserAvatar({name,url,large=false}:{name:string;url?:string|null;large?:boolean}){
 const [failed,setFailed]=useState<string|null>(null);
 return <span className={'user-avatar'+(large?' user-avatar-large':'')} aria-hidden="true">{url&&failed!==url?<img src={url} alt="" loading="lazy" onError={()=>setFailed(url)}/>:name.trim().split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase()}</span>;
}
