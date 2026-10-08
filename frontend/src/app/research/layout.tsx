import { ResearchComingSoon } from "@/components/research/ResearchComingSoon";
import { ResearchNav } from "@/components/research/ResearchNav";
import { SHOW_PREVIEW } from "@/lib/site";
import type { Metadata } from "next";
import "./research.css";

export const metadata: Metadata = {
  title: { default: "PSF Research — peer-reviewed research on Pakistan's security and strategy", template: "%s | PSF Research" },
  openGraph: { siteName: "PSF Research" },
};

export default function ResearchLayout({ children }: { children: React.ReactNode }) {
  if (!SHOW_PREVIEW) return <div className="rs"><ResearchComingSoon /></div>;
  return (
    <div className="rs">
      <ResearchNav />
      {children}
    </div>
  );
}
