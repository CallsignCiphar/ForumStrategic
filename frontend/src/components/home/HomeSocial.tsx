import {ArrowUpRight} from 'lucide-react';
import type {SocialChannel} from '@psf/contracts';
import type {LinkValue} from '@psf/site-content';
import {SectionHeader} from '../ui';
import {SocialGlyph, socialNames} from '../SocialLinks';
import {SocialPostFeed} from '../SocialChannels';

/** The live PSF timeline from X. It loads only after the reader allows social media, and the handle is edited under Settings, Social channels. */
export function HomeSocial({channels, title, link}: {channels:SocialChannel[]; title:string; link?:LinkValue}) {
  const channel = channels.find(item => item.platform === 'x');
  if (!channel || !channel.url) return null;
  // A saved list of individual posts still wins; otherwise the whole account timeline is shown.
  const feed = channel.postUrls.length > 0 ? channel : {...channel, postUrls: [channel.url]};

  return (
    <section className="container-site mt-14 sm:mt-20" aria-labelledby="home-social-heading">
      <SectionHeader eyebrow="From X" headingId="home-social-heading" title={title}
        className="[overflow-wrap:anywhere]" href={link?.href} linkLabel={link?.label} showLinkLabelOnMobile />
      <div className="home-x-feed">
        <div className="home-x-head">
          <span className="size-10 shrink-0 rounded-full bg-brand-800 text-white grid place-items-center"><SocialGlyph platform="x" className="size-[18px]" /></span>
          <span className="min-w-0"><span className="block font-semibold text-ink-900">{socialNames.x}</span><span className="block text-[13px] text-ink-500 truncate">{channel.handle}</span></span>
          <a href={channel.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm ml-auto shrink-0 rounded-full">Follow<ArrowUpRight aria-hidden className="size-4" /><span className="sr-only"> on X (opens in a new tab)</span></a>
        </div>
        <SocialPostFeed channels={[feed]} />
      </div>
    </section>
  );
}

/** Round icon links to every social channel PSF has configured. */
export function HomeFollowIcons({channels}: {channels:SocialChannel[]}) {
  const items = channels.filter(channel => channel.url);
  if (!items.length) return null;
  return (
    <section className="container-site mt-12 sm:mt-16" aria-labelledby="home-follow-heading">
      <div className="home-follow">
        <h2 id="home-follow-heading" className="font-serif text-xl sm:text-2xl font-semibold text-ink-900">Follow Pakistan Strategic Forum</h2>
        <ul role="list" className="home-follow-icons">
          {items.map(channel => (
            <li key={channel.platform}>
              <a href={channel.url} target="_blank" rel="noopener noreferrer" aria-label={'PSF on ' + socialNames[channel.platform] + ' (opens in a new tab)'} title={socialNames[channel.platform]}>
                <SocialGlyph platform={channel.platform} className="size-[22px]" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
