import {headers} from "next/headers";
import type { Metadata, Viewport } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import { ToastProvider } from "@/components/Toast";
import { SessionProvider } from "@/lib/session";
import "./globals.css";

const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif", display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: { default: "PSF Portal", template: "%s · PSF Portal" },
  description: "The workspace for Pakistan Strategic Forum contributors, reviewers and editors.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#04411f" };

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
