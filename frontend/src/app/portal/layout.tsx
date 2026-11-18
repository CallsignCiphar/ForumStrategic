import {publicPlatformConfig} from '@/lib/platform-config';
import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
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
import "@/styles/portal.css";
export const metadata={title:"Contributor portal",robots:{index:false,follow:false}};
export default async function PortalLayout({children}:{children:React.ReactNode}){
 const {user,applications}=await getAccount();
 if(!user||user.mfaPending)return redirectToSignIn();
 const incoming=await headers();
 const active=hasContributorWorkspace(user)||hasAdminAccess(user);
 if(!active){
  const application=applications.find(a=>a.status!=='approved');
  const photoStatus=incoming.get('x-psf-current-path')==='/portal/application'&&application?.track==='photographer';
  return <><a className="skip-link" href="#main">Skip to main content</a><main id="main" tabIndex={-1}><AuthFrame kind={photoStatus?'photographer':'status'} wide><RestrictedAccountNavigation applicationHref={application?'/portal/application?track='+encodeURIComponent(application.track):undefined}/>{children}</AuthFrame></main></>;
 }
 const researchEnabled=(await publicPlatformConfig(incoming)).modules?.research.enabled===true;
 const setupRequired=!!user.mfaRecoveryPending||user.mfaRequired&&!user.mfaEnabled;
 // Resolve this existing landing redirect before mounting a shell that starts private requests.
 // The page retains its authority checks; the proxy overwrites this pathname header.
 const canWriteOrReview=['articles.submit','reports.submit',...(researchEnabled?['research.submit','research.review']:[])].some(permission=>user.permissions.includes(permission));
 if(!setupRequired&&incoming.get('x-psf-current-path')==='/portal'){
  if(!hasContributorWorkspace(user))redirect('/admin');
  if(user.permissions.includes('gallery.submit')&&!canWriteOrReview)redirect('/portal/contributions');
 }
 return <WorkspaceShell researchEnabled={researchEnabled} brand={await publicationBrand()} user={user} restricted={!active||setupRequired} canAdmin={hasAdminAccess(user)}>{children}</WorkspaceShell>;
}
