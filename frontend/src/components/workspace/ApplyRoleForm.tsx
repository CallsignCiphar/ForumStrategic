"use client";
import {LegalAcknowledgement,formLegalVersions} from "@/components/LegalAcknowledgement";
import { useEffect,useRef,useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {btn} from "@/components/ui";
import { accountApi,AccountError } from "@/lib/auth-client";
export function ApplyRoleForm({track}:{track:"article"|"research"|"photographer"}){
  const router=useRouter(),feedback=useRef<HTMLParagraphElement>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[profileRequired,setProfileRequired]=useState(false);
  useEffect(()=>{if(error)feedback.current?.focus();},[error]);
  return <form method="post" className="auth-form" onSubmit={async e=>{
    e.preventDefault();setBusy(true);setError("");setProfileRequired(false);
    try{await accountApi("/me/applications/"+track,"POST",{acceptTerms:new FormData(e.currentTarget).has("acceptTerms"),legalVersions:formLegalVersions(new FormData(e.currentTarget))});router.push("/portal/apply-role?track="+track);router.refresh();}
    catch(err){setError((err as Error).message);setProfileRequired(err instanceof AccountError&&!!err.field?.startsWith("profile"));setBusy(false);}
  }}>
    {error&&<p ref={feedback} tabIndex={-1} className="auth-error" role="alert">{error}{profileRequired&&<> <Link href="/portal/profile">Update your profile</Link>.</>}</p>}
    <LegalAcknowledgement name="acceptTerms" disabled={busy}/>
    <div className="flex flex-col-reverse sm:flex-row justify-end gap-2"><Link className={btn("ghost","lg","rounded-full")} href="/portal/account">Cancel</Link><button className={btn("primary","lg","rounded-full")} disabled={busy}>{busy?"Opening application…":"Continue to application"}</button></div>
  </form>;
}
