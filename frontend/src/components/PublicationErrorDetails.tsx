"use client";

import {useEffect,useRef,useState} from 'react';
import {ERROR_DEFAULT} from '@psf/site-content/error-default';
import {RefreshCw} from 'lucide-react';
import {FailureCard} from './FailureCard';
import {btn} from './ui';

export function PublicationErrorDetails({recover,pending,digest,focusHeading}:{recover:()=>void;pending:boolean;digest?:string;focusHeading:boolean}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusHeading) {
      heading.current?.scrollIntoView({block:'center',behavior:'instant'});
      heading.current?.focus({preventScroll:true});
    }
  }, [focusHeading]);
  const [copy,setCopy] = useState(ERROR_DEFAULT.fields);
  useEffect(() => {
    const abort = new AbortController();
    void fetch('/api/v1/pages/server-error',{cache:'no-store',signal:abort.signal}).then(r=>r.ok?r.json():null).then(value=>{if(!abort.signal.aborted&&value?.key==='server-error'&&value.content?.fields)setCopy(value.content.fields);}).catch(()=>{});
    return () => abort.abort();
  }, []);
  return <FailureCard code="500" eyebrow={copy.eyebrow} title={copy.title} description={copy.description} primary={copy.primary} secondary={copy.secondary} headingRef={heading}
    retry={<button type="button" className={btn('primary','lg')} disabled={pending} onClick={recover}><RefreshCw className="size-4" aria-hidden/>{pending?'Trying again…':'Try again'}</button>}>
    {digest&&<p className="public-error-reference">Error reference: {digest}</p>}
  </FailureCard>;
}
