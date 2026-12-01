import {ExternalLink} from 'lucide-react';
import type {SocialChannel,SocialPlatform} from '@psf/contracts';
export const socialNames:Record<SocialPlatform,string>={x:'X',facebook:'Facebook',instagram:'Instagram',youtube:'YouTube',linkedin:'LinkedIn',telegram:'Telegram',whatsapp:'WhatsApp Channel'};
export function SocialIcon({platform}:{platform:SocialPlatform}){return <span className="social-brand-icon" aria-hidden style={{maskImage:`url(/brand/social/${platform}.svg)`,WebkitMaskImage:`url(/brand/social/${platform}.svg)`}}/>;}
/** The prototype uses the outline brands in Lucide 0.460. See public/brand/social/LUCIDE-LICENSE. */
const outlineBrands = {
  x: <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/>,
  facebook: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>,
  instagram: <><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></>,
  youtube: <><path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/></>,
};

export function SocialGlyph({platform, className = 'size-5'}: {platform: SocialPlatform; className?: string}) {
  if (!(platform in outlineBrands)) {
    const mask = `url(/brand/social/${platform}.svg) center / contain no-repeat`;
    return <span aria-hidden="true" className={'inline-block bg-current ' + className} style={{mask, WebkitMask:mask}}/>;
  }
  return <svg aria-hidden="true" focusable="false" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {outlineBrands[platform as keyof typeof outlineBrands]}
  </svg>;
}

export function SocialLinks({channels,placement}:{channels:SocialChannel[];placement:'footer'|'utility'}) {
  const items=channels.filter(channel=>channel[placement]);
  if (!items.length) return null;
  const footer = placement === 'footer';
  return <div className={footer ? 'contents' : 'header-social-links'}>
    {items.map(channel=><a key={channel.platform} href={channel.url}
      aria-label={'PSF on ' + socialNames[channel.platform] + ' (opens in a new tab)'} target="_blank" rel="noopener noreferrer"
      className={footer ? 'size-10 grid shrink-0 place-items-center rounded-full bg-white/8 hover:bg-white/15 hover:text-white focus-visible:outline-white' : 'grid shrink-0 place-items-center rounded-full'}>
      <SocialGlyph platform={channel.platform} className={footer ? "size-[18px]" : "header-social-glyph"}/>
    </a>)}
  </div>;
}
export function SocialCards({channels}:{channels:SocialChannel[]}){return <div className="social-card-grid">{channels.map(c=><article className="social-channel-card" key={c.platform}><div className="social-channel-heading"><span className="social-channel-mark"><SocialIcon platform={c.platform}/></span><h2>{socialNames[c.platform]}</h2></div><p className="social-handle">{c.handle}</p><p>{c.description}</p>{c.followers!==null&&<p className="social-count">{c.followers.toLocaleString('en-GB')} followers</p>}<a className="btn btn-outline" href={c.url} target="_blank" rel="noopener noreferrer">Follow on {socialNames[c.platform]} <ExternalLink size={16}/></a></article>)}</div>;}
