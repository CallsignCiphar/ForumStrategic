import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { hasContributorWorkspace } from "./roles";
import type { AccountApplication, AccountUser } from "./auth-client";
export async function redirectToSignIn():Promise<never>{
  const path=(await headers()).get("x-psf-return-path");
  const next=path&&/^\/(admin|portal)([/?]|$)/.test(path)&&!/[\\\r\n]/.test(path)?path:"/portal";
  redirect("/sign-in?next="+encodeURIComponent(next));
}
export class WorkspaceQueryError extends Error{}
export async function privateApi<T>(path:string):Promise<T>{
  const jar=await cookies(),incoming=await headers();
  const cookie=jar.getAll().filter(c=>["psf_session","__Secure-psf_session","__Host-psf_session"].includes(c.name)).map(c=>c.name+"="+c.value).join("; ");
  const forwarded:Record<string,string>={cookie};for(const key of ["x-forwarded-for","x-real-ip",...(process.env.CLIENT_IP_HEADER?[process.env.CLIENT_IP_HEADER]:[])]){const value=incoming.get(key);if(value)forwarded[key]=value;}
  const r=await fetch((process.env.API_URL||"http://localhost:4000").replace(/\/$/,"")+"/v1"+path,{headers:forwarded,cache:"no-store",signal:AbortSignal.timeout(12000)});
  if(r.status===401)return redirectToSignIn();
  if(r.status===403){const error=await r.json().catch(()=>null);if(error?.error?.code==="mfa_setup_required")redirect("/portal/account?setup=2fa");notFound();}
  if(r.status===404)notFound();
  if(r.status===400){const error=await r.json().catch(()=>null);throw new WorkspaceQueryError(error?.error?.message||'Check your filters and try again.');}
  if(!r.ok)throw new Error("Your workspace could not be loaded. Please try again.");
  return r.json();
}
export const getAccount=cache(()=>privateApi<{user:AccountUser|null;applications:AccountApplication[]}>("/auth/me"));
export function hasAdminAccess(user:AccountUser){return user.permissions.some(p=>/^(dashboard|analytics|users|applications|roles|newsroom|featured|taxonomy|globe|ads|inbox|cards|cms|navigation|media|logs|settings)\./.test(p)||/^(articles|reports|research)\.(view_all|edit_any|decide|publish|delete|screen|assign|final_decide|see_identities)$/.test(p));}
export async function requireWorkspaceUser(permission?:string){
  const {user,applications}=await getAccount();
  if(!user||user.mfaPending)return redirectToSignIn();
  if(user.mfaRecoveryPending||user.mfaRequired&&!user.mfaEnabled)redirect("/portal/account?setup=2fa");
  const active=hasContributorWorkspace(user)||hasAdminAccess(user);
  if(!active){const a=applications.find(a=>a.status!=="approved");if(a)redirect("/portal/application?track="+a.track);redirect("/portal/account");}
  if(permission&&!user.permissions.includes(permission))redirect("/portal");
  return user;
}
