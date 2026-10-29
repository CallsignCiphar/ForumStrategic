import {cache} from "react";
import {shareMetadata} from '@/lib/share-metadata';
import {publicationDescription} from '../../../../../../shared/publication-seo';
import type { ArticleDetail } from "@psf/contracts";
import type { Metadata } from "next";
import { notFound,permanentRedirect } from "next/navigation";
import { ArticleReader } from "@/components/ArticleReader";
import { api, ApiRequestError } from "@/lib/api";
import { contentHref,articleHref, authorHref, indexingAllowed, site, siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

const load = cache(async (slug: string): Promise<ArticleDetail | null> => {
  try {
    return await api.article(slug);
  } catch (e) {
    if (e instanceof ApiRequestError && e.status === 404) return null;
    throw e;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const a = await load(slug);
  if (!a) return { title: "Article not found" };
  const url = contentHref(a);
  const title = a.seo?.title || a.title;
  const description = publicationDescription(a);
  return {
    ...(await shareMetadata(a.publicationKind||'article',slug)),
    title: a.retraction ? '[Retracted] '+title : title,
    description,
    alternates: { canonical: url, types: { "text/markdown": `${url}.md` } },
    authors: [{ name: a.author.name, url: siteUrl(authorHref(a.author.slug)) }],
    // Pages whose full text is still being restored are useful to readers but too thin to index.
    robots: indexingAllowed() && a.status === "full" ? { index: true, follow: true } : { index: false, follow: true },
  };
}

export default async function ArticlePage({ params }: Props) {
  const a = await load((await params).slug);
  if (!a) notFound();
  if(a.publicationKind&&a.publicationKind!=="article")permanentRedirect(contentHref(a));
  return <ArticleReader article={a} />;
}
