import {publicPlatformConfig} from '@/lib/platform-config';
import {headers} from 'next/headers';
import {AuthFrame} from '@/components/auth/AuthFrame';
import {RestrictedAccountNavigation} from '@/components/auth/RestrictedAccountNavigation';
import "@psf/editor/styles.css";
import {hasContributorWorkspace} from "@/lib/roles";
import {publicationBrand} from '@/lib/page-content';
import "@/styles/editor.css";
import { getAccount,hasAdminAccess,redirectToSignIn } from "@/lib/account-server";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import "@/styles/auth.css";
import "@/styles/workspace.css";
export const metadata={title:"Contributor portal",robots:{index:false,follow:false}};
export default async function PortalLayout({children}:{children:React.ReactNode}){const {user,applications}=await getAccount();if(!user||user.mfaPending)return redirectToSignIn();const active=hasContributorWorkspace(user)||hasAdminAccess(user);if(!active){const application=applications.find(a=>a.status!=='approved');return <><a className="skip-link" href="#main">Skip to main content</a><main id="main" tabIndex={-1}><AuthFrame kind="status" wide><RestrictedAccountNavigation applicationHref={application?'/portal/application?track='+encodeURIComponent(application.track):undefined}/>{children}</AuthFrame></main></>;}return <WorkspaceShell researchEnabled={(await publicPlatformConfig(await headers())).modules?.research.enabled===true} brand={await publicationBrand()} user={user} restricted={!active||!!user.mfaRecoveryPending||user.mfaRequired&&!user.mfaEnabled} canAdmin={hasAdminAccess(user)}>{children}</WorkspaceShell>;}
