import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {Check} from "lucide-react";
import {AuthFrame} from "@/components/auth/AuthFrame";
import {PhotographerConfirmation} from "@/components/auth/PhotographerConfirmation";
import {ApplicationStatusTimeline} from "@/components/auth/ApplicationStatusTimeline";
import type {ApplicationRecord} from "@/lib/applications";
import {getAccount,privateApi} from "@/lib/account-server";
export const metadata={title:"Application submitted",robots:{index:false,follow:false}};
/** The confirmation is the signed-in user's current pending application, never query-supplied identity. */
export default async function Submitted({searchParams}:{searchParams:Promise<{track?:string}>}){
 const q=await searchParams;if(q.track&&q.track!=="article"&&q.track!=="research"&&q.track!=="photographer")notFound();
 const {user,applications=[]}=await getAccount(),next="/join/submitted"+(q.track?"?track="+q.track:"");
 if(!user||user.mfaPending)redirect("/sign-in?next="+encodeURIComponent(next));
 if(user.mfaRecoveryPending||user.mfaRequired&&!user.mfaEnabled)redirect("/portal/account?setup=2fa");
 const selected=q.track?applications.find(a=>a.track===q.track):applications.find(a=>a.status==="pending");
 if(!selected)redirect(q.track?"/join/"+q.track:"/join");
 if(selected.status!=="pending")redirect("/portal/application?track="+selected.track);
 const {item,user:currentUser}=await privateApi<{item:ApplicationRecord;user:{name:string;email:string}}>("/me/applications/"+selected.track);
 if(item.status!=="pending")redirect("/portal/application?track="+selected.track);
 return <AuthFrame kind="status"><h1>Application submitted!</h1><Check className="auth-confirmation-check" size={40} strokeWidth={2} aria-hidden/><p className="auth-confirmation-message">Thank you, {currentUser.name.trim().split(/\s+/)[0]}. Our team will review your application and email you at {currentUser.email} once a decision is made.</p><p className="mt-5 rounded-2xl bg-canvas p-4 text-sm">Reference <span className="font-mono break-all">{item.id}</span></p><ApplicationStatusTimeline item={item}/><div className="btn-row application-actions auth-confirmation-actions"><Link className="btn btn-outline" href="/">Back to home</Link><Link className="btn btn-primary" href={"/portal/application?track="+selected.track}>View application status</Link></div>{selected.track==='photographer'&&<PhotographerConfirmation email={currentUser.email} reference={item.id}/>}</AuthFrame>;
}
