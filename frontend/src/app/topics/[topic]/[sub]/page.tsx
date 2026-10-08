import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopicView } from "@/components/TopicView";
import { api } from "@/lib/api";
import { pageParam } from "@/lib/params";
import { topicHref } from "@/lib/site";

export const revalidate = 300;
type Props = { params: Promise<{ topic: string; sub: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateStaticParams() {
  return (await api.topics().catch(() => [])).flatMap((t) => t.subtopics.map((s) => ({ topic: t.slug, sub: s.slug })));
}

async function find(topic: string, sub: string) {
  const t = (await api.topics()).find((x) => x.slug === topic);
  const s = t?.subtopics.find((x) => x.slug === sub);
  return t && s ? { t, s } : null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { topic, sub } = await params;
  const f = await find(topic, sub);
  if (!f) return {};
  const page = pageParam((await searchParams).page);
  const href = topicHref(f.t.slug, f.s.slug);
  return {
    title: `${f.s.name} — ${f.t.name}${page > 1 ? ` — page ${page}` : ""}`,
    description: f.s.description,
    alternates: { canonical: page > 1 ? `${href}?page=${page}` : href },
  };
}

export default async function SubtopicPage({ params, searchParams }: Props) {
  const { topic, sub } = await params;
  const f = await find(topic, sub);
  if (!f) notFound();
  const data = await api.articles({ topic: f.t.slug, subtopic: f.s.slug, page: pageParam((await searchParams).page), pageSize: 13 });
  return <TopicView topic={f.t} subSlug={f.s.slug} data={data} />;
}
