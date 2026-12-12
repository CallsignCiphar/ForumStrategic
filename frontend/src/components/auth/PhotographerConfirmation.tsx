'use client';
import Link from 'next/link';
import {useEffect,useId,useRef,useState} from 'react';
import {CircleCheck,Home,Mail,SearchCheck} from 'lucide-react';
import {trapModalTab} from '@/lib/modal-focus';

/** Confirmation uses the signed-in applicant's server-verified pending record. Escape leaves the receipt page underneath. */
export function PhotographerConfirmation({email,reference}:{email:string;reference:string}){
 const [open,setOpen]=useState(true),dialog=useRef<HTMLDialogElement>(null),heading=useId(),description=useId();
 useEffect(()=>{const element=dialog.current;if(!open||!element)return;const overflow=document.body.style.overflow;element.showModal();element.querySelector<HTMLAnchorElement>('a')?.focus();document.body.style.overflow='hidden';return()=>{element.close();document.body.style.overflow=overflow;};},[open]);
 if(!open)return null;
 return <dialog ref={dialog} className="join-chooser-dialog photographer-confirmation-dialog" aria-labelledby={heading} aria-describedby={description} onKeyDown={event=>trapModalTab(event.currentTarget,event.nativeEvent)} onCancel={event=>{event.preventDefault();setOpen(false);}}><div className="photographer-confirmation-inner"><div className="photographer-confirmation-body"><span className="photographer-confirmation-icon"><CircleCheck size={40} aria-hidden/></span><h2 id={heading}>Application submitted</h2><p id={description}>Thank you for submitting your application. Our team will review it, and an email will be sent to <strong>{email}</strong> once the decision is made.</p><ol className="photographer-confirmation-steps" role="list">{[{icon:Mail,title:'Request received',text:'Reference '+reference},{icon:SearchCheck,title:'Under review',text:'Our team is reviewing your social links'},{icon:CircleCheck,title:'Approval',text:'Then sign in and upload from My Contributions'}].map((step,index)=><li key={step.title}><span data-current={index===0||undefined}><step.icon size={20} aria-hidden/></span><div><strong>{step.title}</strong><p>{step.text}</p></div></li>)}</ol></div><div className="photographer-confirmation-actions"><Link className="btn btn-primary" href="/portal/application?track=photographer">View application status</Link><Link className="btn btn-outline" href="/"><Home size={16} aria-hidden/>Back to home</Link></div></div></dialog>;
}
