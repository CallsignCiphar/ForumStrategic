'use client';

import {useEffect,useRef,useTransition,type ReactNode} from 'react';
import {useRouter} from 'next/navigation';

export function UserDirectoryFilters({children}:{children:ReactNode}){
 const router=useRouter(),[pending,startTransition]=useTransition(),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 function apply(form:HTMLFormElement,delay=0){
  if(timer.current)clearTimeout(timer.current);
  const navigate=()=>{
   const query=new URLSearchParams();
   for(const [key,value] of new FormData(form)){
    if(typeof value==='string'&&value.trim()&&key!=='page')query.append(key,value.trim());
   }
   startTransition(()=>router.replace('/admin/users'+(query.size?'?'+query:''),{scroll:false}));
  };
  if(delay)timer.current=setTimeout(navigate,delay);
  else navigate();
 }
 return <form action="/admin/users" className="user-filter-form" aria-busy={pending||undefined} onSubmit={event=>{
  event.preventDefault();
  apply(event.currentTarget);
 }} onChange={event=>{
  const control=event.target;
  apply(event.currentTarget,control instanceof HTMLInputElement&&['search','text','date'].includes(control.type)?350:0);
 }}>
  {children}
  <button type="submit" className="sr-only focus:not-sr-only">Update search</button>
  <span role="status" className="sr-only">{pending?'Updating users…':''}</span>
 </form>;
}
