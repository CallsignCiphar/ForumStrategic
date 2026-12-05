'use client';
import {ImagePlus} from 'lucide-react';
/** Image upload area in the supplied design: a drop target before selection, a preview row after. */
export function ImageSlot({id,label,required=false,optional=false,src,alt,empty,hint,onChoose}:{id:string;label:string;required?:boolean;optional?:boolean;src:string|null;alt:string;empty:string;hint:string;onChoose:(file?:File)=>void}){
 return <div className="grid gap-2 min-w-0">
  <p className="text-[14px] font-semibold text-ink-900" id={id+'-label'}>{label}{required?<span aria-hidden className="text-danger-700"> *</span>:optional&&<small className="font-normal text-ink-500"> (optional)</small>}</p>
  {src?<div className="flex items-center gap-3 rounded-xl bg-canvas p-3" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const file=e.dataTransfer.files[0];if(file)onChoose(file);}}><img src={src} alt={alt} className="h-14 w-20 shrink-0 rounded-lg object-cover bg-white"/><span className="min-w-0 flex-1 text-[13px] font-semibold text-ink-700">Image added</span><button type="button" className="h-9 pointer-coarse:h-11 px-3 shrink-0 rounded-full bg-white ring-1 ring-line text-[13px] font-semibold" id={id} aria-label={'Replace '+label.toLowerCase()} onClick={e=>{e.currentTarget.focus();onChoose();}}>Replace</button></div>
  :<button type="button" id={id} className="w-full h-24 rounded-2xl border-2 border-dashed border-line-strong bg-canvas px-3 text-sm font-semibold text-ink-600 inline-flex items-center justify-center gap-2 hover:border-brand-300" aria-describedby={id+'-label '+id+'-hint'} onClick={e=>{e.currentTarget.focus();onChoose();}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const file=e.dataTransfer.files[0];if(file)onChoose(file);}}><ImagePlus className="size-5" aria-hidden/>{empty}</button>}
  <p className="text-[12.5px] leading-relaxed text-ink-500" id={id+'-hint'}>{hint}</p>
 </div>;
}
