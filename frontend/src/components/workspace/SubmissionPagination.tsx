'use client';
import {useEffect,useRef,useTransition} from 'react';
import {useRouter} from 'next/navigation';
export function SubmissionPagination({path,query,page,pages,pageSize,total}:{path:string;query:string;page:number;pages:number;pageSize:number;total:number}){
 const router=useRouter(),[pending,start]=useTransition(),previous=useRef(query);
 useEffect(()=>{if(previous.current===query)return;previous.current=query;if(document.activeElement instanceof HTMLInputElement && document.activeElement.type==='search')return;const result=document.getElementById('my-content-results');result?.focus({preventScroll:true});result?.scrollIntoView({block:'start',behavior:'instant'});},[query]);
 function navigate(nextPage:number,size=pageSize){const params=new URLSearchParams(query);params.delete('family');params.set('page',String(nextPage));params.set('pageSize',String(size));start(()=>router.push(path+'?'+params+'#my-content-results'));}
 return <div className="workspace-pagination contributor-pagination" aria-busy={pending}><p role="status">Showing {(page-1)*pageSize+1}–{Math.min(page*pageSize,total)} of {total}</p><label>Rows per page<select aria-label="Rows per page" value={pageSize} disabled={pending} onChange={event=>navigate(1,Number(event.target.value))}>{[25,50,100].map(size=><option value={size} key={size}>{size}</option>)}</select></label><div><button type="button" className="btn btn-outline" disabled={page<=1||pending} onClick={()=>navigate(page-1)}>Previous</button><span>Page {page} of {pages}</span><button type="button" className="btn btn-outline" disabled={page>=pages||pending} onClick={()=>navigate(page+1)}>Next</button></div></div>;
}
