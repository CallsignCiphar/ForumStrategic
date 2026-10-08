import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopicView } from "@/components/TopicView";
import { api } from "@/lib/api";
import { pageParam } from "@/lib/params";
import { topicHref } from "@/lib/site";

export const revalidate = 300;
type Props = { params: Promise<{ topic: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateStaticParams() {
  return (await api.topics().catch(() => [])).map((t) => ({ topic: t.slug }));
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { topic } = await params;
  const t = (await api.topics()).find((x) => x.slug === topic);
  if (!t) return {};
  const page = pageParam((await searchParams).page);
  return {
    title: page > 1 ? `${t.name} — page ${page}` : t.name,
    description: t.description,
    alternates: { canonical: page > 1 ? `${topicHref(t.slug)}?page=${page}` : topicHref(t.slug) },
    openGraph: { title: `${t.name} | Pakistan Strategic Forum`, description: t.description },
  };
}

export default async function TopicPage({ params, searchParams }: Props) {
  const { topic } = await params;
  const t = (await api.topics()).find((x) => x.slug === topic);
  if (!t) notFound();
  const data = await api.articles({ topic: t.slug, page: pageParam((await searchParams).page), pageSize: 13 });
  return <TopicView topic={t} data={data} />;
}
