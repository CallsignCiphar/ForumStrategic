"use client";
/* The prototype's list card: a table from tablet up, stacked cards on phones. Cells are rendered by the page. */
import type {ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import clsx from 'clsx';

export type Col={key:string;label:string;className?:string;align?:'right'};
export type DataRow={id:string;href?:string;label?:string;cells:Record<string,ReactNode>};
type Props={cols:Col[];rows:DataRow[];mobile:{title:string;meta?:string[];end?:string;lead?:string};noun?:string;empty?:ReactNode;label?:string;
 selection?:{selected:string[];toggle:(id:string)=>void;toggleAll:()=>void}};

export function DataTable({cols,rows,mobile,noun='items',empty,label,selection}:Props){
 const router=useRouter();
 const open=(event:React.MouseEvent,row:DataRow)=>{if(row.href&&!(event.target as HTMLElement).closest('a,button,input,label,select,[role=menu],[role=dialog],dialog'))router.push(row.href);};
 const picked=(id:string)=>!!selection?.selected.includes(id);
 const check=(row:DataRow,size:string)=><input type="checkbox" aria-label={'Select '+(row.label||'row')} checked={picked(row.id)} onChange={()=>selection!.toggle(row.id)} className={clsx('accent-[#04411f]',size)}/>;
 const all=!!selection&&rows.length>0&&rows.every(r=>picked(r.id));
 return <div id="list-results" className="mt-4 bg-white rounded-[22px] shadow-soft overflow-hidden" role="region" aria-label={label||noun}>
  {!rows.length?(empty??<p className="m-0 p-10 text-center text-ink-500">No {noun} match these filters.</p>):<>
   <table className="hidden md:table w-full text-[14px] border-collapse">
    <thead><tr className="text-left text-[12.5px] text-ink-500 border-b border-line">
     {selection&&<th scope="col" className="w-12 pl-5"><input type="checkbox" aria-label="Select all" checked={all} onChange={selection.toggleAll} className="size-4 accent-[#04411f]"/></th>}
     {cols.map(c=><th scope="col" key={c.key} className={clsx('px-3 xl:px-4 py-3.5 font-semibold first:pl-6 last:pr-6',c.align==='right'&&'text-right',c.className)}>{c.label||<span className="sr-only">Actions</span>}</th>)}
    </tr></thead>
    <tbody>{rows.map(r=><tr key={r.id} onClick={e=>open(e,r)} className={clsx('border-b border-line last:border-0 transition',r.href&&'cursor-pointer hover:bg-brand-50/50',picked(r.id)&&'bg-mint-100/40')}>
     {selection&&<td className="pl-5">{check(r,'size-4')}</td>}
     {cols.map(c=><td key={c.key} className={clsx('px-3 xl:px-4 py-3.5 first:pl-6 last:pr-6 align-middle',c.align==='right'&&'text-right tabular-nums',c.className)}>{r.cells[c.key]}</td>)}
    </tr>)}</tbody>
   </table>
   <ul role="list" className="md:hidden m-0 p-0 list-none divide-y divide-line">{rows.map(r=><li key={r.id} className={clsx('flex gap-3 p-4',picked(r.id)&&'bg-mint-100/40')}>
    {selection&&check(r,'mt-1 size-5 shrink-0')}
    {mobile.lead&&<div className="shrink-0">{r.cells[mobile.lead]}</div>}
    <div className="min-w-0 flex-1" onClick={e=>open(e,r)}>
     <div className="min-w-0 wrap-anywhere">{r.cells[mobile.title]}</div>
     {mobile.meta&&<div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-ink-500">{mobile.meta.map(m=><span key={m} className="min-w-0 wrap-anywhere">{r.cells[m]}</span>)}</div>}
    </div>
    {mobile.end&&<div className="shrink-0 self-center">{r.cells[mobile.end]}</div>}
   </li>)}</ul>
  </>}
 </div>;
}
