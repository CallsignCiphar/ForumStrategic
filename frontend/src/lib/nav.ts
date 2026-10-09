import type { ArticleSummary, Topic } from "@psf/contracts";
import type { NavGroup } from "@/components/Header";
import { FLASHPOINTS } from "@/mock/flashpoints";
import { PAPERS } from "@/mock/research";
import { TRACKERS } from "@/mock/trackers";
import { articleHref, topicHref } from "./site";
import { researchHref, SHOW_PREVIEW, siteHref } from "@/lib/site";

const PORTAL = (process.env.NEXT_PUBLIC_PORTAL_URL || "http://localhost:3002").replace(/\/+$/, "");

const feature = (a: ArticleSummary | undefined, kicker: string): NavGroup["featured"] =>
  a ? { kicker, title: a.title, href: articleHref(a.slug), image: a.image?.url ?? null, meta: a.format } : undefined;

/** Main navigation. Each section opens a mega-panel: its parts, how much is in each, and one story to start with. */
export function primaryNav(topics: Topic[], articles: ArticleSummary[] = []): NavGroup[] {
  return absolute(launchNav(topics, articles));
}

/** Make main-site menu links absolute when a separate research host exists (see siteHref). `match` stays relative. */
function absolute(groups: NavGroup[]): NavGroup[] {
  type Linked = { href: string; children?: Linked[] };
  const fix = <T extends Linked>(x: T): T => ({ ...x, href: siteHref(x.href), ...(x.children ? { children: x.children.map(fix) } : {}) });
  return groups.map((g) => {
    const out = fix(g as NavGroup & Linked) as NavGroup;
    const gg = g as NavGroup & { featured?: Linked; columns?: Linked[] };
    return { ...out, ...(gg.featured ? { featured: { ...gg.featured, href: siteHref(gg.featured.href) } } : {}), ...(gg.columns ? { columns: gg.columns.map(fix) } : {}) } as NavGroup;
  });
}

function launchNav(topics: Topic[], articles: ArticleSummary[]): NavGroup[] {
  const groups = allNav(topics, articles);
  if (SHOW_PREVIEW) return groups;
  // Launch mode: no Trackers menu; Research points to the launch page and the real submission route.
  return groups.filter((g) => g.label !== "Trackers").map((g) => (g.label !== "Research" ? g : {
    label: "Research", href: researchHref("/"),
    intro: "PSF Research — peer-reviewed papers and policy briefs on Pakistan's security and strategy. Opening soon; submissions are open now.",
    children: [
      { label: "About PSF Research", href: researchHref("/"), description: "What we publish and how peer review works.", icon: "paper" },
      { label: "Submit a paper", href: `${PORTAL}/submissions/new?type=research`, description: "Send your manuscript through the PSF Portal.", icon: "timeline" },
    ],
    match: ["/research"],
  } as NavGroup));
}

function allNav(topics: Topic[], articles: ArticleSummary[]): NavGroup[] {
  const newest = [...articles].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const active = FLASHPOINTS.filter((f) => f.status === "Active conflict").length;
  return [
    { label: "Latest", href: "/latest" },
    {
      label: "Topics",
      href: "/topics",
      intro: "Defence, geopolitics, national affairs and history — every part of Pakistan’s strategic picture.",
      count: articles.length,
      featured: feature(newest.find((a) => a.image), "Latest story"),
      columns: topics.map((t) => {
        const inTopic = newest.filter((a) => a.topic.slug === t.slug);
        return {
          label: t.name,
          href: topicHref(t.slug),
          count: inTopic.length,
          children: t.subtopics.map((s) => ({
            label: s.name,
            href: topicHref(t.slug, s.slug),
            icon: s.slug,
            count: inTopic.filter((a) => a.topic.subtopic?.slug === s.slug).length,
          })),
        };
      }),
      // Flat list keeps the mobile menu and current-section detection working.
      children: topics.map((t) => ({ label: t.name, href: topicHref(t.slug), icon: t.subtopics[0]?.slug })),
      match: ["/topics"],
    },
    {
      label: "Atlas",
      href: "/atlas",
      intro: "A live world map of conflicts, tensions and flashpoints — each connected to the reporting that explains it.",
      featured: SHOW_PREVIEW
        ? { kicker: "On the map", title: `${FLASHPOINTS.length} flashpoints tracked, ${active} rated active conflict`, href: "/atlas", image: "/atlas/preview.svg", meta: "Interactive world map", art: "map" }
        : { kicker: "On the map", title: "Conflicts and tensions worldwide, through Pakistan's eyes", href: "/atlas", image: "/atlas/preview.svg", meta: "Interactive world map", art: "map" },
      children: [
        { label: "World flashpoints", href: "/atlas", description: "Every conflict and tension zone we follow, rated by severity.", icon: "globe" },
        { label: "South Asia", href: "/atlas?region=south-asia", description: "Pakistan’s borders, Kashmir and the Afghan frontier, up close.", icon: "pin" },
        { label: "Middle East", href: "/atlas?region=middle-east", description: "Gaza, the Red Sea, Iran and the Gulf.", icon: "pin" },
        { label: "Our coverage", href: "/atlas?layer=coverage", description: "Every PSF story, pinned where it happened.", icon: "layers" },
      ],
    },
    {
      label: "Trackers",
      href: "/trackers",
      intro: "Developing stories, followed update by update — statements, reporting, OSINT and analysis on one living page.",
      featured: { kicker: "Following now", title: TRACKERS[0].title, href: `/trackers/${TRACKERS[0].slug}`, image: null, meta: `${TRACKERS[0].entries.length} updates`, art: "pulse" },
      children: TRACKERS.map((t) => ({ label: t.title, href: `/trackers/${t.slug}`, description: t.status === "Developing" ? "Developing story" : `${t.status} · ${t.entries.length} updates`, icon: t.status === "Developing" ? "live" : "timeline" })),
    },
    {
      label: "Research",
      href: researchHref("/"),
      intro: "Peer-reviewed papers, policy briefs and open-source investigations — free to read, easy to cite.",
      featured: { kicker: "Current issue", title: "Capability and resilience — Volume 1, Issue 2", href: researchHref("/library?issue=v1n2"), image: null, meta: `${PAPERS.length} papers in the library`, art: "paper" },
      columns: [
        { label: "Discover", href: researchHref("/library"), children: [
          { label: "Research library", href: researchHref("/library"), icon: "paper", count: PAPERS.length },
          { label: "OSINT reports", href: "/osint", icon: "osint" },
          { label: "Knowledge base", href: "/knowledge", icon: "book" },
          { label: "My library", href: researchHref("/saved"), icon: "layers" },
        ] },
        { label: "Publish", href: researchHref("/guidelines"), children: [
          { label: "Calls for papers", href: researchHref("/calls"), icon: "live" },
          { label: "Author guidelines", href: researchHref("/guidelines"), icon: "timeline" },
          { label: "Emerging Scholars", href: researchHref("/calls#emerging-scholars-2027"), icon: "profiles" },
        ] },
        { label: "People", href: researchHref("/scholars"), children: [
          { label: "Scholars", href: researchHref("/scholars"), icon: "people" },
          { label: "Editorial board", href: "/editorial-board", icon: "security" },
        ] },
      ],
      children: [
        { label: "Research hub", href: researchHref("/"), icon: "paper" },
        { label: "Library", href: researchHref("/library"), icon: "osint" },
        { label: "Calls for papers", href: researchHref("/calls"), icon: "live" },
        { label: "Scholars", href: researchHref("/scholars"), icon: "people" },
      ],
      match: ["/research", "/osint", "/knowledge", "/editorial-board"],
    },
  ];
}
