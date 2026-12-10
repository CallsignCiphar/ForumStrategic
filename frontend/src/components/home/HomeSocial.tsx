import {ArrowUpRight} from 'lucide-react';
import type {SocialChannel} from '@psf/contracts';
import type {LinkValue} from '@psf/site-content';
import {SectionHeader} from '../ui';
import {SocialGlyph, socialNames} from '../SocialLinks';
import {SocialPostFeed} from '../SocialChannels';

export function HomeSocial({channels, title, link}: {channels:SocialChannel[]; title:string; link?:LinkValue}) {
  // The homepage shows only the PSF account on X. Its handle and posts are edited under Settings, Social channels.
  const channel = channels.find(item => item.platform === 'x');
  if (!channel || (!channel.directory && channel.postUrls.length === 0)) return null;

  return (
    <section className="container-site mt-14 sm:mt-20" aria-labelledby="home-social-heading">
      <SectionHeader eyebrow="Follow us on X" headingId="home-social-heading" title={title}
        className="[overflow-wrap:anywhere]" href={link?.href} linkLabel={link?.label} showLinkLabelOnMobile />
      <a href={channel.url} target="_blank" rel="noopener noreferrer" className="group card card-hover mb-5 inline-flex max-w-full items-center gap-3 p-3 pr-5 leading-normal">
        <span className="size-11 shrink-0 rounded-2xl bg-brand-800 text-white grid place-items-center"><SocialGlyph platform="x" className="size-5" /></span>
        <span className="min-w-0"><span className="block font-semibold text-ink-900">{socialNames.x}</span><span className="block text-[13px] text-ink-500 truncate">{channel.handle}</span><span className="sr-only"> (opens in a new tab)</span></span>
        <ArrowUpRight aria-hidden className="size-5 shrink-0 text-ink-300 group-hover:text-brand-700" />
      </a>
      {channel.postUrls.length > 0 && <SocialPostFeed channels={[channel]} />}
    </section>
  );
}
