"use client";

import dynamic from 'next/dynamic';
import {useEffect,useRef,useState,type ComponentProps} from 'react';
import type {PublicAd} from './PublicAd';

const Ad = dynamic(() => import('./PublicAd').then(module => module.PublicAd), {ssr:false});

/** Load the ad rotator at the same viewport boundary as the existing placement lookup. */
export function ArticleAd(props:ComponentProps<typeof PublicAd>) {
  const [nearViewport,setNearViewport] = useState(false);
  const slot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = slot.current;
    if (!element || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      setNearViewport(true);
      observer.disconnect();
    }, {rootMargin:'600px'});
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return nearViewport ? <Ad {...props}/> :
    <div ref={slot} className={'public-ad-slot public-ad-display-'+(props.display??'all')} data-slot={props.slotKey}/>;
}
