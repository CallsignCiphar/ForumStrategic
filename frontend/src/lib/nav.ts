import {researchDestination} from '@psf/site-content';
import {currentNavigationLink} from '../../../shared/public-route-aliases';
import type { GalleryHome, PublicNavigationSummary, TaxonomyPublic, Topic } from "@psf/contracts";
import type { NavGroup } from "@/components/Header";
import { contentHref, researchHref, siteHref, topicHref } from "./site";
import { formatShortDate } from "./format";

/** Navigation counts and topic features come exclusively from published content. */
export function primaryNav(topics: Topic[], catalogue: PublicNavigationSummary,taxonomy?:TaxonomyPublic,about?:{title:string;links:{label:string;href:string}[]},gallery?:GalleryHome|null): NavGroup[] {
  topics=topics.filter(t=>t.showInNav!==false).map(t=>({...t,subtopics:t.subtopics.filter(s=>s.showInNav!==false)}));
  const link = (label: string, href: string, description?: string) => ({ ...currentNavigationLink({label,href}),href:siteHref(currentNavigationLink({label,href}).href),description });
  return [
    {
      label: "Topics", href: siteHref("/topics"), match: ["/topics"], count: catalogue.total,
      columns: topics.map((t) => {
        const summary=catalogue.topics[t.slug], a=summary?.featured;
        return { label: t.name, icon:t.icon?.url, href: siteHref(topicHref(t.slug)), count: summary?.count??0,
          children: t.subtopics.map((s) => ({ label: s.name, icon:s.icon?.url, href: siteHref(topicHref(t.slug, s.slug)), count: summary?.subtopics[s.slug]??0 })),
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
    link("Fact check", "/fact-check"),
    {label:'Gallery',href:siteHref('/gallery'),match:['/gallery','/photographers'],children:[link('All photographs','/gallery'),...(gallery?.categories||[]).map(category=>({...link(category.name,'/gallery?category='+category.slug),count:category.count}))],featured:gallery?.lead?{kicker:'PHOTOGRAPHY · '+gallery.lead.category.name,title:gallery.lead.title,href:'/gallery/'+gallery.lead.slug,image:gallery.lead.images.thumb800||gallery.lead.images.display,unoptimized:true,meta:gallery.lead.photographer.name}:undefined},
    { label: about?.title||"About", href: siteHref("/about"), children: about?[...new Map(about.links.map(x=>{const item=link(x.label,x.href);return [item.href,item];})).values()]:[
      link("About PSF", "/about"), link("Editorial policy", "/editorial-policy"),
      link("Contributor guide", "/write-for-psf"), link("Videos", "/videos"), link("Contact", "/contact"),
    ] },
  ];
}

export function cmsNav(baseline:NavGroup[],rows:{label:string;href:string;visible?:boolean;module?:string;autoSource?:string}[],research:boolean):NavGroup[]{
 const sources:Record<string,string>={topics:'/topics',report_categories:'/reports',research:'/research',gallery_categories:'/gallery',about:'/about'};
 return rows.filter(row=>row.visible!==false&&(research||row.module!=='research'&&row.autoSource!=='research'&&!researchDestination(currentNavigationLink(row).href))).map(row=>{const path=sources[row.autoSource||''],source=path?baseline.find(group=>group.href===siteHref(path)):null;return source?{...source,label:row.label,href:siteHref(currentNavigationLink(row).href)}:{label:row.label,href:siteHref(currentNavigationLink(row).href)};});
}
