import { ResearchNav } from "@/components/research/ResearchNav";
import "./research.css";

export default function ResearchLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="rs">
      <ResearchNav />
      {children}
    </div>
  );
}
