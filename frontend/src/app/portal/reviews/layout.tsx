import { requireResearchModule } from "@/lib/research-module";
export default async function ResearchWorkspaceLayout({ children }: { children: React.ReactNode }) {
  await requireResearchModule();
  return children;
}
