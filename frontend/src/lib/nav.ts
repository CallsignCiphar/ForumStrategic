import type { PublicNavigationSummary, TaxonomyPublic, Topic } from "@psf/contracts";
import type { NavGroup } from "@/components/Header";
import { contentHref, researchHref, siteHref, topicHref } from "./site";
import { formatShortDate } from "./format";

/** Navigation counts and topic features come exclusively from published content. */
export function primaryNav(topics: Topic[], catalogue: PublicNavigationSummary,taxonomy?:TaxonomyPublic,about?:{title:string;links:{label:string;href:string}[]}): NavGroup[] {
  topics=topics.filter(t=>t.showInNav!==false).map(t=>({...t,subtopics:t.subtopics.filter(s=>s.showInNav!==false)}));
  const link = (label: string, href: string, description?: string) => ({ label, href: siteHref(href), description });
  return [
    {
      label: "Topics", href: siteHref("/topics"), match: ["/topics"], count: catalogue.total,
      columns: topics.map((t) => {
        const summary=catalogue.topics[t.slug], a=summary?.featured;
        return { label: t.name, href: siteHref(topicHref(t.slug)), count: summary?.count??0,
          children: t.subtopics.map((s) => ({ label: s.name, href: siteHref(topicHref(t.slug, s.slug)), count: summary?.subtopics[s.slug]??0 })),
          featured: a ? { kicker: a.format, title: a.title, href: siteHref(contentHref(a)), image: a.image?.url || null, meta: formatShortDate(a.publishedAt) } : undefined };
      }),
      children: topics.map((t) => link(t.name, topicHref(t.slug))),
    },
    { label: "Reports", href: siteHref("/reports"), children: [link("All reports", "/reports", "In-depth assessments and investigations."),...(taxonomy?.reportCategories||[]).filter(c=>c.showInNav).map(c=>link(c.name,c.path,c.description))] },
    { label: "Research", href: researchHref(), match: ["/research"], children: [
      { label: "PSF Research", href: researchHref(), description: "Research on defence, security and strategy." },
      ...(taxonomy?.researchCategories||[]).filter(c=>c.showInNav).map(c=>link(c.name,c.path,c.description)),
      { label: "How peer review works", href: researchHref("/peer-review") },
      { label: "Submit a paper", href: researchHref("/submit") },
    ] },
    link("Global Watch", "/global-watch"),
    link("Newsroom", "/newsroom"),
    { label: about?.title||"About", href: siteHref("/about"), children: about?about.links.map(x=>link(x.label,x.href)):[
      link("About PSF", "/about"), link("Editorial policy", "/editorial-policy"),
      link("Publish with us", "/publish-with-us"), link("Videos", "/videos"), link("Where we are", "/where-we-are"), link("Contact", "/contact"),
    ] },
  ];
}
