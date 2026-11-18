import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {ArrowRight,CircleCheck,Clock,Home,Mail,SearchCheck} from "lucide-react";
import {AuthFrame} from "@/components/auth/AuthFrame";
import {PhotographerConfirmation} from "@/components/auth/PhotographerConfirmation";
import {Stepper} from "@/components/auth/SignupStepper";
import type {ApplicationRecord} from "@/lib/applications";
import {getAccount,privateApi} from "@/lib/account-server";
import {btn} from "@/components/ui";
import {workspaceDate} from "@/lib/workspace";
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
 const photographer = selected.track === 'photographer';
 const steps = [
  {icon: Mail, title: "Application submitted", description: <>{item.submittedAt && <span className="block">{workspaceDate(item.submittedAt)}</span>}Reference <span className="font-mono wrap-anywhere">{item.id}</span></>},
  {icon: SearchCheck, title: "Under review", description: "Your application is with our team"},
  {icon: Clock, title: "Decision", description: "We will email you"},
 ];
 return <AuthFrame kind={photographer ? "photographer" : selected.track === 'research' ? "research" : "join"} panel={false} wide={false}>
  <Stepper current={3} labels={photographer ? ["Account", "Verify email", "Social links", "Submitted"] : undefined} />
  <section className="auth-panel source-auth-card source-application-receipt text-center">
    <span className="mx-auto size-20 rounded-full bg-mint-100 text-brand-700 grid place-items-center ring-8 ring-mint-100/50"><CircleCheck className="size-10" aria-hidden /></span>
    <h1 className="mt-6 font-serif text-[30px] sm:text-[32px] font-semibold leading-tight">Application submitted</h1>
    <p className="mt-3 text-[16px] text-ink-600 leading-relaxed wrap-anywhere">Thank you, {currentUser.name.trim().split(/\s+/)[0]}. Our team will review your application and email you at {currentUser.email} once a decision is made.</p>
    <ol className="mt-8 text-left space-y-3" aria-label="Application progress">
      {steps.map(({ icon: Icon, title, description }, index) => <li key={title} className="flex items-center gap-3 rounded-2xl bg-canvas p-3.5" aria-current={index === 1 ? "step" : undefined}>
        <span className={`size-10 shrink-0 rounded-xl grid place-items-center ${index === 0 ? "bg-brand-800 text-white" : "bg-white text-ink-500"}`}><Icon className="size-5" aria-hidden /></span>
        <span className="min-w-0"><span className="block font-semibold text-[15px]">{title}</span><span className="block text-sm text-ink-500">{description}</span></span>
      </li>)}
    </ol>
    <div className="mt-8 flex flex-col gap-3">
      <Link href={'/portal/application?track='+selected.track} className={btn("primary", "lg", "rounded-full w-full")}>View application status<ArrowRight className="size-4 shrink-0" aria-hidden /></Link>
      <Link href="/" className={btn("secondary", "lg", "rounded-full w-full")}><Home className="size-4 shrink-0" aria-hidden />Back to home</Link>
    </div>
    {photographer && <PhotographerConfirmation email={currentUser.email} reference={item.id} />}
  </section>
 </AuthFrame>;
}
