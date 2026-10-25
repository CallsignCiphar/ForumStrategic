import type {ArticleDetail} from '../backend/contracts/src/index';

/** Public copy only: no HTML is returned in a search or sharing description. */
export const plainSummary=(html:string)=>html.replace(/<[^>]*>/g," ").replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(match,key:string)=>{const named:Record<string,string>={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "};if(!key.startsWith('#'))return named[key.toLowerCase()]??match;const code=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1));return code>0&&code<=0x10ffff?String.fromCodePoint(code):match;}).replace(/\s+/g," ").trim();

/** Keep editorial overrides; otherwise describe the existing public body, never invent an abstract. */
export function publicationDescription(article:Pick<ArticleDetail,'title'|'summary'|'seo'|'publication'|'blocks'>):string {
 let text=[article.seo?.description,article.publication?.abstract,article.summary].map(value=>plainSummary(value||'')).find(Boolean)||'';
 if(!text){
  const paragraphs:string[]=[];let length=0;
  for(const block of article.blocks){
   const value=['paragraph','quote','pullquote','callout'].includes(block.type)&&'text' in block?block.text:block.type==='list'?block.items.map(item=>item.text).join(' '):'';
   const plain=plainSummary(value);if(plain){paragraphs.push(plain);length+=Array.from(plain).length;if(length>=160)break;}
  }
  text=paragraphs.join(' ')||plainSummary(article.title);
 }
 const characters=Array.from(text);
 if(characters.length<=160)return text;
 const excerpt=characters.slice(0,157).join(''),boundary=excerpt.lastIndexOf(' ');
 return (boundary>=100?excerpt.slice(0,boundary):excerpt).trimEnd()+'…';
}
