import type {PublicDiscovery,DiscoveryItem} from '@psf/contracts';
import {api} from './api';
import {siteUrl,indexingAllowed} from './site';
import {escapeXml as esc} from './format';
const XML='<?xml version="1.0" encoding="UTF-8"?>\n';
const kinds=['articles','reports','research','newsroom','topics','authors','pages','news'] as const;
type Entry={path:string;modifiedAt?:string|null;image?:string|null;news?:DiscoveryItem};
function groups(data:PublicDiscovery){
 const result=Object.fromEntries(kinds.map(k=>[k,[]])) as unknown as Record<typeof kinds[number],Entry[]>;
 for(const item of data.items){result[item.kind==='article'?'articles':item.kind==='report'?'reports':item.kind].push(item);if(!item.retracted&&['article','newsroom'].includes(item.kind)&&Date.parse(item.publishedAt)>Date.now()-48*3600000&&Date.parse(item.publishedAt)<=Date.now())result.news.push({...item,news:item});}
 result.topics=data.topics.map(path=>({path}));result.authors=data.authors.map(path=>({path}));result.pages=data.pages;return result;
}
function shards(data:PublicDiscovery){const all=groups(data);return kinds.flatMap(kind=>{const entries=all[kind],size=kind==='news'?1000:45000;return Array.from({length:Math.max(1,Math.ceil(entries.length/size))},(_,i)=>({file:kind+(i?'-'+(i+1):'')+'.xml',entries:entries.slice(i*size,(i+1)*size)}));});}
export function discoveryResponse(xml:string,type='application/xml'){return new Response(XML+xml,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...!indexingAllowed()?{'X-Robots-Tag':'noindex, nofollow'}:{}}});}
export async function sitemapIndex(){const data=await api.discovery();return discoveryResponse('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+shards(data).map(s=>'<sitemap><loc>'+esc(siteUrl('/sitemaps/'+s.file))+'</loc></sitemap>').join('')+'</sitemapindex>');}
export async function sitemapPart(file:string){if(!/^(articles|reports|research|newsroom|topics|authors|pages|news)(?:-(?:[2-9]|[1-9]\d+))?\.xml$/.test(file))return new Response('Not found',{status:404});const data=await api.discovery(),part=shards(data).find(s=>s.file===file);if(!part)return new Response('Not found',{status:404});return discoveryResponse('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">'+part.entries.map(e=>'<url><loc>'+esc(siteUrl(e.path))+'</loc>'+(e.modifiedAt?'<lastmod>'+esc(e.modifiedAt)+'</lastmod>':'')+(e.image?'<image:image><image:loc>'+esc(new URL(e.image,siteUrl('/')).href)+'</image:loc></image:image>':'')+(e.news?'<news:news><news:publication><news:name>'+esc(data.name)+'</news:name><news:language>en</news:language></news:publication><news:publication_date>'+esc(e.news.publishedAt)+'</news:publication_date><news:title>'+esc(e.news.title)+'</news:title></news:news>':'')+'</url>').join('')+'</urlset>');}
export async function rssFeed(topic?:string,self='/rss.xml'){
 const data=await api.discovery(),selected=topic?data.topicFeeds.find(t=>t.slug===topic):null;
 if(topic&&!selected)return new Response('Topic feed not found',{status:404});
 const items=data.items.filter(a=>!a.retracted&&(!topic||a.topic===topic)).slice(0,30),title=data.name+(selected?' — '+selected.name:''),path=selected?'/topics/'+selected.slug:'/';
 return discoveryResponse('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>'+esc(title)+'</title><link>'+esc(siteUrl(path))+'</link><description>'+esc(selected?.description||data.description)+'</description><language>en-gb</language><atom:link href="'+esc(siteUrl(self))+'" rel="self" type="application/rss+xml"/>'+items.map(a=>'<item><title>'+esc(a.title)+'</title><link>'+esc(siteUrl(a.path))+'</link><guid isPermaLink="true">'+esc(siteUrl(a.path))+'</guid><pubDate>'+new Date(a.publishedAt).toUTCString()+'</pubDate><dc:creator>'+esc(a.author)+'</dc:creator>'+(a.topicName?'<category>'+esc(a.topicName)+'</category>':'')+'<description>'+esc(a.summary)+'</description></item>').join('')+'</channel></rss>','application/rss+xml');
}
