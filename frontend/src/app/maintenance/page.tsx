import {statePage} from '@/lib/page-content';
import {CMSPreviewNotice} from '@/components/CMSPreviewNotice';
import {headers} from 'next/headers';
import {notFound} from 'next/navigation';
import {publicPlatformConfig} from '@/lib/platform-config';
import {PublicationShell} from '@/components/PublicationShell';
import {FailureCard} from '@/components/FailureCard';
import {btn} from '@/components/ui';
export const metadata={title:'Temporarily unavailable',robots:{index:false,follow:false}};
export default async function Maintenance(){
 const config=await publicPlatformConfig(await headers()).catch(()=>null),page=await statePage('maintenance');
 if(config&&!config.maintenance.enabled&&!page.preview)notFound();
 return <>{page.preview&&<CMSPreviewNotice pageKey="maintenance"/>}<PublicationShell availabilityFallback measurementDisabled>
  <FailureCard code="Maintenance" title={config?.maintenance.title||'We’ll be back shortly'} description={config?.maintenance.message||'PSF is temporarily unavailable. Please try again shortly.'}
   retry={<a href="" className={btn('primary','lg','rounded-full')}>{page.content.fields.retryLabel as string}</a>}
   secondary={{href:'/sign-in',label:page.content.fields.signInLabel as string}}/>
 </PublicationShell></>;
}
