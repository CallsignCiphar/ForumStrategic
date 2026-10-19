"use client";
import { useState } from "react";
import Link from "next/link";
import { accountApi } from "@/lib/auth-client";
import { Challenge } from "./Challenge";
import { PasswordField } from "./PasswordField";
export function PasswordRecoveryForm({token}:{token?:string}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState(false),[attempt,setAttempt]=useState(0);
 const reset=token!==undefined;
 return <><h1>{reset?"Reset your password":"Forgot your password?"}</h1>{done?<><p className="auth-success" role="status">{reset?"Your password has been changed and other sessions have been signed out.":"If an account exists for that email, we’ve sent a reset link. Check your inbox and spam folder."}</p><p className="auth-link-note"><Link href="/sign-in">Back to sign in</Link></p></>:<><p>{reset?"Choose a password you haven’t used elsewhere.":"Enter your account email to request a reset link."}</p><form method="post" className="auth-form" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);if(reset&&f.get("password")!==f.get("confirmPassword")){setError("The passwords don’t match.");return;}setBusy(true);setError("");try{await accountApi(reset?"/auth/reset":"/auth/forgot","POST",reset?{token,password:f.get("password")}:{email:f.get("email"),challengeToken:f.get("cf-turnstile-response")||undefined});setDone(true);}catch(e){setError((e as Error).message);setAttempt(a=>a+1);}finally{setBusy(false);}}}>{error&&<p className="auth-error" role="alert">{error}</p>}{reset?<><PasswordField autoComplete="new-password"/><PasswordField name="confirmPassword" label="Confirm password" autoComplete="new-password"/></>:<label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>}{!reset&&<Challenge attempt={attempt} action="forgot-password"/>}<button className="btn btn-primary" disabled={busy}>{busy?"Please wait…":reset?"Reset password":"Send reset link"}</button></form><p className="auth-link-note"><Link href="/sign-in">Back to sign in</Link>{reset&&<> · <Link href="/forgot-password">Request a new link</Link></>}</p></>}</>;
}
