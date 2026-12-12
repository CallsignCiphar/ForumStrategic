import type {ArticleSummary,Image} from "@psf/contracts";
export type FeaturedPlacement={id:string;slotKey:string;position:number;postId:string|null;itemKind?:string|null;itemId?:string|null;startsAt:string;endsAt:string|null;endedAt:string|null;state:string;version:number;title:string;href:string|null;contentStatus:string;editable:boolean;image:Image|null};
export type FeaturedPosition={position:number;state:string;current:FeaturedPlacement|null;next:FeaturedPlacement|null;fallback:ArticleSummary|null;history:FeaturedPlacement[]};
export type FeaturedSlot={key:string;name:string;page:string;positions:FeaturedPosition[];kinds:string[];topic?:string;subtopic?:string;fallback:string};
export type GalleryFeaturedChoice={id:string;version:number;card:import('@psf/contracts').GalleryPhotoCard};
export type GalleryFeaturedData={key:string;name:string;page:string;current:GalleryFeaturedChoice|null;fallback:GalleryFeaturedChoice|null;items:GalleryFeaturedChoice[]};
export type FeaturedOverview={slots:FeaturedSlot[];generatedAt:string;gallery?:GalleryFeaturedData|null};
export type FeaturedCandidate={id:string;title:string;summary:string;slug:string;href:string;kind:string;status:string;scheduledAt:string|null;publishedAt:string|null;author:string|null;image:Image|null};
export type FeaturedPreview={content:FeaturedCandidate;conflicts:{id:string;version:number;startsAt:string;endsAt:string|null}[];duplicateInSection:boolean};
