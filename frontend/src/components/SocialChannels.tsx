"use client";
import dynamic from 'next/dynamic';
import type {SocialChannel} from '@psf/contracts';
import {ConsentGate} from './CookieConsent';
import {SocialCards,socialNames} from './SocialLinks';
const ExternalSocialPost=dynamic(()=>import('./ExternalSocialPost').then(module=>module.ExternalSocialPost),{ssr:false,loading:()=> <p role="status">Loading post…</p>});
export function SocialFeed({channels}:{channels:SocialChannel[]}){const feeds=channels.filter(c=>c.postUrls.length);return <>{feeds.length>0&&<div className="social-feed-grid">{feeds.map(c=><ConsentGate key={c.platform} category="social" provider={socialNames[c.platform]}><div className="social-provider-posts">{c.postUrls.map(url=><ExternalSocialPost key={url} url={url} platform={c.platform} label="PSF post"/>)}</div></ConsentGate>)}</div>}<SocialCards channels={channels.filter(c=>c.directory)}/></>;}
