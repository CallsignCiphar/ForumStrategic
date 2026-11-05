"use client";
import {trapModalTab} from '@/lib/modal-focus';

import type { SearchOverlay } from "@psf/contracts";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ArrowRight, CloseIcon, SearchIcon } from "./Icons";

import {recentSearches,rememberSearch,clearSearches} from "@/lib/search-history";
import { SEARCH_EVENT as EVENT } from "./SearchLauncher";

const SUGGESTIONS = ["Pakistan Navy", "JF-17", "Missiles", "Afghanistan", "Chawinda"];
const dateFmt = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; data: SearchOverlay }
  | { kind: "error"; message:string };

export default function SearchDialog({ apiBase, autoOpen = false }: { apiBase: string; autoOpen?: boolean }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLElement|null>(null);
  const listId = useId();
  const [q, setQ] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [active, setActive] = useState(-1);
  const [recent,setRecent]=useState<string[]>([]);
  const [retry, setRetry] = useState(0);

  function updateQuery(value: string) {
    if (value === q) return;
    setQ(value);
    setActive(-1);
    setState({ kind: value.trim().length >= 2 ? "loading" : "idle" });
  }

  useEffect(() => {
    if (active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);

  const open = useCallback(() => {
    const d = dialogRef.current;
    if (!d || d.open) return;
    setActive(-1);
    setRecent(recentSearches());
    opener.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    d.showModal();
    document.documentElement.classList.add("search-open");
    requestAnimationFrame(() => inputRef.current?.select());
  }, []);

  const close = useCallback(() => {
    const d = dialogRef.current;
    if (!d?.open) return;
    d.close();
    document.documentElement.classList.remove("search-open");
    const target=opener.current?.isConnected&&opener.current.getClientRects().length?opener.current:document.querySelector<HTMLElement>('.hdr button[aria-label="Search"]');
    target?.focus({preventScroll:true});
  }, []);

  useEffect(() => {
    if (autoOpen) open();
  }, [autoOpen, open]);

  // Global shortcuts: "/" or Cmd/Ctrl+K.
  useEffect(() => {
    const onOpen = () => open();
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener(EVENT, onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(EVENT, onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Debounced live search against the API.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setState({ kind: "idle" });
      return;
    }
    const ctl = new AbortController();
    setState({ kind: "loading" });
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${apiBase}/v1/search?mode=overlay&q=${encodeURIComponent(term)}`, { signal: ctl.signal, cache:"no-store" });
        if (!res.ok) throw new Error(res.status===429?"Search limit reached. Please wait a minute before trying again.":"We couldn’t load your results. Check your connection and try again.");
        const data = (await res.json()) as SearchOverlay;
        if (!ctl.signal.aborted) { setState({ kind: "done", data }); setActive(-1); }
      } catch (err) {
        if (!ctl.signal.aborted && (err as Error).name !== "AbortError") setState({ kind: "error",message:(err as Error).message.startsWith("Search limit reached")?(err as Error).message:"We couldn’t load your results. Check your connection and try again." });
      }
    }, 200);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q, apiBase, retry]);

  const results = state.kind === "done" ? state.data.groups.flatMap(group=>group.items) : [];

  function go(href: string) {
    rememberSearch(q);
    close();
    router.push(href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();return;}
    if (e.key === "ArrowDown" && results.length) {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp" && results.length) {
      e.preventDefault();
      setActive((i) => i <= 0 ? results.length - 1 : i - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (results[active]) go(results[active].href);
      else if (q.trim().length>=2) go(`/search?q=${encodeURIComponent(q.trim())}`);
    }
  }

  return (
    <dialog onKeyDown={e=>trapModalTab(e.currentTarget,e.nativeEvent)}
      ref={dialogRef}
      className="search-dialog"
      aria-label="Search Pakistan Strategic Forum"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClose={()=>document.documentElement.classList.remove("search-open")}
      onClick={(e) => e.target === dialogRef.current && close()}
    >
      <div className="search-panel">
        <div className="search-bar">
          <SearchIcon size={20} className="search-bar-icon" />
          <input
            ref={inputRef}
            type="search"
            className="search-field"
            placeholder="Search articles, reports, research, newsroom"
            value={q}
            onChange={(e) => updateQuery(e.target.value)}
            aria-label="Search PSF"
            maxLength={120}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={listId}
            aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {state.kind === "loading" && <span className="spinner" aria-hidden="true" />}
          {q&&<button type="button" className="search-clear" aria-label="Clear search" onClick={()=>{updateQuery('');setRecent(recentSearches());inputRef.current?.focus();}}>Clear</button>}
          <button type="button" className="icon-btn search-close" onClick={close}>
            <CloseIcon size={20} />
            <span className="sr-only">Close search</span>
          </button>
        </div>

        <div className="search-body">
          {state.kind === "idle" && (
            <div className="search-hint">
              {recent.length>0&&<div className="search-recent"><div className="search-group-heading"><h2>Recent searches</h2><button type="button" onClick={()=>{clearSearches();setRecent([]);inputRef.current?.focus();}}>Clear history</button></div><ul role="list">{recent.map(term=><li key={term}><button type="button" onClick={()=>{updateQuery(term);inputRef.current?.focus();}}>{term}<ArrowRight size={16}/></button></li>)}</ul></div>}
              <p className="search-hint-title">Try searching for</p>
              <ul className="chips" role="list">
                {SUGGESTIONS.map((s) => (
                  <li key={s}>
                    <button type="button" className="chip" onClick={() => { updateQuery(s); inputRef.current?.focus(); }}>{s}</button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {state.kind === "error" && <div className="search-empty" role="alert"><p>{state.message}</p><button type="button" className="btn btn-outline" onClick={() => {setRetry((n) => n + 1);inputRef.current?.focus();}}>Try again</button></div>}

          {state.kind === "done" && results.length === 0 && (
            <p className="search-empty">
              No results match “{state.data.query}”. Try a broader term, such as a service, region or platform.
            </p>
          )}

          <p className="sr-only" role="status" aria-live="polite">{state.kind === "loading" ? "Searching…" : state.kind === "done" ? `${state.data.total} results` : ""}</p>
          <ul id={listId} className="search-results" role="listbox" aria-label="Results" hidden={!results.length}>
            {state.kind==='done'&&state.data.groups.map(group=><li key={group.kind} role="group" aria-labelledby={listId+'-'+group.kind}><div className="search-group-heading" id={listId+'-'+group.kind}><span>{group.label}</span><span>{group.total}</span></div><ul role="presentation">{group.items.map(a=>{const i=results.findIndex(result=>result.key===a.key);return <li key={a.key} id={`${listId}-${i}`} role="option" aria-selected={i===active} className="search-result"><Link href={a.href} prefetch={false} onClick={e=>{e.preventDefault();go(a.href);}} tabIndex={-1}>
             <span className="search-thumb">{a.image?<Image src={a.image.url} alt="" width={96} height={64} sizes="72px"/>:<Image src="/brand/psf-emblem-64.png" alt="" width={32} height={32}/>}</span>
             <span className="search-meta">{a.label&&<span className="search-kicker">{a.label}</span>}<span className="search-title">{a.title}</span><span className="search-date">{a.publishedAt&&<>{dateFmt.format(new Date(a.publishedAt))} · </>}{a.description}</span></span><ArrowRight className="search-go"/>
            </Link></li>;})}</ul></li>)}
          </ul>
        </div>

        <div className="search-actions">
        <button type="button" className="search-dismiss" onClick={close}><CloseIcon size={18} /> Close</button>
        {q.trim().length >= 2 && <button className="search-all" type="button" onClick={() => go(`/search?q=${encodeURIComponent(q.trim())}`)}>
          {state.kind === "done" ? `See all ${state.data.publicationTotal} publications` : "Search all publications"}<ArrowRight size={16} />
        </button>}
        </div>
        <div className="search-foot" aria-hidden="true">
          <span><kbd className="kbd">↑</kbd><kbd className="kbd">↓</kbd> to navigate</span>
          <span><kbd className="kbd">↵</kbd> to open</span>
          <span><kbd className="kbd">esc</kbd> to close</span>
          {state.kind === "done" && state.data.total > 0 && <span className="search-count">{state.data.total} result{state.data.total === 1 ? "" : "s"}</span>}
        </div>
      </div>
    </dialog>
  );
}
