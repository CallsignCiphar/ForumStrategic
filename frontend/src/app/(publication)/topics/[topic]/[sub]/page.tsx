import {listingMetadata} from '@/lib/listing-metadata';
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopicView } from "@/components/TopicView";
import { api } from "@/lib/api";
import { pageParam } from "@/lib/params";
import { topicHref } from "@/lib/site";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ topic: string; sub: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function find(topic: string, sub: string) {
  const t = (await api.taxonomyResolve("/topics/"+topic+"/"+sub)).topic;
  const s = t?.subtopics.find((x) => x.slug === sub);
  return t && s ? { t, s } : null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { topic, sub } = await params;
  const f = await find(topic, sub);
  if (!f) return {};
  const query=await searchParams,page = pageParam(query.page);
  const href = topicHref(f.t.slug, f.s.slug);
  return listingMetadata(href,query,{
    title: `${f.s.name} | ${f.t.name}${page > 1 ? ` | page ${page}` : ""}`,
    description: f.s.description,
    alternates: { canonical: page > 1 ? `${href}?page=${page}` : href },
  },{topic:f.t.slug,subtopic:f.s.slug});
}

export default async function SubtopicPage({ params, searchParams }: Props) {
  const { topic, sub } = await params;
  const f = await find(topic, sub);
  if (!f) notFound();
  return <TopicView topic={f.t} subSlug={f.s.slug} query={await searchParams}/>;
}
