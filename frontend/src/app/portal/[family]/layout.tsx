import { requireResearchModule } from "@/lib/research-module";
export default async function ContributorFamilyLayout({ children, params }: { children: React.ReactNode; params: Promise<{ family: string }> }) {
  if ((await params).family === "research") await requireResearchModule();
  return children;
}
