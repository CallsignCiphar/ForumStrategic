import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { PageHero, Pagination, RiverItem } from "@/components/PageParts";
import { api } from "@/lib/api";
import { pageParam } from "@/lib/params";
import { breadcrumbSchema, graph, personSchema } from "@/lib/schema";
import { authorHref } from "@/lib/site";

export const revalidate = 300;
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateStaticParams() {
  const { items } = await api.articles({ pageSize: 50 }).catch(() => ({ items: [] }));
  return [...new Set(items.map((a) => a.author.slug))].map((slug) => ({ slug }));
}

async function load(slug: string, page = 1) {
  const data = await api.articles({ author: slug, page, pageSize: 12 });
  return data.total ? { data, author: data.items[0].author } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const r = await load(slug);
  if (!r) return {};
  return {
    title: r.author.name,
    description: `Reporting and analysis by ${r.author.name} for Pakistan Strategic Forum.`,
    alternates: { canonical: authorHref(slug) },
  };
}

export default async function AuthorPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const page = pageParam((await searchParams).page);
  const r = await load(slug, page);
  if (!r) notFound();
  const { data, author } = r;
  const crumbs = [{ name: "Home", href: "/" }, { name: author.name, href: authorHref(slug) }];
  const initials = author.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
  return (
    <>
      <PageHero
        crumbs={crumbs}
        eyebrow={author.kind === "desk" ? "Editorial desk" : "Contributor"}
        title={author.name}
        lede={
          author.kind === "desk"
            ? "Articles published by the Pakistan Strategic Forum editorial team."
            : `${data.total} ${data.total === 1 ? "article" : "articles"} for Pakistan Strategic Forum. A verified biography will be added by the editors.`
        }
      >
        <span className="author-initials hero" aria-hidden="true">{initials}</span>
      </PageHero>
      <div className="container page-body" data-reveal>
        <ol className="river" role="list">{data.items.map((a, i) => <RiverItem key={a.slug} article={a} priority={i === 0} />)}</ol>
        <Pagination page={data.page} pageCount={data.pageCount} hrefFor={(p) => (p === 1 ? authorHref(slug) : `${authorHref(slug)}?page=${p}`)} />
      </div>
      <JsonLd data={graph(personSchema(author.name, authorHref(slug), author.kind), breadcrumbSchema(crumbs))} />
    </>
  );
}
