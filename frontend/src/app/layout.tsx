import {FeaturesProvider} from '@/components/FeaturesProvider';
import {SecurityNonce} from '@/components/SecurityNonce';
import {NavigationHistory} from '@/components/NavigationHistory';
import {sitePage,pageImage} from '@/lib/page-content';
import {headers} from "next/headers";
import {publicPlatformConfig} from '@/lib/platform-config';
import type { Metadata, Viewport } from "next";
import {fontVariables} from "@/lib/fonts";
import { indexingAllowed, site, siteUrl } from "@/lib/site";
import "./globals.css";

export async function generateMetadata():Promise<Metadata>{
 const incoming=await headers();
 const branding=await sitePage('branding').catch(()=>null),favicon=branding&&pageImage(branding,'favicon');
 const configured=await publicPlatformConfig(incoming).catch(()=>null),name=configured?.general.siteName||site.name,description=configured?.general.tagline??site.description;
 return {
  metadataBase: new URL(siteUrl("/")),
  title: { default: `${name} | ${configured?.general.tagline||site.descriptor}`, template: `%s | ${name}` },
  description,
  applicationName: name,
  icons:{icon:[{url:favicon?.url||'/brand/favicon-original.png',type:'image/png'}],apple:[{url:favicon?.url||site.logo,type:'image/png'}]},
  publisher: name,
  category: "news",
  alternates: { canonical: siteUrl(incoming.get("x-psf-current-path")||"/"), types: { "application/rss+xml": [{ url: "/rss.xml", title: `${name} RSS` }] } },
  openGraph: { type: "website", siteName: name, locale: site.locale, url: siteUrl(incoming.get("x-psf-current-path")||"/"), title: name, description },
  twitter: { card: "summary_large_image", title: name, description },
  robots: indexingAllowed()
    ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } }
    : { index: false, follow: false },
  formatDetection: { telephone: false, email: false, address: false },
};

}

export const viewport: Viewport = { themeColor: "#04411F", width: "device-width", initialScale: 1 };

export default async function RootLayout({children}:{children:React.ReactNode}) {
  const incoming=await headers(),nonce=incoming.get('x-nonce')||'',configuration=await publicPlatformConfig(incoming).catch(()=>null);
  return <html lang="en-GB" id="top" data-scroll-behavior="smooth" className={fontVariables}><body><SecurityNonce nonce={nonce}><NavigationHistory/><FeaturesProvider initial={{research:configuration?.modules?.research.enabled===true}}>{children}</FeaturesProvider></SecurityNonce></body></html>;
}
