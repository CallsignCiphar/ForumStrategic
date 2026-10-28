import {sitePage,pageMetadata} from '@/lib/page-content';
import {pageValues} from '@/lib/page-values';
import Link from "next/link";
import { ArrowRight } from "@/components/Icons";
import { ArticleCard, PageHero } from "@/components/PageParts";
import { StoryImage } from "@/components/Story";
import { api } from "@/lib/api";
import { topicHref } from "@/lib/site";

export const revalidate = 300;
export const generateMetadata=()=>pageMetadata('topics');

export default async function TopicsPage() {
  const v=pageValues(await sitePage('topics'));
  const [topics, catalogue] = await Promise.all([api.topics(), api.topicDirectory()]);
  return (
    <>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Topics", href: "/topics" }]} collection title={v.text('title')} accent={v.text('accent')} eyebrow={v.text('eyebrow')}
        lede={v.text('lede')} illustration={<div className="collection-statistics"><p>Publications by topic</p><dl>{topics.map(t=><div key={t.slug}><dt>{t.name}</dt><dd>{catalogue.topics[t.slug]?.count||0}</dd><meter aria-label={t.name+' publications'} min={0} max={Math.max(1,...topics.map(x=>catalogue.topics[x.slug]?.count||0))} value={catalogue.topics[t.slug]?.count||0}/></div>)}</dl></div>} />
      <div className="container page-body">
        <div className="topics-index" data-reveal>
          {topics.map((t) => {
            const summary=catalogue.topics[t.slug],inTopic=summary?.recent||[],count=summary?.count||0;
            return (
              <section key={t.slug} className="ti-card" data-reveal-item aria-labelledby={`ti-${t.slug}`}>
                <Link href={topicHref(t.slug)} className="ti-head">
                  <h2 id={`ti-${t.slug}`}>{t.name}</h2>
                  <span>{count} {count===1?'publication':'publications'} <ArrowRight size={15} /></span>
                </Link>
                <div className="ti-intro"><p>{t.description}</p>{inTopic[0]&&<StoryImage article={inTopic[0]} ratio="21x9" sizes="(max-width:767px) 100vw, 530px"/>}</div>
                <ul className="ti-subtopics" role="list">
                  {t.subtopics.map((s) => (
                    <li key={s.slug}>
                      <Link href={topicHref(t.slug, s.slug)}>
                        {s.icon&&<img className="ti-icon" src={s.icon.url} alt="" width={24} height={24}/>}
                        <span><strong>{s.name}</strong><em>{s.description}</em></span>
                        <span className="ti-count">{summary?.subtopics[s.slug]||0}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link className="btn btn-outline" href={topicHref(t.slug)}>Go to {t.name} <ArrowRight size={15}/></Link>
                {count>0&&<details className="ti-recent"><summary>Recent {t.name.toLowerCase()} coverage</summary><div className="card-grid ti-stories">{inTopic.slice(0,3).map(article=><ArticleCard article={article} key={article.slug}/>)}</div></details>}
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
