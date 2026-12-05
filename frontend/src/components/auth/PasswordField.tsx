"use client";
import { useId, useState, type ReactNode } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import clsx from "clsx";
export function PasswordField({name="password",label="Password",autoComplete="current-password",onChange,error,hint,source=false,children}:{name?:string;label?:string;autoComplete?:string;onChange?:(v:string)=>void;error?:string;hint?:string;source?:boolean;children?:ReactNode}){
 const [show,setShow]=useState(false),id=useId(),hintId=id+'-hint',errorId=id+'-error';
 const description=[hint?hintId:null,error?errorId:null].filter(Boolean).join(' ')||undefined;
 return <div className={source?"auth-password-field source-password-field":"auth-password-field"}>
  <label htmlFor={id}>{label}{(autoComplete==='new-password'||label==='Current password')&&<span aria-hidden className="text-danger-700 ml-0.5">*</span>}</label>
  <span className="auth-password"><input id={id} name={name} type={show?"text":"password"} autoComplete={autoComplete} required maxLength={128} minLength={autoComplete==="new-password"?10:undefined} aria-invalid={!!error||undefined} aria-describedby={description} onChange={e=>onChange?.(e.target.value)}/><button type="button" aria-controls={id} onClick={()=>setShow(v=>!v)} aria-label={(show?"Hide ":"Show ")+label.toLowerCase()} aria-pressed={show}>{show?<EyeOff aria-hidden size={source?20:18} strokeWidth={source?2:1.5}/>:<Eye aria-hidden size={source?20:18} strokeWidth={source?2:1.5}/>}</button></span>
  {children}{hint&&<small id={hintId}>{hint}</small>}{error&&<small id={errorId} className="field-error">{error}</small>}
 </div>;
}

export const passwordStrength=(value:string)=>value?Math.max(1,[value.length>=10,/[a-z]/i.test(value)&&/[0-9]/.test(value),/[A-Z]/.test(value)&&/[a-z]/.test(value),/[^a-z0-9]/i.test(value)||value.length>=14].filter(Boolean).length):0;
const strengthLabels=["","Weak","Fair","Strong","Very strong"];
/** Password plus confirmation with the supplied live strength meter and match check. */
export function NewPasswordFields({label="Password",confirmLabel="Confirm password",error,confirmError}:{label?:string;confirmLabel?:string;error?:string;confirmError?:string}){
 const [password,setPassword]=useState(""),[confirmation,setConfirmation]=useState(""),strength=passwordStrength(password),mismatch=!!confirmation&&confirmation!==password;
 return <>
  <PasswordField label={label} autoComplete="new-password" onChange={setPassword} error={error} source>
   <div className="grid grid-cols-4 gap-1.5" aria-hidden>{[1,2,3,4].map(level=><span key={level} className={clsx("h-1.5 rounded-full transition",strength<level?"bg-line":strength<=1?"bg-danger-700":strength===2?"bg-attn-700":"bg-brand-600")}/>)}</div>
   <small aria-live="polite">{strength>0&&<><strong className={clsx("font-semibold",strength<=1?"text-danger-700":strength===2?"text-attn-700":"text-brand-700")}>{strengthLabels[strength]}.</strong>{" "}</>}At least 10 characters with a letter and a number.</small>
  </PasswordField>
  <PasswordField name="confirmPassword" label={confirmLabel} autoComplete="new-password" onChange={setConfirmation} error={confirmError||(mismatch?"Passwords don't match.":undefined)} source>
   {!!confirmation&&!mismatch&&<small className="source-password-match flex items-center gap-1.5 font-semibold text-brand-700"><Check className="size-4" aria-hidden/>Passwords match</small>}
  </PasswordField>
 </>;
}
