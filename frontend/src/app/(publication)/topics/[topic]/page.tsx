import {preload} from "react-dom";
import {listingMetadata} from '@/lib/listing-metadata';
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopicView } from "@/components/TopicView";
import { api } from "@/lib/api";
import { pageParam } from "@/lib/params";
import { topicHref } from "@/lib/site";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ topic: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { topic } = await params;
  const t = (await api.taxonomyResolve("/topics/"+topic)).topic;
  if (!t) return {};
  const query=await searchParams,page = pageParam(query.page);
  return listingMetadata(topicHref(t.slug),query,{
    title: page > 1 ? `${t.name} — page ${page}` : t.seoTitle||t.name,
    description: t.seoDescription||t.description,
    alternates: { canonical: page > 1 ? `${topicHref(t.slug)}?page=${page}` : topicHref(t.slug) },
    openGraph: { title: `${t.name} | Pakistan Strategic Forum`, description: t.description },
  },{topic:t.slug});
}

export default async function TopicPage({ params, searchParams }: Props) {
  preload("/brand/v2-contours.svg", {as:"image",fetchPriority:"high"});
  const { topic } = await params;
  const t = (await api.taxonomyResolve("/topics/"+topic)).topic;
  if (!t) notFound();
  return <TopicView topic={t} query={await searchParams}/>;
}
