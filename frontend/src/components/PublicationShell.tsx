import {DEFAULT_LAUNCH} from '../../../shared/launch';
import {PrelaunchShell} from './PrelaunchShell';
import {getImageProps} from 'next/image';
import {sitePage,pageImage} from '@/lib/page-content';
import {copyDocument,type PageSnapshot} from '@psf/site-content';
import {CONSENT_VERSION,consentFromCookies} from '@/lib/consent';
import {site} from '@/lib/site';
import {pageValues} from '@/lib/page-values';
import type {HeaderCopy} from '@/components/Header';
import Link from 'next/link';
import {PublicationSettingsProvider} from '@/components/PublicationSettings';
import {publicPlatformConfig} from "@/lib/platform-config";
import {Suspense} from "react";
import {headers} from "next/headers";
import {ReaderAnalyticsGate} from "@/components/ReaderAnalyticsGate";
import { ConsentProvider } from "@/components/CookieConsent";
import { BackToTop } from "@/components/BackToTop";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { JsonLd } from "@/components/JsonLd";
import { SearchLauncher } from "@/components/SearchLauncher";
import { api, PUBLIC_API } from "@/lib/api";
import { primaryNav } from "@/lib/nav";
import { graph, organizationSchema, websiteSchema } from "@/lib/schema";
import { siteUrl } from "@/lib/site";

export async function PublicationShell({ children,editorialPreview=false,measurementDisabled=false,availabilityFallback=false }: { children: React.ReactNode;editorialPreview?:boolean;measurementDisabled?:boolean;availabilityFallback?:boolean }) {
  const requestHeaders=await headers(),configuration=await publicPlatformConfig(requestHeaders).catch(error=>{if(!availabilityFallback)throw error;return{general:{siteName:site.name,tagline:site.descriptor,dateFormat:'long' as const,contactEmails:{contact:'',corrections:'',advertise:'',copyright:''}},consentVersion:CONSENT_VERSION,maintenance:{enabled:true,title:'',message:'',retryAfterMinutes:1},launch:DEFAULT_LAUNCH,timezone:'Asia/Karachi' as const};}),previewKey=requestHeaders.get("x-psf-cms-page");
  if(configuration.launch?.mode==='coming_soon'&&!editorialPreview&&!previewKey)return <ConsentProvider initialRecord={consentFromCookies(requestHeaders.get('cookie')||'',configuration.consentVersion)} version={configuration.consentVersion} measurementDisabled showInitialPrompt={false}><PublicationSettingsProvider value={configuration.general}><PrelaunchShell name={configuration.general.siteName} announcement={requestHeaders.get("x-psf-current-path")==="/"}>{children}</PrelaunchShell></PublicationSettingsProvider></ConsentProvider>;
  // Emergency documents are confined to the unavailable screen; normal publication content still fails closed.
  const shellPage=(key:string)=>sitePage(key).catch(error=>{if(!availabilityFallback)throw error;return{key,version:0,content:copyDocument(key),publishedAt:null,preview:false,media:{}} as PageSnapshot;});
  const [taxonomy, catalogue, social, navigation, footer, branding, highlights] = await Promise.all([api.taxonomy().catch(() => ({topics:[],reportCategories:[],researchCategories:[]})), api.navigation().catch(() => ({total:0,topics:{}})),api.social().catch(()=>({channels:[]})),shellPage('navigation'),shellPage('footer'),shellPage('branding'),api.newsroom({pageSize:4,active:'true'}).then(r=>r.items.map(({slug,headline,location})=>({slug,headline,location}))).catch(()=>[])]);
  const lightLogo=pageImage(branding,'logoLight'),darkLogo=pageImage(branding,'logoDark');
  const nv=pageValues(navigation),navCopy=navigation.content.fields as unknown as HeaderCopy;
  const topics=taxonomy.topics;
  const logoProps=getImageProps({src:lightLogo?.url||'/brand/psf-emblem-300.png',alt:'',width:48,height:48,sizes:'48px'}).props;
  const nav=primaryNav(topics,catalogue,taxonomy,{title:nv.text('aboutTitle'),links:nv.rows<{label:string;href:string}>('aboutLinks')}).map(group=>{if(!group.featured?.image)return group;const image=getImageProps({src:group.featured.image,alt:'',width:300,height:200,sizes:'300px'}).props;return {...group,featured:{...group.featured,image:image.src,imageSrcSet:image.srcSet}};}).map(group=>availabilityFallback&&group.children?.length===0?{...group,children:undefined,columns:undefined,count:undefined}:group);
  return (
    <ConsentProvider initialRecord={consentFromCookies(requestHeaders.get("cookie")||"",configuration.consentVersion)} version={configuration.consentVersion} measurementDisabled={measurementDisabled||editorialPreview||!!previewKey}><PublicationSettingsProvider value={configuration.general}>
        {!measurementDisabled&&!editorialPreview&&!previewKey&&<Suspense><ReaderAnalyticsGate initialViewId={requestHeaders.get("x-psf-analytics-view")} initialPath={requestHeaders.get("x-psf-analytics-path")}/></Suspense>}
        {previewKey&&<aside className="cms-preview-banner" data-cms-preview role="status">Saved draft preview · Not published <Link href={"/admin/cms/pages/"+previewKey}>Return to page editor</Link></aside>}
        <a className="skip-link" href="#main">Skip to main content</a>
        <div style={{display:"contents"}} inert={editorialPreview||undefined}><Header headlines={highlights} logo={logoProps.src} logoSrcSet={logoProps.srcSet} copy={navCopy} social={social.channels} siteName={configuration.general.siteName} nav={nav} home={siteUrl("/")} date={new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: configuration.general.dateFormat, year: "numeric", timeZone: "Asia/Karachi" }).format(new Date())} /></div>
        <main id="main" tabIndex={-1}>{children}</main>
        <div style={{display:"contents"}} inert={editorialPreview||undefined}><Footer logo={darkLogo?.url} content={footer} social={social.channels} topics={topics} general={configuration.general} /></div>
        {!editorialPreview&&<SearchLauncher apiBase={PUBLIC_API} />}
        <BackToTop />
        <JsonLd data={graph(organizationSchema(configuration.general,social.channels.map(channel=>channel.url),lightLogo), websiteSchema(configuration.general))} />
    </PublicationSettingsProvider></ConsentProvider>
  );
}
