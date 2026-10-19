import "@psf/editor/styles.css";
import {publicationBrand} from '@/lib/page-content';
import "@/styles/editor.css";
import { getAccount,hasAdminAccess,redirectToSignIn } from "@/lib/account-server";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import "@/styles/auth.css";
import "@/styles/workspace.css";
export const metadata={title:"Contributor portal",robots:{index:false,follow:false}};
export default async function PortalLayout({children}:{children:React.ReactNode}){const {user}=await getAccount();if(!user||user.mfaPending)return redirectToSignIn();const active=user.permissions.some(p=>["articles.submit","reports.submit","research.submit","research.review"].includes(p))||hasAdminAccess(user);return <WorkspaceShell brand={await publicationBrand()} user={user} restricted={!active||!!user.mfaRecoveryPending||user.mfaRequired&&!user.mfaEnabled} canAdmin={hasAdminAccess(user)}>{children}</WorkspaceShell>;}
