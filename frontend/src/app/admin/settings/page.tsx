import {Suspense} from "react";
import {notFound} from "next/navigation";
import {privateApi,requireWorkspaceUser} from "@/lib/account-server";
import {type ResearchConfiguration} from "@/components/workspace/ResearchSettings";
import {PlatformSettings,type SettingsOverview} from "@/components/workspace/PlatformSettings";
export default async function Page(){const user=await requireWorkspaceUser("settings.manage");if(!user.roles.includes('super_admin')&&!user.platformRoles.some(r=>r.key==='super_admin'))notFound();const [initial,research]=await Promise.all([privateApi<SettingsOverview>("/admin/settings"),privateApi<ResearchConfiguration>("/admin/settings/research")]);return <Suspense fallback={<p role="status">Loading settings…</p>}><PlatformSettings initial={initial} research={research}/></Suspense>;}
