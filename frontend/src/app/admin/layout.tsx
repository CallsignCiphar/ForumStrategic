import "@psf/editor/styles.css";
import {publicationBrand} from '@/lib/page-content';
import { redirect } from "next/navigation";
import { requireWorkspaceUser,hasAdminAccess } from "@/lib/account-server";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import "@/styles/auth.css";
import "@/styles/workspace.css";
import "@/styles/editor.css";
export const metadata={title:"PSF Admin",robots:{index:false,follow:false}};
export default async function AdminLayout({children}:{children:React.ReactNode}){const user=await requireWorkspaceUser();if(!hasAdminAccess(user))redirect("/portal");return <WorkspaceShell brand={await publicationBrand()} user={user} admin canAdmin>{children}</WorkspaceShell>;}
