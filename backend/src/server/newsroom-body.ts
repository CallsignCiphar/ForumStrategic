import {docMediaRefs,docText,docToBlocks,validateDoc,type RichNode} from '@/lib/richtext';
import {sanitizeBlocks} from '@/lib/sanitize';
import type {Block} from '@psf/contracts';
import {mediaLookup} from './media';
import {bad} from './http';

export const NEWSROOM_BODY_LIMIT=12000;
export const NEWSROOM_BODY_IMAGES=20;
/** The body keeps its formatting document; the plain text beside it serves search and exports. */
export function newsroomBody(raw:unknown){
 let doc:RichNode;try{doc=validateDoc(raw);}catch(e){throw bad((e as Error).message,'body');}
 const cited=(node:RichNode):boolean=>node.type==='footnote'||!!node.content?.some(cited);
 if(cited(doc))throw bad('Newsroom posts do not use footnotes. Add a link or the source fields instead.','body');
 delete doc.attrs;
 // Newsroom pictures are read through the newsroom route, which any newsroom manager may use.
 const retarget=(node:RichNode)=>{if(node.type==='image'&&node.attrs){node.attrs.src='/api/v1/admin/newsroom/media/'+node.attrs.mediaId;delete node.attrs.mediaVersion;}node.content?.forEach(retarget);};retarget(doc);
 const text=docText(doc).replace(/\n{3,}/g,'\n\n').trim(),images=docMediaRefs(doc);
 if(text.length>NEWSROOM_BODY_LIMIT)throw bad('Use 12,000 characters or fewer for the body.','body');
 if(images.length>NEWSROOM_BODY_IMAGES)throw bad('Use no more than 20 images in one post.','body');
 const empty=!text&&!docToBlocks(doc,()=>null).length&&!images.length;
 return empty?{body:null,bodyDoc:null}:{body:text||null,bodyDoc:doc as unknown as Record<string,unknown>};
}
export const newsroomBodyImages=(doc:unknown)=>[...new Set(docMediaRefs(doc as RichNode|null).map(ref=>ref.id))];
/** Public blocks resolve public images only, always at their current version. */
export async function newsroomBodyBlocks(doc:unknown):Promise<Block[]|null>{
 if(!doc)return null;
 const media=await mediaLookup(newsroomBodyImages(doc));
 return sanitizeBlocks(docToBlocks(doc as RichNode,id=>media(id),[]));
}
/** The editorial view also shows pictures that are still private, through the newsroom route. */
export async function newsroomBodyPreview(doc:unknown):Promise<Block[]|null>{
 if(!doc)return null;
 const media=await mediaLookup(newsroomBodyImages(doc),{privateUrls:true});
 return sanitizeBlocks(docToBlocks(doc as RichNode,id=>{const image=media(id);return image&&image.url.startsWith('/api/v1/me/media/')?{...image,url:'/api/v1/admin/newsroom/media/'+id}:image;},[]));
}
