import {getImageProps,type ImageProps} from 'next/image';
import {preload} from 'react-dom';
/** Server-rendered responsive images keep Next optimization without a hydration component. */
export function StaticImage(input:ImageProps){
 const {props}=getImageProps(input),priority=!!(input.preload||input.priority);
 if(priority)preload(props.src,{as:'image',imageSrcSet:props.srcSet,imageSizes:props.sizes,fetchPriority:'high'});
 return <img {...props} fetchPriority={priority?'high':props.fetchPriority}/>;
}
