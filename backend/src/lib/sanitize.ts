import type { Block } from '@psf/contracts';
import { resolveLegacyLink } from './content';
import { safeEditorialLink } from '../../../shared/editor-content';
const ALLOWED = new Set(['a', 'strong', 'b', 'em', 'i', 'u', 's', 'br', 'sup', 'sub', 'code', 'mark']);
const escape = (value:string) => value.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
/** Rebuild inline markup from an allow-list. No event handlers, styles or provider HTML survive. */
export function sanitizeInline(html:string):string {
 return html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|iframe|object|embed|noscript)[\s\S]*?<\/\1>/gi,'').replace(/<\/?([a-z0-9]+)([^>]*)>/gi,(tag,name:string,attrs:string)=>{
  const n=name.toLowerCase();if(!ALLOWED.has(n))return '';if(tag.startsWith('</'))return `</${n}>`;if(n!=='a')return `<${n}>`;
  const attr=(key:string)=>{const m=attrs.match(new RegExp('\\s'+key+'\\s*=\\s*"([^"\\r\\n]*)"','i'))||attrs.match(new RegExp("\\s"+key+"\\s*=\\s*'([^'\\r\\n]*)'",'i'));return m?m[1].replace(/&amp;/g,'&'):'';};
  const raw=safeEditorialLink(attr('href'));if(!raw)return '<a>';
  const href=safeEditorialLink(resolveLegacyLink(raw));if(!href)return '<a>';
  const external=/^https?:/i.test(href),blank=attr('target')==='_blank',id=attr('id');
  const citation=/^citation-[0-9a-f-]{36}(?:-[1-9][0-9]*)?$/i.test(id)?` id="${id}"`:'';
  const label=/^Reference [1-9][0-9]{0,2}$/.test(attr('aria-label'))?` aria-label="${attr('aria-label')}"`:'';
  return `<a href="${escape(href)}"${citation}${label}${blank?' target="_blank"':''}${external||blank?' rel="noopener noreferrer'+(external?' nofollow':'')+'"':''}>`;
 });
}
export function sanitizeBlocks(blocks:Block[]):Block[]{return blocks.map(b=>{
 if(b.type==='paragraph'||b.type==='quote'||b.type==='pullquote'||b.type==='callout')return{...b,html:sanitizeInline(b.html)};
 if(b.type==='heading'&&b.html)return{...b,html:sanitizeInline(b.html)};
 if(b.type==='table')return{...b,rows:b.rows.map(row=>row.map(c=>({...c,...c.html?{html:sanitizeInline(c.html)}:{}})))};
 if(b.type==='list')return{...b,items:b.items.map(i=>({...i,html:sanitizeInline(i.html)}))};
 if(b.type==='references')return{...b,items:b.items.map(r=>({...r,url:r.url&&safeEditorialLink(r.url)||undefined}))};
 return b;
});}
export function stripTags(html:string):string{return html.replace(/<[^>]+>/g,'');}
