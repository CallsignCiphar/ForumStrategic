import {headers} from "next/headers";
import "@psf/editor/styles.css";
import type { Metadata, Viewport } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import { ToastProvider } from "@/components/Toast";
import { SessionProvider } from "@/lib/session";
import "./globals.css";
import "./cms.css";

const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif", display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: { default: "PSF CMS", template: "%s · PSF CMS" },
  description: "Content management for Pakistan Strategic Forum staff.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#1c2c59" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await headers(); // Every HTML document must receive a fresh CSP nonce.
  return (
    <html lang="en-GB" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <ToastProvider><SessionProvider>{children}</SessionProvider></ToastProvider>
      </body>
    </html>
  );
}
