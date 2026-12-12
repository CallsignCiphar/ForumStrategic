import {publicPlatformConfig} from '@/lib/platform-config';
import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {AuthFrame} from '@/components/auth/AuthFrame';
import {TwoFactorSetup} from '@/components/auth/TwoFactorSetup';
import {RestrictedAccountNavigation} from '@/components/auth/RestrictedAccountNavigation';
import "@psf/editor/styles.css";
import {hasContributorWorkspace} from "@/lib/roles";
import {publicationBrand} from '@/lib/page-content';
import "@/styles/editor.css";
import { getAccount,hasAdminAccess,redirectToSignIn } from "@/lib/account-server";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import "@/styles/auth.css";
import "@/styles/workspace.css";
import "@/styles/portal.css";
export const metadata={title:"Contributor portal",robots:{index:false,follow:false}};
export default async function PortalLayout({children}:{children:React.ReactNode}){
 const {user,applications}=await getAccount();
 if(!user||user.mfaPending)return redirectToSignIn();
 const incoming=await headers();
 // Required enrolment is its own step in the sign-in design; unfinished code confirmation stays on the account page.
 if(!user.mfaEnabled&&user.mfaRequired)return <><a className="skip-link" href="#main">Skip to main content</a><main id="main" tabIndex={-1}><AuthFrame kind="invitation" wide panel={false}><TwoFactorSetup reset={!!user.mfaResetRequired}/></AuthFrame></main></>;
 const active=hasContributorWorkspace(user)||hasAdminAccess(user);
 if(!active){
  const application=applications.find(a=>a.status!=='approved');
  const statusTrack=incoming.get('x-psf-current-path')==='/portal/application'?application?.track:undefined;
  const statusKind=statusTrack==='photographer'?'photographer':statusTrack==='research'?'research':statusTrack==='article'?'join':'status';
  return <><a className="skip-link" href="#main">Skip to main content</a><main id="main" tabIndex={-1}><AuthFrame kind={statusKind} wide><RestrictedAccountNavigation applicationHref={application?'/portal/application?track='+encodeURIComponent(application.track):undefined}/>{children}</AuthFrame></main></>;
 }
 const researchEnabled=(await publicPlatformConfig(incoming)).modules?.research.enabled===true;
 const setupRequired=!!user.mfaRecoveryPending||user.mfaRequired&&!user.mfaEnabled;
 // Resolve this existing landing redirect before mounting a shell that starts private requests.
 // The page retains its authority checks; the proxy overwrites this pathname header.
 if(!setupRequired&&incoming.get('x-psf-current-path')==='/portal'){
  if(!hasContributorWorkspace(user))redirect('/admin');
 }
 return <WorkspaceShell researchEnabled={researchEnabled} brand={await publicationBrand()} user={user} restricted={!active||setupRequired} canAdmin={hasAdminAccess(user)}>{children}</WorkspaceShell>;
}
