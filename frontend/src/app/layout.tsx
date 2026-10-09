import type { Metadata, Viewport } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import { BackToTop } from "@/components/BackToTop";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { JsonLd } from "@/components/JsonLd";
import { Reveal } from "@/components/Reveal";
import { SearchLauncher } from "@/components/SearchLauncher";
import { api, PUBLIC_API } from "@/lib/api";
import { FALLBACK_TOPICS } from "@/lib/fallback";
import { allSummaries } from "@/lib/llms";
import { primaryNav } from "@/lib/nav";
import { graph, organizationSchema, websiteSchema } from "@/lib/schema";
import { indexingAllowed, site, siteUrl } from "@/lib/site";
import "./globals.css";

const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif", display: "swap" });
// Italic is only used for display accents, so it is not preloaded and never competes with the lead image.
const serifItalic = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif-italic", display: "swap", style: "italic", weight: "400", preload: false });
const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl("/")),
  title: { default: `${site.name} — ${site.descriptor}`, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
  publisher: site.name,
  category: "news",
  alternates: { canonical: "/", types: { "application/rss+xml": [{ url: "/feed.xml", title: `${site.name} RSS` }] } },
  openGraph: { type: "website", siteName: site.name, locale: site.locale, url: siteUrl("/"), title: site.name, description: site.description },
  twitter: { card: "summary_large_image", title: site.name, description: site.description },
  robots: indexingAllowed()
    ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } }
    : { index: false, follow: false },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = { themeColor: "#1c2c59", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [topics, articles] = await Promise.all([api.topics().catch(() => FALLBACK_TOPICS), allSummaries().catch(() => [])]);
  return (
    <html lang="en-GB" className={`${serif.variable} ${serifItalic.variable} ${sans.variable}`}>
      <head>
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLM-readable site guide" />
      </head>
      <body>
        <a className="skip-link" href="#main">Skip to main content</a>
        <Header nav={primaryNav(topics, articles)} home={siteUrl("/")} />
        <main id="main" tabIndex={-1}>{children}</main>
        <Footer topics={topics} />
        <SearchLauncher apiBase={PUBLIC_API} />
        <BackToTop />
        <Reveal />
        <JsonLd data={graph(organizationSchema(), websiteSchema())} />
      </body>
    </html>
  );
}
