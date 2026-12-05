"use client";
import {hasWorkspacePermissions} from '../../../../shared/workspace-access';
import {CONTRIBUTOR_TRACKS,CONTRIBUTOR_PERMISSIONS} from '../../../../shared/contributor-tracks';
import {workspaceDate} from '@/lib/workspace';
import {Mail,KeyRound,ShieldCheck,ArrowRight,Smartphone,Copy,Download} from "lucide-react";
import {EmailNotificationsCard} from "./EmailNotificationsCard";
import {useAdminProfile} from "./AdminProfileCard";
import {PageHead,Card} from "@/components/workspace/WorkspaceKit";
import {btn} from "@/components/ui";
import {PasswordChangeDialog} from "./PasswordChangeDialog";
import {AuthenticatorReplacementDialog} from "./AuthenticatorReplacementDialog";
import "@/styles/account.css";
import {SelfDeactivation} from "./SelfDeactivation";
import {TrustedDevices} from "./TrustedDevices";
import {AccountDataPanel} from './AccountDataPanel';
import {AccountSessions,type AccountSession as Session} from './AccountSessions';
import QRCode from "qrcode";
import Link from "next/link";
import { useEffect,useRef,useState } from "react";
import { accountApi,type AccountUser } from "@/lib/auth-client";
import { PasswordField } from "./PasswordField";
export function AccountPanel({workspace="portal",researchEnabled=false}:{workspace?:"portal"|"admin";researchEnabled?:boolean}){
 const [passwordOpen,setPasswordOpen]=useState(false),passwordTrigger=useRef<HTMLButtonElement|null>(null);
 const [replacementOpen,setReplacementOpen]=useState(false),replacementTrigger=useRef<HTMLButtonElement|null>(null);
 const [factorPanel,setFactorPanel]=useState<'codes'|'off'|null>(null);
 const [user,setUser]=useState<AccountUser|null>(null),[loading,setLoading]=useState(true),[sessions,setSessions]=useState<Session[]>([]);
 const [error,setError]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[setup,setSetup]=useState<{secret:string;qr:string}|null>(null),[codes,setCodes]=useState<string[]>([]),[saved,setSaved]=useState(false),[receipt,setReceipt]=useState("");
 const refresh=async()=>{const [me,devices]=await Promise.all([accountApi<{user:AccountUser|null}>("/auth/me?security=1"),accountApi<{sessions:Session[]}>("/auth/sessions")]);setUser(me.user);setSessions(devices.sessions);};
 const feedback=useRef<HTMLParagraphElement>(null);
 async function retry(){setLoading(true);setError("");try{await refresh();}catch(e){setError((e as Error).message);}finally{setLoading(false);}}
 useEffect(()=>{void retry();},[]);
 useEffect(()=>{if(error||message)feedback.current?.focus();},[error,message]);
 const perform=async(fn:()=>Promise<void>)=>{setBusy(true);setError("");setMessage("");try{await fn();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 const adminProfile=useAdminProfile(workspace==='admin'&&!!user&&!user.mfaResetRequired&&!user.mfaRecoveryPending,()=>{setError('');void refresh().catch(()=>{});});
 if(loading)return <p role="status">Loading your account…</p>;
 if(!user)return <><div className="workspace-heading"><h1>Account</h1></div>{error?<><p ref={feedback} tabIndex={-1} role="alert" className="auth-error">{error}</p><button type="button" className="btn btn-primary" onClick={()=>void retry()}>Try again</button></>:<><p>Sign in to manage your account.</p><p className="auth-link-note"><Link className="btn btn-primary" href="/sign-in?next=%2Fportal%2Faccount">Sign in</Link></p></>}</>;
 const setupRequired=!!user.mfaResetRequired||!!user.mfaRecoveryPending||user.mfaRequired&&!user.mfaEnabled;
 const FactorTitle=setupRequired?"h2":"h3";
 const factorBody=codes.length>0?<><div className="mb-4 rounded-2xl bg-mint-100 p-4 text-sm"><strong className="text-brand-900">Save your backup codes</strong><p className="mt-1 text-ink-700">Each code works once. Keep these somewhere private, separate from your password. They will not be shown again.</p></div><ul className="recovery-codes" role="list">{codes.map(c=><li key={c}><code>{c}</code></li>)}</ul><div className="btn-row"><button className={btn("secondary","md","rounded-full")} onClick={()=>perform(async()=>{await navigator.clipboard.writeText(codes.join("\n"));setMessage("Backup codes copied.");})}><Copy className="size-4" aria-hidden />Copy codes</button><button className={btn("secondary","md","rounded-full")} onClick={()=>{const url=URL.createObjectURL(new Blob(["PSF backup codes — keep private\n\n"+codes.join("\n")],{type:"text/plain"}));const a=document.createElement("a");a.href=url;a.download="psf-backup-codes.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}><Download className="size-4" aria-hidden />Download codes</button></div><div className="auth-form"><label className="auth-check"><input type="checkbox" checked={saved} onChange={e=>setSaved(e.target.checked)}/>I have saved these codes in a safe place.</label><button className="btn btn-primary" disabled={!saved||busy} onClick={()=>void perform(async()=>{await accountApi("/auth/mfa/recovery-codes/confirm","POST",{receipt,saved:true});setCodes([]);setReceipt("");await refresh();if(new URLSearchParams(window.location.search).get("setup")==="2fa"){await accountApi("/auth/logout","POST",{});window.location.replace("/sign-in?ready=1");return;}setMessage("Two-factor authentication is ready.");})}>Done</button></div></>
 :setup?<form method="post" className="auth-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void perform(async()=>{const result=await accountApi<{codes:string[];receipt:string}>("/auth/mfa/enable","POST",{code:f.get("code")});setSetup(null);setCodes(result.codes);setReceipt(result.receipt);setSaved(false);await refresh();});}}><div className="grid gap-5 rounded-[22px] bg-canvas p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:p-5">
  <img src={setup.qr} className="size-40 rounded-2xl bg-white p-3 ring-1 ring-line" width={160} height={160} alt="Authenticator setup QR code"/>
  <div className="min-w-0">
   <p className="font-semibold">Scan with your authenticator app</p>
   <p className="mt-2 text-sm text-ink-600">Or enter the setup key manually.</p>
   <code className="mfa-secret mt-2 inline-block max-w-full rounded-xl bg-white p-3 font-mono font-semibold wrap-anywhere ring-1 ring-line">{setup.secret}</code>
   <p className="mt-3 text-sm text-ink-600">Enabling two-factor authentication signs out your other sessions and sends you a security notice.</p>
  </div>
 </div><label>Six-digit authenticator code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label><button className="btn btn-primary" disabled={busy}>{busy?"Verifying…":"Enable two-factor authentication"}</button></form>
 :null;
 const twoFactorSection=<section className={"account-section"+(!setupRequired?" account-two-factor":"")}><header className="account-factor-heading"><span className="account-security-icon"><ShieldCheck size={20} aria-hidden/></span><FactorTitle>Two-factor authentication</FactorTitle></header><p>{user.mfaResetRequired?"An administrator reset your authenticator. Set up a new one before using your workspace. Your previous authenticator and backup codes no longer work.":user.mfaRequired?(user.mfaEnabled?"Required for your staff or reviewer role. Your password is required at every sign-in. Trusted-device settings control when a new code is needed.":"Required for your staff or reviewer role. Set it up before opening your workspace."):"Protect your account with a code from your authenticator app."}</p>
 {codes.length>0||setup?factorBody
 :user.mfaEnabled?<>{user.mfaRecoveryPending?<p className="auth-feedback" role="status">Backup code confirmation is unfinished. Generate a new set below, save it and confirm before continuing.</p>:<p className="account-factor-status"><ShieldCheck size={16} aria-hidden/>Enabled</p>}{typeof user.recoveryCodesRemaining==="number"&&!user.mfaRecoveryPending&&<p>{user.recoveryCodesRemaining} backup {user.recoveryCodesRemaining===1?"code":"codes"} remaining</p>}{!user.mfaRecoveryPending&&<div className="account-factor-actions"><button type="button" ref={replacementTrigger} className="btn btn-outline" disabled={busy} onClick={()=>setReplacementOpen(true)}>Replace authenticator</button></div>}<details className="account-details" open={user.mfaRecoveryPending||undefined}><summary>Replace backup codes</summary><form method="post" className="auth-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void perform(async()=>{const result=await accountApi<{codes:string[];receipt:string}>("/auth/mfa/recovery-codes","POST",{password:f.get("password"),code:f.get("code")});setCodes(result.codes);setReceipt(result.receipt);setSaved(false);});}}><p>Your previous backup codes will stop working. We will send a security notice to your account email.</p><PasswordField/><label>Current authenticator code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label><button className="btn btn-outline" disabled={busy}>Generate new codes</button></form></details>{!user.mfaRequired&&!user.mfaRecoveryPending&&<details className="account-details"><summary>Turn off two-factor authentication</summary><form method="post" className="auth-form" onSubmit={e=>{e.preventDefault();const form=e.currentTarget,f=new FormData(form);void perform(async()=>{await accountApi("/auth/mfa/disable","POST",{password:f.get("password"),code:f.get("code")});form.reset();await refresh();setMessage("Two-factor authentication is off. Other devices were signed out and your backup codes no longer work.");});}}><p>Your account will use only its password to sign in. Your backup codes will be invalidated and other devices signed out.</p><PasswordField label="Current password"/><label>Current authenticator code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label><button className="btn btn-outline" disabled={busy}>Turn off two-factor authentication</button></form></details>}</>
 :<button className="btn btn-primary" disabled={busy} onClick={()=>perform(async()=>{const result=await accountApi<{secret:string;uri:string}>("/auth/mfa/setup","POST",{});setSetup({secret:result.secret,qr:await QRCode.toDataURL(result.uri,{width:440,margin:2})});})}>{busy?"Preparing…":"Set up two-factor authentication"}</button>}
 </section>;
 const roles=[...new Map([...user.platformRoles.filter(role=>role.key!=='reader').map(role=>[role.key,role.name] as const),...user.roles.filter(key=>key!=='reader'&&!user.platformRoles.some(role=>role.key===key)).map(key=>[key,key.split('_').map(word=>word[0].toUpperCase()+word.slice(1)).join(' ')] as const)]).values()];
 const contributorTracks=CONTRIBUTOR_TRACKS.filter(track=>track!=='research'||researchEnabled);
 const canApply=workspace==='portal'&&CONTRIBUTOR_TRACKS.some(track=>user.permissions.includes(CONTRIBUTOR_PERMISSIONS[track]))&&contributorTracks.some(track=>!user.permissions.includes(CONTRIBUTOR_PERMISSIONS[track]));
 const hasWorkspace=hasWorkspacePermissions(user.permissions);
 const factorSub=user.mfaRecoveryPending?'Backup code confirmation is unfinished. Generate a new set, save it and confirm.':user.mfaEnabled?'Authenticator app'+(typeof user.recoveryCodesRemaining==='number'?` · ${user.recoveryCodesRemaining} backup ${user.recoveryCodesRemaining===1?'code':'codes'} left`:'')+(user.mfaRequired?'. Required for your role.':''):'Protect your account with a code from your authenticator app.';
 const small=btn('secondary','sm','rounded-full');
 const startSetup=()=>void perform(async()=>{const result=await accountApi<{secret:string;uri:string}>("/auth/mfa/setup","POST",{});setSetup({secret:result.secret,qr:await QRCode.toDataURL(result.uri,{width:440,margin:2})});});
 const roleNames=roles.length?roles:[];
 return <><PageHead title={workspace==='admin'?'My account':'Account'} desc={<span className="account-heading-email wrap-anywhere">{workspace==='admin'?user.email:'Signed in as '+user.email}</span>} actions={workspace==='admin'&&!setupRequired?adminProfile.actions:undefined} />
 {user.emailDeliveryIssue&&<p className="auth-feedback" role="status">Email delivery to this address is paused after a delivery failure or spam complaint. Contact PSF to review this address or request a correction. Your sign-in access is unchanged.</p>}
 {(error||message)&&<p ref={feedback} tabIndex={-1} className={error?"auth-error":"auth-success"} role={error?"alert":"status"}>{error||message}</p>}
 {setupRequired?<>{twoFactorSection}<AccountSessions sessions={sessions} onChanged={refresh}/><div className="btn-row account-page-actions"><button className="btn btn-outline" disabled={busy} onClick={()=>perform(async()=>{await accountApi("/auth/logout","POST",{});window.location.assign("/sign-in");})}>Sign out</button></div></>:<div className="account-layout">
  <div className="account-layout-main">
   {workspace==='admin'&&adminProfile.card}
   <Card title="Sign-in and security">
    <SecurityRow icon={Mail} title="Email" sub={<>{user.email} · {user.emailVerified?'verified':'not verified'}. To change it, <Link className="font-semibold text-brand-700 underline underline-offset-2" href="/contact?reason=Account#message">contact an administrator</Link>.</>}>
     {!user.emailVerified&&<button type="button" className={small} disabled={busy} onClick={()=>void perform(async()=>{await accountApi('/auth/verify-email','POST',{});setMessage('A confirmation link has been queued for your account email. Check your inbox.');})}>Resend verification link</button>}
     <span className="inline-flex items-center h-9 px-3 rounded-full bg-canvas text-[12.5px] font-semibold text-ink-500" title="Only an administrator can change your email">Managed by admin</span>
    </SecurityRow>
    <SecurityRow icon={KeyRound} title="Password" sub={user.passwordChangedAt?'Last changed '+workspaceDate(user.passwordChangedAt).split(',')[0]:'Use a password you have not used elsewhere.'}>
     <button type="button" ref={passwordTrigger} className={small} disabled={busy} onClick={()=>setPasswordOpen(true)}>Change password</button>
    </SecurityRow>
    <SecurityRow icon={ShieldCheck} title="Two-factor authentication" sub={factorSub}>
     <span className={"inline-flex items-center gap-1.5 h-7 self-center px-2.5 rounded-full text-[12.5px] font-semibold "+(user.mfaEnabled?'bg-mint-100 text-brand-800':'bg-canvas text-ink-600')}><span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden/>{user.mfaEnabled?'On':'Off'}</span>
     {user.mfaEnabled?<>
      <button type="button" className={small} disabled={busy} aria-expanded={factorPanel==='codes'} onClick={()=>setFactorPanel(factorPanel==='codes'?null:'codes')}>New backup codes</button>
      {!user.mfaRecoveryPending&&<button type="button" ref={replacementTrigger} className={btn('ghost','sm','rounded-full')} disabled={busy} onClick={()=>setReplacementOpen(true)}><Smartphone className="size-4" aria-hidden/>Reset app</button>}
      {!user.mfaRequired&&!user.mfaRecoveryPending&&<button type="button" className={btn('ghost','sm','rounded-full')} disabled={busy} aria-expanded={factorPanel==='off'} onClick={()=>setFactorPanel(factorPanel==='off'?null:'off')}>Turn off</button>}
     </>:!setup&&!codes.length&&<button type="button" className={small} disabled={busy} onClick={startSetup}>{busy?'Preparing…':'Set up'}</button>}
    </SecurityRow>
    {(setup||codes.length>0)&&<div className="mt-4 space-y-4">{factorBody}</div>}
    {!codes.length&&user.mfaEnabled&&(factorPanel==='codes'||user.mfaRecoveryPending)&&<form method="post" className="auth-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void perform(async()=>{const result=await accountApi<{codes:string[];receipt:string}>("/auth/mfa/recovery-codes","POST",{password:f.get("password"),code:f.get("code")});setCodes(result.codes);setReceipt(result.receipt);setSaved(false);setFactorPanel(null);});}}><p>Your previous backup codes will stop working. We will send a security notice to your account email.</p><PasswordField/><label>Current authenticator code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label><button className="btn btn-outline" disabled={busy}>Generate new codes</button></form>}
    {!codes.length&&user.mfaEnabled&&factorPanel==='off'&&!user.mfaRequired&&<form method="post" className="auth-form" onSubmit={e=>{e.preventDefault();const form=e.currentTarget,f=new FormData(form);void perform(async()=>{await accountApi("/auth/mfa/disable","POST",{password:f.get("password"),code:f.get("code")});form.reset();setFactorPanel(null);await refresh();setMessage("Two-factor authentication is off. Other devices were signed out and your backup codes no longer work.");});}}><p>Your account will use only its password to sign in. Your backup codes will be invalidated and other devices signed out.</p><PasswordField label="Current password"/><label>Current authenticator code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label><button className="btn btn-outline" disabled={busy}>Turn off two-factor authentication</button></form>}
   </Card>
   <AccountSessions sessions={sessions} onChanged={refresh}/>
   {workspace==='portal'&&hasWorkspace&&<EmailNotificationsCard admin={false} researchEnabled={researchEnabled}/>}
   <TrustedDevices/>
   <AccountDataPanel email={user.email}/>
  </div>
  <aside className="account-layout-aside" aria-label="Account options">
   {workspace==='admin'&&hasWorkspace&&<EmailNotificationsCard admin researchEnabled={researchEnabled}/>}
   <Card title={workspace==='admin'?'Role':'Your roles'}>{roleNames.length?<ul className="m-0 flex list-none flex-wrap gap-2 p-0" role="list">{roleNames.map(role=><li key={role} className={"min-h-8 px-3 py-1.5 rounded-full text-[13px] font-semibold "+(workspace==='admin'?'bg-brand-900 text-white':'bg-mint-100 text-brand-800')}>{role}</li>)}</ul>:<p className="m-0 text-[13.5px] text-ink-500">Your account has no contributor or staff role.</p>}
    {workspace==='admin'&&<p className="mt-2 text-[13.5px] text-ink-500">Roles are changed by another administrator.</p>}
    {canApply&&<div className="mt-5 rounded-2xl bg-canvas p-4"><p className="m-0 font-semibold">Want to contribute in another way?</p><Link href="/portal/apply-role" className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-brand-700">Apply for another role<ArrowRight className="size-4" aria-hidden/></Link></div>}
   </Card>
   <SelfDeactivation email={user.email} mfaEnabled={user.mfaEnabled} protectedOwner={user.roles.includes('super_admin')||user.platformRoles.some(role=>role.key==='super_admin')} onDeactivated={()=>window.location.replace("/sign-in?deactivated=1")}/>
  </aside>
 </div>}
 {replacementOpen&&<AuthenticatorReplacementDialog trigger={replacementTrigger.current} onClose={()=>setReplacementOpen(false)} onReload={()=>void retry()} onReplaced={result=>{setCodes(result.codes);setReceipt(result.receipt);setSaved(false);setMessage("Your authenticator was replaced. Save the new backup codes to finish.");void refresh().catch(()=>setError("Your authenticator was replaced, but account details could not be refreshed. Keep the new backup codes and reload your account."));}}/>}
 {passwordOpen&&<PasswordChangeDialog trigger={passwordTrigger.current} onClose={()=>setPasswordOpen(false)} onSaved={()=>{setMessage('Password changed. Other sessions have been signed out and device trust revoked.');void refresh().catch(()=>setError('Your password was changed, but the account details could not be refreshed. Reload this page.'));requestAnimationFrame(()=>feedback.current?.focus());}}/>}
 </>;
}
function SecurityRow({icon:Icon,title,sub,children}:{icon:typeof Mail;title:string;sub:React.ReactNode;children?:React.ReactNode}){
 return <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 py-4 first:pt-0 border-b border-line last:border-0 last:pb-0"><div className="flex items-start gap-3.5 flex-1 min-w-0"><span className="size-10 rounded-xl bg-mint-100 text-brand-800 grid place-items-center shrink-0"><Icon className="size-5" aria-hidden/></span><div className="min-w-0"><h3 className="m-0 font-semibold text-[15px]">{title}</h3><p className="m-0 text-[13.5px] text-ink-500 wrap-anywhere">{sub}</p></div></div>{children&&<div className="flex flex-wrap gap-2 sm:justify-end pl-[54px] sm:pl-0">{children}</div>}</div>;
}
