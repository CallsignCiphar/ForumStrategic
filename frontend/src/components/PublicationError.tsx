"use client";

import {useEffect,useRef,useState,useTransition} from 'react';
import {ERROR_DEFAULT} from '@psf/site-content/error-default';
import type {PublicationErrorDetails} from './PublicationErrorDetails';

/** Recover immediately even if the detailed error interface cannot be downloaded. */
export function PublicationError({retry,digest}:{retry?:()=>void;digest?:string}) {
  const [details,setDetails] = useState<{View:typeof PublicationErrorDetails;focusHeading:boolean}|null>(null);
  const [actionFocused,setActionFocused] = useState(false);
  const [usedFallbackActions,setUsedFallbackActions] = useState(false);
  const [pending,startTransition] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.scrollIntoView({block:'center',behavior:'instant'});
    heading.current?.focus({preventScroll:true});
    let active = true;
    void import('./PublicationErrorDetails').then(module => {
      if (active) setDetails({View:module.PublicationErrorDetails,focusHeading:document.activeElement===heading.current});
    }).catch(() => {
      // The visible fallback remains usable during a failed asset request.
    });
    return () => {active = false;};
  }, []);

  function recover() {
    if (retry) startTransition(retry);
    else window.location.reload();
  }

  if (details && !actionFocused) {
    const Details = details.View;
    return <Details recover={recover} pending={pending} digest={digest} focusHeading={details.focusHeading&&!usedFallbackActions}/>;
  }

  const {eyebrow,title,description,primary} = ERROR_DEFAULT.fields;
  return <section className="container-site py-14 sm:py-24">
    <div className="mx-auto max-w-3xl rounded-[32px] bg-white p-8 text-center shadow-soft sm:p-14">
      <p className="eyebrow">{eyebrow}</p>
      <h1 ref={heading} tabIndex={-1} className="mt-3 font-serif text-3xl font-semibold">{title}</h1>
      <p className="mx-auto mt-3 max-w-lg text-ink-600">{description}</p>
      {digest&&<p className="public-error-reference">Error reference: {digest}</p>}
      <div className="mt-8 flex flex-wrap justify-center gap-3"
        onFocus={() => {setActionFocused(true);setUsedFallbackActions(true);}}
        onBlur={event => {if (!event.currentTarget.contains(event.relatedTarget)) setActionFocused(false);}}>
        <button type="button" className="btn btn-primary" disabled={pending} onClick={recover}>{pending?'Trying again…':'Try again'}</button>
        <a className="btn btn-outline" href={primary.href}>{primary.label}</a>
      </div>
    </div>
  </section>;
}
