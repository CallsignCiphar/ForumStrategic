import type {PublicBrowseItem} from "@psf/contracts";
import {contentHref} from "./site";
import {archivePlainText} from "../../../shared/archive-text";
const cleanExcerpt = (value: string) => archivePlainText(value).replace(/\s*\[\s*\.{3}\s*\]\s*$/, '…');
/** Only fields already approved for publication enter public discovery UI. */
export function searchResult(item:PublicBrowseItem){
 if(item.kind==="newsroom")return {key:"newsroom:"+item.newsroom.id,href:"/newsroom/"+item.newsroom.slug,title:item.newsroom.headline,summary:item.summaryText,label:"Newsroom",topic:item.newsroom.topic?.name||"",authors:"PSF Newsroom",image:item.newsroom.image,publishedAt:item.newsroom.publishedAt};
 const a=item.article;
 return {key:item.kind+":"+a.slug,href:contentHref(a),title:archivePlainText(a.title),summary:cleanExcerpt(item.research?.abstract||a.summary),label:a.publicationLabel||a.format,topic:[a.topic.name,a.topic.subtopic?.name].filter(Boolean).join(" · "),authors:(a.publicationAuthors?.length?a.publicationAuthors.map(author=>author.name):[a.author.name]).join(", "),image:a.image,publishedAt:a.publishedAt};
}
