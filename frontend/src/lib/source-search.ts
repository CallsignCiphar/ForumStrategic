import type { GalleryPhotoCard, SearchOverlay } from "@psf/contracts";

const PUBLICATION_SCOPES = { article: "articles", report: "reports", research: "research", newsroom: "newsroom" } as const;
const DIRECTORY_SCOPES = { author: "authors", topic: "topics" } as const;
type PublicationKind = keyof typeof PUBLICATION_SCOPES;
export type SearchScope = "all" | (typeof PUBLICATION_SCOPES)[PublicationKind] | "gallery";
export type SourceSearchRow = { kind: Exclude<SearchScope, "all"> | "authors" | "topics"; title: string; meta: string; href: string };
type Photo = Pick<GalleryPhotoCard, "slug" | "title" | "location">;

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi",
});

export function searchRows(groups: SearchOverlay["groups"], photos: readonly Photo[], scope: SearchScope, research: boolean): SourceSearchRow[] {
  const entries = groups.flatMap(({ kind, items }) => {
    if (kind === "research" && !research) return [];
    const category = kind === "author" || kind === "topic" ? DIRECTORY_SCOPES[kind] : PUBLICATION_SCOPES[kind];
    return items.map((item) => ({
      kind: category, title: item.title, href: item.href,
      meta: [item.label, item.description, item.publishedAt ? dateFormat.format(new Date(item.publishedAt)) : ""].filter(Boolean).join(" · "),
    }));
  });
  const pictures = photos.map((photo): SourceSearchRow => ({
    kind: "gallery", title: photo.title, href: "/gallery/" + encodeURIComponent(photo.slug),
    meta: ["Photo", photo.location].filter(Boolean).join(" · "),
  }));
  const isDirectory = (row: SourceSearchRow) => row.kind === "authors" || row.kind === "topics";
  const content = [...entries.filter(row => !isDirectory(row)), ...pictures];
  return (scope === "all" ? [...content, ...entries.filter(isDirectory)] : content.filter(row => scope === row.kind)).slice(0, 8);
}

export function searchResultsHref(query: string, scope: SearchScope): string {
  const params = new URLSearchParams({ q: query.trim() });
  if (scope === "gallery") return "/gallery?" + params;
  if (scope !== "all") {
    const match = Object.entries(PUBLICATION_SCOPES).find(([, category]) => category === scope);
    if (match) params.set("kind", match[0]);
  }
  return "/search?" + params;
}
