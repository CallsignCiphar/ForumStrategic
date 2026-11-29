/* Supplied topic explorer, using real publication data. */
"use client";

import Link from "next/link";
import { useId,useRef,useState } from "react";
import clsx from "clsx";
import { ArrowRight } from "lucide-react";
import type {HomeFeed} from "@psf/contracts";
import { TOPIC_ICONS } from "@/components/ui";
import { ArticleRow, FeatureCard } from "@/components/cards";
import { homeStoryKey } from '../../../../shared/home-story';

/* Latest coverage per desk. Topic names and subtopic links already sit in the quick-access strip at the top of the
   home page, so this block shows content only (no repeated subtopic chips or counts) and skips the hero lead story. */
export function TopicDesks({desks,exclude=[]}:{desks:HomeFeed["desks"];exclude?:string[]}) {
  const [active,setActive]=useState(desks[0]?.topic.slug),id=useId(),tabs=useRef<HTMLDivElement>(null);
  const selected=desks.find(d=>d.topic.slug===active)||desks[0];
  if(!selected)return null;
  const topic=selected.topic,items=selected.stories.filter(a=>!exclude.includes(homeStoryKey(a))),[lead,...rest]=items;
  return (
    <div>
      <div ref={tabs} role="tablist" aria-label="Topics" onKeyDown={event=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;event.preventDefault();const buttons=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]")),current=buttons.indexOf(document.activeElement as HTMLButtonElement),next=event.key==="Home"?0:event.key==="End"?buttons.length-1:(current+(event.key==="ArrowRight"?1:-1)+buttons.length)%buttons.length;buttons[next]?.click();buttons[next]?.focus();}} className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 snap-x">
        {desks.map(({topic:t}) => {
          const Icon = TOPIC_ICONS[t.slug==='defence'?'shield':t.slug==='history'?'book-open':t.slug==='national-affairs'?'landmark':'globe'];
          const on = t.slug === active;
          return (
            <button type="button" key={t.slug} role="tab" id={id+"-tab-"+t.slug} aria-controls={id+"-panel"} tabIndex={on?0:-1} aria-selected={on} onClick={() => setActive(t.slug)}
              className={clsx("snap-start shrink-0 inline-flex items-center gap-2.5 h-12 pl-3 pr-4 rounded-2xl font-semibold text-[15px] transition",
                on ? "bg-brand-800 text-white shadow-lift" : "bg-white text-ink-700 shadow-soft hover:text-brand-800")}>
              <span className={clsx("size-8 rounded-xl grid place-items-center", on ? "bg-white/15" : "bg-brand-50 text-brand-700")}>{t.icon?<img src={t.icon.url} alt="" width={20} height={20} className="size-5 object-contain" loading="lazy"/>:<Icon className="size-4" aria-hidden/>}</span>
              {t.name}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={id+"-panel"} aria-labelledby={id+"-tab-"+topic.slug} className="mt-6 grid lg:grid-cols-12 gap-6">
        {lead && <FeatureCard a={lead} className="lg:col-span-7" size="md" />}
        <div className="lg:col-span-5 card p-5 sm:p-6 flex flex-col">
          <p className="eyebrow text-brand-600">More from {topic.name}</p>
          <div className="mt-4 space-y-5 flex-1">
            {rest.slice(0, 3).map((a) => <ArticleRow key={a.slug} a={a} />)}
            {rest.length === 0 && <p className="text-sm text-ink-500">More {topic.name.toLowerCase()} coverage is on the topic page.</p>}
          </div>
          <Link href={`/topics/${topic.slug}`} className="mt-6 inline-flex items-center justify-between h-12 px-4 rounded-xl bg-canvas font-semibold text-brand-800 hover:bg-brand-50">
            All {topic.name} coverage<ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
