import { OG_SIZE, renderOg } from "@/lib/og";
import { api } from "@/lib/api";

export const alt = "Pakistan Strategic Forum — defence, geopolitics and national security";
export const size = OG_SIZE;
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Image() {
  const home = await api.home().catch(() => null);
  return renderOg({
    kicker: "Reporting · Explainers · Analysis",
    title: "Understanding the forces that shape Pakistan.",
    meta: home ? `${home.stats.articles} articles across defence, geopolitics, national affairs and history` : "pakstrategic",
    imageUrl: home?.lead.image?.url,
  });
}
