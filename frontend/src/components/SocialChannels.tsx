"use client";
import dynamic from 'next/dynamic';
import type {SocialChannel} from '@psf/contracts';
import {ConsentGate} from './CookieConsent';
import {socialNames} from './SocialLinks';
const ExternalSocialPost=dynamic(()=>import('./ExternalSocialPost').then(module=>module.ExternalSocialPost),{ssr:false,loading:()=> <p role="status">Loading post…</p>});
export function SocialPostFeed({channels}:{channels:SocialChannel[]}) {
  return (
    <div className="social-feed-grid">
      {channels.map(channel => (
        <ConsentGate key={channel.platform} category="social" provider={socialNames[channel.platform]}>
          <div className="social-provider-posts">
            {channel.postUrls.map(url => <ExternalSocialPost key={url} url={url} platform={channel.platform} label="PSF post" />)}
          </div>
        </ConsentGate>
      ))}
    </div>
  );
}
