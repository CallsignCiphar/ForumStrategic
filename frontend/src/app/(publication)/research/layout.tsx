import {requireResearchModule} from "@/lib/research-module";
import type { Metadata } from "next";
import "./research.css";
export const metadata: Metadata = { title: { default: "PSF Research", template: "%s | PSF Research" }, openGraph: { siteName: "PSF Research" } };
export default async function ResearchLayout({ children }: { children: React.ReactNode }) { await requireResearchModule();return <div className="research-public">{children}</div>; }
