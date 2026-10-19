"use client";
import { useId, useState } from "react";
import { Eye,EyeOff } from "lucide-react";
export function PasswordField({name="password",label="Password",autoComplete="current-password",onChange,error}:{name?:string;label?:string;autoComplete?:string;onChange?:(v:string)=>void;error?:string}){
 const [show,setShow]=useState(false),id=useId();return <label>{label}<span className="auth-password"><input name={name} type={show?"text":"password"} autoComplete={autoComplete} required maxLength={128} minLength={autoComplete==="new-password"?10:undefined} aria-invalid={!!error||undefined} aria-describedby={error?id:undefined} onChange={e=>onChange?.(e.target.value)}/><button type="button" onClick={()=>setShow(v=>!v)} aria-label={(show?"Hide ":"Show ")+label.toLowerCase()} aria-pressed={show}>{show?<EyeOff size={18} strokeWidth={1.5}/>:<Eye size={18} strokeWidth={1.5}/>}</button></span>{error&&<small id={id} className="field-error">{error}</small>}</label>;
}
