import Image from 'next/image';
import clsx from 'clsx';
import type {GalleryPhotoCard} from '@psf/contracts';
/** The publisher already burned in the credit strip. Never add a second display frame. */
export function FramedPhoto({photo,priority=false,className=''}:{photo:GalleryPhotoCard;priority?:boolean;className?:string}){
 return <figure className={clsx('overflow-hidden rounded-2xl bg-brand-950',className)}>
  <Image unoptimized src={photo.images.display} alt={photo.alt} width={photo.width} height={photo.height}
   priority={priority} className="block h-auto w-full"/>
  <figcaption className="sr-only">{photo.title}. Photograph by {photo.photographer.name}, published by Pakistan Strategic Forum.</figcaption>
 </figure>;
}
