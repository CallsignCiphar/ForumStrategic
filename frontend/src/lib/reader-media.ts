import type {Block,Image} from '@psf/contracts';

/** Some recovered posts include their identical cover as the first body block. */
export function hasDuplicateLeadingCover(blocks:readonly Block[],cover:Image|null|undefined):boolean{
 const first=blocks[0];
 if(first?.type!=='image'||!cover?.url)return false;
 const image=first.image;
 // Inline figures with extra information or an action keep their own rendering.
 if(image.download||image.infographic||image.displaySize&&image.displaySize!=='column')return false;
 return image.url===cover.url&&image.width===cover.width&&image.height===cover.height&&
  ['alt','caption','credit'].every(key=>(image[key as 'alt'|'caption'|'credit']||'')===(cover[key as 'alt'|'caption'|'credit']||''))&&
  JSON.stringify(image.focalPoint||null)===JSON.stringify(cover.focalPoint||null);
}
