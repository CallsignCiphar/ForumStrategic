import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "Pakistan Strategic Forum article";
export const size = OG_SIZE;
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = await api.article(slug).catch(() => null);
  if (!a) return renderOg({ kicker: "Pakistan Strategic Forum", title: "Article", meta: "" });
  return renderOg({
    kicker: `${a.topic.subtopic ? `${a.topic.name} · ${a.topic.subtopic.name}` : a.topic.name} — ${a.format}`,
    title: a.title,
    meta: `By ${a.author.name} · ${formatDate(a.publishedAt)}`,
    imageUrl: a.image?.url,
  });
}
