import type { Paginated, ArticleSummary, Topic } from "@psf/contracts";
import Link from "next/link";
import { JsonLd } from "./JsonLd";
import { EmptyState, FeaturedBand, PageHero, Pagination, RiverItem, type Crumb } from "./PageParts";
import { breadcrumbSchema, collectionSchema, graph } from "@/lib/schema";
import { topicHref } from "@/lib/site";

export function TopicView({
  topic,
  subSlug,
  data,
}: {
  topic: Topic;
  subSlug?: string;
  data: Paginated<ArticleSummary>;
}) {
  const sub = subSlug ? topic.subtopics.find((s) => s.slug === subSlug) : undefined;
  const href = topicHref(topic.slug, sub?.slug);
  const crumbs: Crumb[] = [
    { name: "Home", href: "/" },
    { name: topic.name, href: topicHref(topic.slug) },
    ...(sub ? [{ name: sub.name, href }] : []),
  ];
  const [featured, ...rest] = data.page === 1 ? data.items : [undefined, ...data.items];
  const list = (data.page === 1 ? rest : data.items) as ArticleSummary[];

  return (
    <>
      <PageHero
        crumbs={crumbs}
        eyebrow={sub ? topic.name : "Section"}
        title={sub ? sub.name : topic.name}
        lede={sub ? sub.description : topic.description}
      >
        <ul className="chips chips-dark" role="list" aria-label={`${topic.name} sections`}>
          <li><Link className="chip" href={topicHref(topic.slug)} aria-current={!sub ? "page" : undefined}>All {topic.name}</Link></li>
          {topic.subtopics.map((s) => (
            <li key={s.slug}>
              <Link className="chip" href={topicHref(topic.slug, s.slug)} aria-current={s.slug === sub?.slug ? "page" : undefined}>{s.name}</Link>
            </li>
          ))}
        </ul>
        <p className="page-count">{data.total} {data.total === 1 ? "article" : "articles"}</p>
      </PageHero>

      <div className="container page-body" data-reveal>
        {data.total === 0 ? (
          <EmptyState title="Nothing here yet">
            <p>Articles for this section are still being restored from the PakStrategic archive. Explore the rest of {topic.name} in the meantime.</p>
            <Link href={topicHref(topic.slug)} className="btn btn-primary">All {topic.name} coverage</Link>
          </EmptyState>
        ) : (
          <>
            {featured && <FeaturedBand article={featured} />}
            {list.length > 0 && (
              <ol className="river" role="list">
                {list.map((a, i) => <RiverItem key={a.slug} article={a} priority={!featured && i === 0} />)}
              </ol>
            )}
            <Pagination page={data.page} pageCount={data.pageCount} hrefFor={(p) => (p === 1 ? href : `${href}?page=${p}`)} />
          </>
        )}
      </div>
      <JsonLd data={graph(collectionSchema(sub ? `${sub.name} — ${topic.name}` : topic.name, sub?.description ?? topic.description, href, data.items), breadcrumbSchema(crumbs))} />
    </>
  );
}
