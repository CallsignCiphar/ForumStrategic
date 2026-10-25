"use client";
import {useState} from "react";
import dynamic from "next/dynamic";
import {parseEditorialEmbed,safeEditorialLink} from '../../../shared/editor-content';
import {ConsentGate} from './CookieConsent';
const YouTubePlayer=dynamic(()=>import('./VideoGallery').then(module=>module.YouTubePlayer),{ssr:false,loading:()=> <p role="status">Loading video…</p>});
const ExternalSocialPost=dynamic(()=>import('./ExternalSocialPost').then(module=>module.ExternalSocialPost),{ssr:false,loading:()=> <p role="status">Loading post…</p>});
/** No provider request or thumbnail is made before the reader's current consent. */
export function ArticleEmbed({url,title}:{url:string;title:string}){
 const [opened,setOpened]=useState(false);
 const embed=parseEditorialEmbed(url),href=embed?.url||safeEditorialLink(url);
 if(!href)return <p className="prose-embed-note">This external media is unavailable.</p>;
 return <figure className="article-embed">{title&&<figcaption>{title}</figcaption>}{embed?.provider==='youtube'&&!opened&&<button type="button" className="btn btn-outline" onClick={()=>setOpened(true)}>Load video</button>}{embed&&(embed.provider!=='youtube'||opened)&&<ConsentGate category={embed.provider==='youtube'?'video':'social'} provider={embed.provider==='youtube'?'YouTube':'X'}>{embed.provider==='youtube'?<YouTubePlayer video={{id:embed.id,title:title||'Embedded video'}}/>:<ExternalSocialPost platform="x" url={embed.url} label={title||'Post'}/>}</ConsentGate>}<a className="article-embed-link" href={href} target="_blank" rel="noopener noreferrer">{embed?.provider==='youtube'?'Watch on YouTube':embed?.provider==='x'?'View original post on X':'View original media'} ↗</a></figure>;
}
