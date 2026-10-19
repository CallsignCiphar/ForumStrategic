import type { Metadata } from "next";
import "./research.css";
export const metadata: Metadata = { title: { default: "PSF Research", template: "%s | PSF Research" }, openGraph: { siteName: "PSF Research" } };
export default function ResearchLayout({ children }: { children: React.ReactNode }) { return <div className="research-public">{children}</div>; }
