import {securityPolicy} from "./platform-config";
import { createHash } from "node:crypto";
import { bad, HttpError } from "./http";
/** Production cannot silently bypass abuse checks when configuration is missing. */
export async function validateChallenge(token:string|undefined,action:string){
  if(process.env.NODE_ENV!=="production"&&!process.env.TURNSTILE_SECRET_KEY)return;
  if(!process.env.TURNSTILE_SECRET_KEY)throw new HttpError(503,"verification_unavailable","Verification is temporarily unavailable. Please try again later.");
  if(!token)throw bad("Complete the verification check.","challengeToken");
  let result:{success:boolean;hostname?:string;action?:string};
  try{
    const r=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({secret:process.env.TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(8000)});
    if(!r.ok)throw new Error("unavailable");result=await r.json();
  }catch{throw new HttpError(503,"verification_unavailable","Verification is temporarily unavailable. Please try again later.");}
  const hosts=(process.env.APP_ORIGINS||"").split(",").filter(Boolean).map(o=>new URL(o.trim()).hostname);
  if(!result.success||result.action!==action||!result.hostname||!hosts.includes(result.hostname))throw bad("Verification expired. Complete the check again.","challengeToken");
}
/** HIBP receives only five SHA-1 prefix characters, never the password or full hash. */
export async function checkBreachedPassword(password:string){
  const minimum=(await securityPolicy()).passwordMinLength;if(password.length<minimum)throw bad(`Use at least ${minimum} characters.`,"password");
  if(process.env.NODE_ENV!=="production"&&process.env.CHECK_BREACHED_PASSWORDS!=="true")return;
  const hash=createHash("sha1").update(password).digest("hex").toUpperCase();
  let lines:string;
  try{
    const r=await fetch("https://api.pwnedpasswords.com/range/"+hash.slice(0,5),{headers:{"Add-Padding":"true","User-Agent":"PSF-password-security"},signal:AbortSignal.timeout(8000)});
    if(!r.ok)throw new Error("unavailable");lines=await r.text();
  }catch{throw new HttpError(503,"password_check_unavailable","Password security checks are temporarily unavailable. Please try again later.");}
  if(lines.split(/\r?\n/).some(l=>{const [suffix,count]=l.split(":");return suffix===hash.slice(5)&&Number(count)>0;}))throw bad("This password has appeared in a data breach. Choose a different password.","password");
}
