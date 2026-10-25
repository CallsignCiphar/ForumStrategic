import Link from "next/link";
import { privateApi,requireWorkspaceUser } from "@/lib/account-server";
import { api } from "@/lib/api";
import { ProfileForm,type ProfileData } from "@/components/workspace/ProfileForm";
export default async function Profile(){const user=await requireWorkspaceUser();const [data,topics]=await Promise.all([privateApi<ProfileData>("/me/profile"),api.topics()]);return <div className="workspace-account"><div className="workspace-heading"><div><h1>Profile</h1><p>Your professional details accompany your published work.</p></div></div><ProfileForm data={data} topics={topics}/>{user.permissions.includes("articles.submit")!==user.permissions.includes("research.submit")&&<section className="workspace-panel role-application-link"><h2>Contribute in another track</h2><p>Apply to expand your contributions while retaining your current access.</p><Link className="btn btn-outline" href="/portal/apply-role">Apply for another role</Link></section>}</div>;}
