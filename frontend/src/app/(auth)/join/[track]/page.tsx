import {CONTRIBUTOR_TRACKS,CONTRIBUTOR_PERMISSIONS,contributorTracks} from '../../../../../../shared/contributor-tracks';
import {requireResearchModule} from '@/lib/research-module';
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {AuthFrame} from "@/components/auth/AuthFrame";
import {SignupForm} from "@/components/auth/SignupForm";
import {getAccount} from "@/lib/account-server";
import {api} from "@/lib/api";
export const metadata={title:"Apply to contribute",robots:{index:false,follow:false}};
export default async function Signup({params}:{params:Promise<{track:string}>}){
 const {track}=await params;if(!CONTRIBUTOR_TRACKS.includes(track as typeof CONTRIBUTOR_TRACKS[number]))notFound();
 const target=track as typeof CONTRIBUTOR_TRACKS[number];if(target==='research')await requireResearchModule();
 const {user,applications=[]}=await getAccount();
 if(user){
  if(user.mfaPending)redirect("/sign-in?next="+encodeURIComponent("/join/"+track));
  if(user.mfaRecoveryPending||user.mfaRequired&&!user.mfaEnabled)redirect("/portal/account?setup=2fa");
  const current=applications.find(a=>a.track===track);
  if(current?.status==="approved"&&user.permissions.includes(CONTRIBUTOR_PERMISSIONS[target]))redirect("/portal");
  if(current?.status==="pending")redirect("/join/submitted?track="+track);
  if(current?.status==="info_requested")redirect("/portal/application?track="+track);
  if(!current){
   if(user.permissions.includes(CONTRIBUTOR_PERMISSIONS[target]))redirect("/portal");
   if(contributorTracks(user.permissions).some(value=>value!==target))redirect("/portal/apply-role?track="+target);
   const pending=applications.find(a=>a.status!=="approved");
   if(pending)redirect("/portal/application?track="+pending.track);
   return <AuthFrame><h1>You’re already signed in</h1><p>Continue with your existing PSF account. For contributor access, contact the editorial team.</p><div className="btn-row application-actions auth-confirmation-actions"><Link className="btn btn-outline" href="/portal/account">Your account</Link><Link className="btn btn-primary" href="/contact?reason=Editorial#message">Contact PSF</Link></div></AuthFrame>;
  }
 }
 const [topics,institutions]=await Promise.all([api.topics(),api.browse({pageSize:1}).then(feed=>feed.facets.institutions.filter(value=>value.length<=120).slice(0,200)).catch(()=>[])]);
 return <AuthFrame kind={target==='photographer'?'photographer':target==='research'?'research':'join'} panel={false}><SignupForm key={target} track={target} topics={topics} institutions={institutions}/></AuthFrame>;
}
