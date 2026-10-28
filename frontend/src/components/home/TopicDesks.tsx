"use client";
import {useId,useState} from 'react';
import Link from 'next/link';
import {ArrowRight} from 'lucide-react';
import type {HomeFeed} from '@psf/contracts';
import {ArticleCard} from '@/components/PageParts';
import {Byline,Headline,Kicker,StoryImage} from '@/components/Story';
import {topicHref} from '@/lib/site';

/** The V2 desk switcher uses the real bounded home feed, never prototype records. */
export function TopicDesks({desks}:{desks:HomeFeed['desks']}){
 const [selected,setSelected]=useState(desks[0]?.topic.slug),id=useId();
 const active=desks.find(d=>d.topic.slug===selected)||desks[0];
 if(!active)return null;
 const {topic,stories}=active;
 return <section className="home-section container" aria-labelledby={id}>
  <div className="home-section-head"><h2 id={id}>By topic</h2><Link className="text-link" href="/topics">All topics<ArrowRight size={16} aria-hidden/></Link></div>
  <div className="home-desk-switcher" role="group" aria-label="Choose a topic">{desks.map(d=><button type="button" key={d.topic.slug} aria-pressed={d.topic.slug===topic.slug} aria-controls={id+'-stories'} onClick={()=>setSelected(d.topic.slug)}>{d.topic.name}<span>{d.total}</span></button>)}</div>
  <div id={id+'-stories'} className="home-desk-grid" aria-label={topic.name+' stories'}>
   {stories[0]&&<ArticleCard article={stories[0]} sizes="(max-width:767px) 100vw, 640px"/>}
   <div className="home-desk-list"><ul role="list" className="chips home-desk-chips">{topic.subtopics.map(s=><li key={s.slug}><Link className="chip" href={topicHref(topic.slug,s.slug)}>{s.name}</Link></li>)}</ul>
    {stories.slice(1,5).map(a=><article className="home-compact-story" key={a.slug}><StoryImage article={a} sizes="112px" ratio="1x1"/><div><Kicker article={a} compact/><Headline article={a} size="sm"/><Byline article={a} short readTime={false}/></div></article>)}
    {!stories.length&&<p className="home-desk-empty">New coverage will appear here.</p>}
    <Link className="text-link home-desk-explore" href={topicHref(topic.slug)}>Explore {topic.name}<ArrowRight size={16} aria-hidden/></Link>
   </div>
  </div>
 </section>;
}
