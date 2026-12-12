'use client';
import {useEffect,useId,useRef,useState,type KeyboardEvent,type ReactNode} from 'react';
import {Link2,Plus,X} from 'lucide-react';
import {inputCls} from '@/components/form';
const iconButton='size-8 pointer-coarse:size-11 grid place-items-center rounded-lg text-ink-700 hover:bg-canvas';

export type EditorListItem={key:string;text:string;url?:string};
/** Numbered list with an add row, in the supplied design. Items stay editable in place;
 *  Alt + Up or Down arrow changes their order. */
export function EditorList({id,title,hint,items,max,textMax,placeholder,noun,itemId,onChange,withUrl=false,newItem,children}:{
 id?:string;title:string;hint:string;items:EditorListItem[];max:number;textMax:number;placeholder:string;noun:string;itemId?:(index:number)=>string|undefined;
 onChange:(items:EditorListItem[])=>void;withUrl?:boolean;newItem:(text:string)=>EditorListItem;children?:ReactNode;
}){
 const uid=useId(),root=useRef<HTMLElement>(null),entry=useRef<HTMLInputElement>(null),focus=useRef<number|null>(null);
 const [pending,setPending]=useState(''),[links,setLinks]=useState<string[]>([]),[announcement,setAnnouncement]=useState('');
 useEffect(()=>{const fields=root.current?.querySelectorAll<HTMLTextAreaElement>('textarea[data-list-text]');fields?.forEach(fit);if(focus.current===null)return;const index=focus.current;focus.current=null;(fields?.[Math.min(index,(fields?.length||0)-1)]||entry.current)?.focus();},[items]);
 useEffect(()=>{const node=root.current;if(!node||typeof ResizeObserver==='undefined')return;let width=0;const observer=new ResizeObserver(()=>{if(node.clientWidth===width)return;width=node.clientWidth;node.querySelectorAll<HTMLTextAreaElement>('textarea[data-list-text]').forEach(fit);});observer.observe(node);return()=>observer.disconnect();},[]);
 function add(){const text=pending.trim();if(!text||items.length>=max)return;setPending('');onChange([...items,newItem(text)]);setAnnouncement(`${noun} ${items.length+1} added.`);}
 function remove(index:number){focus.current=index;onChange(items.filter((_,i)=>i!==index));setAnnouncement(`${noun} ${index+1} removed.`);}
 function reorder(event:KeyboardEvent,index:number){if(!event.altKey||!['ArrowUp','ArrowDown'].includes(event.key))return;event.preventDefault();const target=index+(event.key==='ArrowUp'?-1:1);if(target<0||target>=items.length)return;const next=[...items];[next[index],next[target]]=[next[target],next[index]];focus.current=target;onChange(next);setAnnouncement(`${noun} moved to position ${target+1}.`);}
 const patch=(index:number,value:Partial<EditorListItem>)=>onChange(items.map((item,i)=>i===index?{...item,...value}:item));
 return <section ref={root} id={id} className="rounded-[22px] bg-canvas/70 ring-1 ring-line p-4 sm:p-5 min-w-0" aria-labelledby={uid+'-title'}>
  <div className="flex items-baseline justify-between gap-3"><h2 id={uid+'-title'} className="font-sans font-semibold text-base text-ink-900">{title}</h2><span className="text-[12.5px] text-ink-500 text-right">{hint}</span></div>
  {children}
  {items.length>0&&<ol role="list" className="mt-3 space-y-2">{items.map((item,index)=>{const showUrl=withUrl&&(!!item.url||links.includes(item.key));return <li key={item.key} className="flex items-start gap-3 rounded-xl bg-white p-3 ring-1 ring-line">
   <span className="size-6 rounded-full bg-mint-100 text-brand-800 text-[12px] font-bold grid place-items-center shrink-0" aria-hidden>{index+1}</span>
   <div className="flex-1 min-w-0 grid gap-1.5">
    <textarea data-list-text id={itemId?.(index)} rows={1} aria-label={`${noun} ${index+1}`} aria-describedby={uid+'-order'} className="block w-full resize-none overflow-hidden rounded-md border-0 bg-transparent p-0 text-[14.5px] leading-6 text-ink-900 focus:outline-2 focus:outline-offset-4 focus:outline-brand-400" value={item.text} maxLength={textMax} onChange={e=>{fit(e.target);patch(index,{text:e.target.value});}} onKeyDown={e=>reorder(e,index)}/>
    {showUrl&&<input type="url" inputMode="url" className="h-10 w-full min-w-0 rounded-lg bg-white px-3 text-[13px] ring-1 ring-line-strong focus:ring-2 focus:ring-brand-400" aria-label={`Link for ${noun.toLowerCase()} ${index+1} (optional)`} placeholder="https://" value={item.url||''} onChange={e=>patch(index,{url:e.target.value})}/>}
    {textMax<=500&&item.text.length>textMax-40&&<small className="text-[12px] text-ink-500">{item.text.length} / {textMax}</small>}
   </div>
   <span className="flex shrink-0 -my-1 -mr-1">
    {withUrl&&!showUrl&&<button type="button" className={iconButton} aria-label={`Add a link to ${noun.toLowerCase()} ${index+1}`} title="Add link" onClick={()=>setLinks(value=>[...value,item.key])}><Link2 className="size-4" aria-hidden/></button>}
    <button type="button" className={iconButton} aria-label={`Remove ${noun.toLowerCase()} ${index+1}`} onClick={()=>remove(index)}><X className="size-4" aria-hidden/></button>
   </span>
  </li>;})}</ol>}
  {items.length<max&&<div className="mt-3 flex gap-2">
   <input ref={entry} data-list-add className={inputCls+' flex-1'} value={pending} maxLength={textMax} placeholder={placeholder} aria-label={placeholder} onChange={e=>setPending(e.target.value)} onBlur={add} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();add();}}}/>
   <button type="button" className="h-12 px-4 shrink-0 rounded-xl bg-white ring-1 ring-line-strong font-semibold text-[14px] inline-flex items-center gap-1.5 hover:ring-brand-300" onClick={()=>{if(pending.trim())add();else entry.current?.focus();}}><Plus className="size-4" aria-hidden/>Add</button>
  </div>}
  <p id={uid+'-order'} className="sr-only">Press Alt and the up or down arrow to change the order.</p>
  <p className="sr-only" role="status">{announcement}</p>
 </section>;
}
function fit(field:HTMLTextAreaElement){if(!field.clientWidth)return;field.style.height='auto';field.style.height=field.scrollHeight+'px';}
