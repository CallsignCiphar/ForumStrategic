import {ArrowUpRight} from 'lucide-react';
import type {SocialChannel} from '@psf/contracts';
import type {LinkValue} from '@psf/site-content';
import {SectionHeader} from '../ui';
import {SocialGlyph, socialNames} from '../SocialLinks';
import {SocialPostFeed} from '../SocialChannels';

export function HomeSocial({channels, title, link}: {channels:SocialChannel[]; title:string; link?:LinkValue}) {
  const directory = channels.filter(channel => channel.directory);
  const feeds = channels.filter(channel => channel.postUrls.length > 0);
  if (!directory.length && !feeds.length) return null;

  return (
    <section className="container-site mt-14 sm:mt-20" aria-labelledby="home-social-heading">
      <SectionHeader eyebrow="Stay in touch" headingId="home-social-heading" title={title}
        className="[overflow-wrap:anywhere]" href={link?.href} linkLabel={link?.label} showLinkLabelOnMobile />
      {directory.length > 0 && (
        <ul role="list" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {directory.map(channel => (
            <li key={channel.platform} className="min-w-0">
              <a href={channel.url} target="_blank" rel="noopener noreferrer"
                className="group card card-hover p-4 sm:p-5 flex flex-col gap-4 h-full leading-normal">
                <span className="flex items-center justify-between">
                  <span className="size-11 rounded-2xl bg-brand-800 text-white grid place-items-center">
                    <SocialGlyph platform={channel.platform} className="size-5" />
                  </span>
                  <ArrowUpRight aria-hidden className="size-5 text-ink-300 group-hover:text-brand-700" />
                </span>
                <span>
                  <span className="block font-semibold text-ink-900">{socialNames[channel.platform]}</span>
                  <span className="block text-[13px] text-ink-500 truncate">{channel.handle}</span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {feeds.length > 0 && <div className={directory.length ? 'mt-6' : undefined}><SocialPostFeed channels={feeds} /></div>}
    </section>
  );
}
