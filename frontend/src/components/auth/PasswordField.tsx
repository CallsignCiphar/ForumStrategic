"use client";
import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
export function PasswordField({name="password",label="Password",autoComplete="current-password",onChange,error,hint}:{name?:string;label?:string;autoComplete?:string;onChange?:(v:string)=>void;error?:string;hint?:string}){
 const [show,setShow]=useState(false),id=useId(),hintId=id+'-hint',errorId=id+'-error';
 const description=[hint?hintId:null,error?errorId:null].filter(Boolean).join(' ')||undefined;
 return <div className="auth-password-field">
  <label htmlFor={id}>{label}{autoComplete==='new-password'&&<span aria-hidden className="text-danger-700"> *</span>}</label>
  <span className="auth-password"><input id={id} name={name} type={show?"text":"password"} autoComplete={autoComplete} required maxLength={128} minLength={autoComplete==="new-password"?10:undefined} aria-invalid={!!error||undefined} aria-describedby={description} onChange={e=>onChange?.(e.target.value)}/><button type="button" aria-controls={id} onClick={()=>setShow(v=>!v)} aria-label={(show?"Hide ":"Show ")+label.toLowerCase()} aria-pressed={show}>{show?<EyeOff aria-hidden size={18} strokeWidth={1.5}/>:<Eye aria-hidden size={18} strokeWidth={1.5}/>}</button></span>
  {hint&&<small id={hintId}>{hint}</small>}{error&&<small id={errorId} className="field-error">{error}</small>}
 </div>;
}
