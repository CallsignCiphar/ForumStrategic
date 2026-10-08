"use client";

import type { DefenceDomain } from "@psf/contracts";
import Image from "next/image";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { articleHref, topicHref } from "@/lib/site";
import { ArrowRight } from "./Icons";

const fmt = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });

/**
 * Interactive "theatre" for the four defence domains. Hovering, focusing or
 * clicking a domain cross-fades the stage. Implemented as an ARIA tablist with
 * arrow-key support; every panel is server-rendered so content works without JS.
 */
export function DefenceTheatre({ topicSlug, domains }: { topicSlug: string; domains: DefenceDomain[] }) {
  const [active, setActive] = useState(0);
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: React.KeyboardEvent, i: number) {
    const keys: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (e.key in keys) {
      e.preventDefault();
      const next = (i + keys[e.key] + domains.length) % domains.length;
      setActive(next);
      tabs.current[next]?.focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const next = e.key === "Home" ? 0 : domains.length - 1;
      setActive(next);
      tabs.current[next]?.focus();
    }
  }

  return (
    <div className="theatre">
      <div className="theatre-tabs" role="tablist" aria-label="Defence domains" aria-orientation="vertical">
        {domains.map((d, i) => (
          <button
            key={d.subtopic.slug}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={i === active}
            aria-controls={`${id}-panel-${i}`}
            tabIndex={i === active ? 0 : -1}
            className="theatre-tab"
            onClick={() => setActive(i)}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            <span className="theatre-num">{String(i + 1).padStart(2, "0")}</span>
            <span className="theatre-name">{d.subtopic.name}</span>
            <span className="theatre-count">
              {d.articleCount} {d.articleCount === 1 ? "article" : "articles"}
            </span>
          </button>
        ))}
      </div>

      <div className="theatre-stage">
        {domains.map((d, i) => {
          const lead = d.start;
          return (
            <div
              key={d.subtopic.slug}
              id={`${id}-panel-${i}`}
              role="tabpanel"
              aria-labelledby={`${id}-tab-${i}`}
              className="theatre-panel"
              data-active={i === active}
              inert={i !== active}
            >
              <div className="theatre-visual duo" aria-hidden="true">
                <span className="theatre-word">{d.subtopic.name}</span>
                {lead?.image && <Image src={lead.image.url} alt="" fill sizes="(max-width: 1023px) 100vw, 720px" />}
              </div>
              <div className="theatre-copy">
                <div className="theatre-intro">
                  <p className="theatre-desc">{d.subtopic.description}</p>
                  <Link href={topicHref(topicSlug, d.subtopic.slug)} className="theatre-all arrow-link">
                    All {d.subtopic.name} coverage <ArrowRight />
                  </Link>
                </div>
                <div className="theatre-stories">
                  {lead && (
                    <Link href={articleHref(lead.slug)} className="theatre-lead">
                      <span className="theatre-label">Start with · {lead.format}</span>
                      <span className="theatre-lead-title">{lead.title}</span>
                      <span className="theatre-lead-meta">
                        {lead.author.name} · {fmt.format(new Date(lead.publishedAt))}
                      </span>
                    </Link>
                  )}
                  {d.more.length > 0 && (
                    <ul className="theatre-more" role="list">
                      {d.more.map((a) => (
                        <li key={a.slug}>
                          <Link href={articleHref(a.slug)}>
                            <span>{a.title}</span>
                            <ArrowRight size={16} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
