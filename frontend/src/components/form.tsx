"use client";
import {Children,cloneElement,isValidElement,type ReactElement,type ReactNode} from 'react';
import clsx from 'clsx';
import {CircleAlert} from 'lucide-react';
export const inputCls='h-12 w-full min-w-0 rounded-xl bg-white px-4 text-[15px] text-ink-900 ring-1 ring-line-strong placeholder:text-ink-400 focus:ring-2 focus:ring-brand-400 disabled:bg-canvas disabled:text-ink-500';
/** Supplied form presentation with explicit, associated hint/error descriptions. */
export function Field({label,required,hint,error,children,htmlFor,className,counter}:{label:ReactNode;required?:boolean;hint?:ReactNode;error?:string;children:ReactNode;htmlFor:string;className?:string;counter?:string}){
 const description=[hint?htmlFor+'-hint':'',error?htmlFor+'-error':''].filter(Boolean).join(' ');
 const controls=Children.map(children,child=>{if(!isValidElement(child))return child;const element=child as ReactElement<Record<string,unknown>>;return cloneElement(element,{'aria-invalid':error?true:element.props['aria-invalid'],'aria-describedby':[element.props['aria-describedby'],description].filter(Boolean).join(' ')||undefined});});
 return <div className={clsx('flex min-w-0 flex-col gap-2',className)}><div className="flex items-baseline justify-between gap-3"><label htmlFor={htmlFor} className="text-sm font-semibold text-ink-800">{label}{required&&<span className="ml-0.5 text-danger-700" aria-hidden>*</span>}</label>{counter&&<span className="text-xs tabular-nums text-ink-500">{counter}</span>}</div>{controls}{hint&&<p id={htmlFor+'-hint'} className="text-[13px] leading-relaxed text-ink-500">{hint}</p>}{error&&<p id={htmlFor+'-error'} className="flex items-start gap-1.5 text-[13px] text-danger-700"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden/>{error}</p>}</div>;
}
export function TextInput({className,...props}:React.InputHTMLAttributes<HTMLInputElement>){return <input {...props} className={clsx(inputCls,className)}/>;}
export function TextArea({className,...props}:React.TextareaHTMLAttributes<HTMLTextAreaElement>){return <textarea {...props} className={clsx(inputCls,'h-auto min-h-28 resize-y py-3 leading-relaxed',className)}/>;}
