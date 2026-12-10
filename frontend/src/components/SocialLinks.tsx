import {ExternalLink} from 'lucide-react';
import type {SocialChannel,SocialPlatform} from '@psf/contracts';
export const socialNames:Record<SocialPlatform,string>={x:'X',facebook:'Facebook',instagram:'Instagram',youtube:'YouTube',linkedin:'LinkedIn',telegram:'Telegram',whatsapp:'WhatsApp Channel'};
export function SocialIcon({platform}:{platform:SocialPlatform}){return <span className="social-brand-icon" aria-hidden style={{maskImage:`url(/brand/social/${platform}.svg)`,WebkitMaskImage:`url(/brand/social/${platform}.svg)`}}/>;}
/** Every network uses its own official solid mark (public/brand/social), so X is the X logo and no icon is mixed in a different style. */
export function SocialGlyph({platform, className = 'size-5'}: {platform: SocialPlatform; className?: string}) {
  const mask = `url(/brand/social/${platform}.svg) center / contain no-repeat`;
  return <span aria-hidden="true" className={'inline-block shrink-0 bg-current ' + className} style={{mask, WebkitMask:mask}}/>;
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
export function SocialCards({channels}:{channels:SocialChannel[]}){
  return <ul role="list" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">{channels.map(c=><li key={c.platform} className="min-w-0">
    <a href={c.url} target="_blank" rel="noopener noreferrer" className="group card card-hover flex h-full flex-col gap-4 p-4 leading-normal sm:p-5">
      <span className="flex items-center justify-between">
        <span className="grid size-11 place-items-center rounded-2xl bg-brand-800 text-white"><SocialGlyph platform={c.platform} className="size-5"/></span>
        <ExternalLink aria-hidden className="size-4 text-ink-300 group-hover:text-brand-700"/>
      </span>
      <span className="min-w-0">
        <span className="block font-semibold text-ink-900">{socialNames[c.platform]}</span>
        <span className="block truncate text-[13px] text-ink-500">{c.handle}</span>
        {c.followers!==null&&<span className="mt-1 block text-[13px] text-ink-600">{c.followers.toLocaleString('en-GB')} followers</span>}
      </span>
      {c.description&&<span className="text-[13px] text-ink-600 [overflow-wrap:anywhere]">{c.description}</span>}
      <span className="mt-auto text-[13px] font-semibold text-brand-700 group-hover:underline">Follow on {socialNames[c.platform]}<span className="sr-only"> (opens in a new tab)</span></span>
    </a>
  </li>)}</ul>;
}
