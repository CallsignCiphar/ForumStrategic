'use client';
import {Search} from 'lucide-react';
import Form from 'next/form';
import {useEffect, useRef} from 'react';

export function PortalListSearch({path,query,label,placeholder,variant='review'}: {path:string;query:string;label:string;placeholder:string;variant?:'review'|'content'}) {
  const params = new URLSearchParams(query);
  const search = params.get('q') || '';
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (input.current && document.activeElement !== input.current) input.current.value = search;
  }, [search]);
  useEffect(() => {
    function restoreSearch() {
      clearTimeout(timer.current);
      if (input.current) input.current.value = new URLSearchParams(location.search).get('q') || '';
    }
    window.addEventListener('popstate',restoreSearch);
    return () => { clearTimeout(timer.current); window.removeEventListener('popstate',restoreSearch); };
  }, [path]);

  return <Form action={path} role="search" aria-label={label} replace scroll={false} className="relative min-w-0 flex-1" onSubmit={() => clearTimeout(timer.current)}>
    {[...params].filter(([key]) => !['q','page','family','view'].includes(key)).map(([key,value]) => <input key={key} type="hidden" name={key} value={value}/>)}
    <Search aria-hidden className="size-4 absolute left-4 top-1/2 -translate-y-1/2 text-ink-400"/>
    <input ref={input} type="search" name="q" defaultValue={search} maxLength={100} aria-label={label} placeholder={placeholder} className={'w-full h-11 pl-10 pr-4 rounded-full ring-1 ring-line outline-none focus:ring-2 focus:ring-brand-300 '+(variant==='content'?'sm:h-10 bg-canvas text-[15px] sm:text-sm placeholder:text-ink-400':'bg-white text-[14px]')} onChange={event => {
      const form = event.currentTarget.form;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => form?.requestSubmit(),300);
    }}/>
  </Form>;
}
