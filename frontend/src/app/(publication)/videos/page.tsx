import {listingMetadata} from "@/lib/listing-metadata";
import type {BrowseParams} from "@/lib/browse-params";
import {sitePage, pageMetadata} from "@/lib/page-content";
import {api} from "@/lib/api";
import {siteUrl} from "@/lib/site";
import {CMSPageHero as PageHero} from "@/components/CMSPageHero";
import {VideoGallery} from "@/components/VideoGallery";
import {SocialIcon} from "@/components/SocialLinks";
import {JsonLd} from "@/components/JsonLd";

export const dynamic = "force-dynamic";

export async function generateMetadata({searchParams}: {searchParams: Promise<BrowseParams>}) {
  return listingMetadata("/videos", await searchParams, await pageMetadata("videos"), {});
}

export default async function VideosPage() {
  const [feed, snapshot] = await Promise.all([api.videos(), sitePage("videos")]);
  const {eyebrow, title, accent, lede, subscribeLabel} = snapshot.content.fields;
  return <>
    <PageHero art={31} crumbs={[{name: "Home", href: "/"}, {name: "Videos", href: "/videos"}]}
      eyebrow={String(eyebrow || "Watch")} title={String(title)} accent={String(accent || "")} lede={String(lede)}
      actions={feed.channelUrl && <a className="inline-flex items-center justify-center gap-2 min-h-12 px-6 rounded-full bg-white text-brand-900 font-semibold shadow-lift hover:bg-mint-100"
        aria-label={String(subscribeLabel) + " (opens in a new tab)"} href={feed.channelUrl + "?sub_confirmation=1"}
        target="_blank" rel="noopener noreferrer">
        <SocialIcon platform="youtube" />{String(subscribeLabel)}
      </a>} />
    <VideoGallery initial={feed} />
    <JsonLd data={{
      "@context": "https://schema.org", "@type": "CollectionPage", name: "PSF Videos", url: siteUrl("/videos"),
      mainEntity: {"@type": "ItemList", itemListElement: feed.items.map((video, index) => ({
        "@type": "ListItem", position: index + 1,
        item: {
          "@type": "VideoObject", name: video.title, description: video.description || video.title, uploadDate: video.publishedAt,
          thumbnailUrl: siteUrl(video.thumbnailUrl), contentUrl: video.url, duration: "PT" + video.durationSeconds + "S",
          ...(video.embeddable ? {embedUrl: "https://www.youtube-nocookie.com/embed/" + video.id} : {}),
        },
      }))},
    }} />
  </>;
}
