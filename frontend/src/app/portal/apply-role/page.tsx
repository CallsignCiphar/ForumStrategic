import Link from "next/link";
import {redirect} from "next/navigation";
import {api} from "@/lib/api";
import {SignupForm} from "@/components/auth/SignupForm";
import "@/styles/applications.css";
import { getAccount,privateApi,requireWorkspaceUser } from "@/lib/account-server";
import type { ProfileData } from "@/components/workspace/ProfileForm";
import { ApplyRoleForm } from "@/components/workspace/ApplyRoleForm";
export const metadata={title:"Apply for another role",robots:{index:false,follow:false}};
export default async function Page(){
  const user=await requireWorkspaceUser();
  const article=user.permissions.includes("articles.submit"),research=user.permissions.includes("research.submit");
  const track=article&&!research?"research":research&&!article?"article":null;
  if(!track)return <section className="workspace-panel workspace-account"><h1>Your contributor tracks</h1><p>{article&&research?"You already have access to Article Writer and Research Writer submissions.":"An approved contributor track is required before applying for another role."}</p><Link className="btn btn-outline" href="/portal">Back to dashboard</Link></section>;
  const [{applications},data]=await Promise.all([getAccount(),privateApi<ProfileData>("/me/profile")]);
  const existing=applications.find(a=>a.track===track);
  if(existing&&['pending','approved','permanently_rejected'].includes(existing.status))redirect('/portal/application?track='+track);
  if(existing){const topics=await api.topics();return <div className="workspace-account application-workspace role-application-workspace"><Link className="workspace-backlink" href="/portal/profile">← Your profile</Link><SignupForm key={track} statusOnly roleApplication track={track} topics={topics}/></div>;}
  const label=track==="research"?"Research Writer":"Article Writer";
  return <div className="workspace-account application-workspace role-application-workspace"><Link className="workspace-backlink" href="/portal/profile">← Your profile</Link><div className="workspace-heading"><div><p className="eyebrow">Additional contributor role</p><h1>Apply as {track==='article'?'an':'a'} {label}</h1><p>Your current contributor access continues while our editors review your application.</p></div></div><section className="workspace-panel role-application-profile"><h2>Your profile</h2><dl className="workspace-record"><div><dt>Name</dt><dd>{data.name}</dd></div><div><dt>Email</dt><dd>{data.email}</dd></div><div><dt>Designation</dt><dd>{data.profile?.title||"Not provided"}</dd></div><div><dt>Institution</dt><dd>{data.profile?.affiliation||"Not provided"}</dd></div></dl><p className="role-application-profile-link"><Link href="/portal/profile">Update your professional details</Link></p></section><section className="workspace-panel"><h2>{existing?"Your application":"Next: your background"}</h2><p className="role-application-intro">{existing?"You already have an application for this track. Continue it or check its review status.":track==="research"?"Tell us about your academic background, research interests and previous work. You can save a draft before submitting.":"Tell us about your writing, the subjects you plan to cover and any previous publications. You can save a draft before submitting."}</p>{existing?<Link className="btn btn-primary" href={"/portal/application?track="+track}>Open application</Link>:<ApplyRoleForm track={track}/>}</section></div>;
}
