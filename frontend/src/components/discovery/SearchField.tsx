"use client";

import {Search, X} from "lucide-react";
import {useRef, useState} from "react";

export function SearchField({values, research, invalid}: {
  values: Record<string, string>; research: boolean; invalid: boolean;
}) {
  const [query, setQuery] = useState(values.q || "");
  const input = useRef<HTMLInputElement>(null);
  return (
    <form className="relative discovery-search-field" action="/search#browse-results" method="get" role="search">
      <label htmlFor="search-query" className="sr-only">Search Pakistan Strategic Forum</label>
      <Search className="size-6 absolute left-5 top-1/2 -translate-y-1/2 text-brand-700" aria-hidden />
      <input ref={input} id="search-query" name="q" type="search" value={query} onChange={event => setQuery(event.target.value)}
        maxLength={120} autoComplete="off" aria-invalid={invalid || undefined} aria-describedby={invalid ? "search-error" : undefined}
        placeholder={research ? "Search articles, reports, research and news" : "Search articles, reports and news"}
        className={`w-full h-16 pl-14 rounded-2xl bg-white shadow-lift ring-1 ring-line text-lg outline-none focus:ring-2 focus:ring-brand-400 ${query ? "pr-36" : "pr-28"}`} />
      {query && <button type="button" onClick={() => {setQuery(""); input.current?.focus();}} aria-label="Clear search"
        className="absolute right-24 top-1/2 -translate-y-1/2 size-10 grid place-items-center rounded-full hover:bg-canvas"><X className="size-5" aria-hidden /></button>}
      <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 h-12 px-5 rounded-xl bg-brand-800 text-white font-semibold">Search</button>
      {Object.entries(values).filter(([name]) => name !== "q" && name !== "page").map(([name, value]) => <input name={name} value={value} key={name} type="hidden" />)}
    </form>
  );
}
