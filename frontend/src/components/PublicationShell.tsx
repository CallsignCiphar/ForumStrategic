import {getImageProps} from 'next/image';
import {sitePage,pageImage} from '@/lib/page-content';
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
import { allSummaries } from "@/lib/llms";
import { primaryNav } from "@/lib/nav";
import { graph, organizationSchema, websiteSchema } from "@/lib/schema";
import { siteUrl } from "@/lib/site";

export async function PublicationShell({ children,editorialPreview=false,measurementDisabled=false }: { children: React.ReactNode;editorialPreview?:boolean;measurementDisabled?:boolean }) {
  const requestHeaders=await headers(),configuration=await publicPlatformConfig(requestHeaders),previewKey=requestHeaders.get("x-psf-cms-page");
  const [taxonomy, articles, social, navigation, footer, branding] = await Promise.all([api.taxonomy().catch(() => ({topics:[],reportCategories:[],researchCategories:[]})), allSummaries().catch(() => []),api.social().catch(()=>({channels:[]})),sitePage('navigation'),sitePage('footer'),sitePage('branding')]);
  const lightLogo=pageImage(branding,'logoLight'),darkLogo=pageImage(branding,'logoDark');
  const nv=pageValues(navigation),navCopy=navigation.content.fields as unknown as HeaderCopy;
  const topics=taxonomy.topics;
  const featured=await api.featured(topics.map(t=>"topic_featured:"+t.slug)).catch(()=>({slots:{}}));
  const logoProps=getImageProps({src:lightLogo?.url||'/brand/psf-emblem-300.png',alt:'',width:48,height:48,sizes:'48px'}).props;
  const nav=primaryNav(topics,articles,featured.slots,taxonomy,{title:nv.text('aboutTitle'),links:nv.rows<{label:string;href:string}>('aboutLinks')}).map(group=>{if(!group.featured?.image)return group;const image=getImageProps({src:group.featured.image,alt:'',width:300,height:200,sizes:'300px'}).props;return {...group,featured:{...group.featured,image:image.src,imageSrcSet:image.srcSet}};});
  return (
    <ConsentProvider version={configuration.consentVersion} measurementDisabled={measurementDisabled||editorialPreview||!!previewKey}><PublicationSettingsProvider value={configuration.general}>
        {!measurementDisabled&&!editorialPreview&&!previewKey&&<Suspense><ReaderAnalyticsGate initialViewId={requestHeaders.get("x-psf-analytics-view")} initialPath={requestHeaders.get("x-psf-analytics-path")}/></Suspense>}
        {previewKey&&<aside className="cms-preview-banner" data-cms-preview role="status">Saved draft preview · Not published <Link href={"/admin/cms/pages/"+previewKey}>Return to page editor</Link></aside>}
        <a className="skip-link" href="#main">Skip to main content</a>
        <div style={{display:"contents"}} inert={editorialPreview||undefined}><Header logo={logoProps.src} logoSrcSet={logoProps.srcSet} copy={navCopy} social={social.channels} siteName={configuration.general.siteName} nav={nav} home={siteUrl("/")} date={new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: configuration.general.dateFormat, year: "numeric", timeZone: "Asia/Karachi" }).format(new Date())} /></div>
        <main id="main" tabIndex={-1}>{children}</main>
        <div style={{display:"contents"}} inert={editorialPreview||undefined}><Footer logo={darkLogo?.url} content={footer} social={social.channels} topics={topics} general={configuration.general} /></div>
        {!editorialPreview&&<SearchLauncher apiBase={PUBLIC_API} />}
        <BackToTop />
        <JsonLd data={graph(organizationSchema(configuration.general,social.channels.map(channel=>channel.url),lightLogo), websiteSchema(configuration.general))} />
    </PublicationSettingsProvider></ConsentProvider>
  );
}
