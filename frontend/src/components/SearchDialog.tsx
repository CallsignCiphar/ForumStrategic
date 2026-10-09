"use client";

import type { ArticleSummary, SearchResponse } from "@psf/contracts";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ArrowRight, CloseIcon, SearchIcon } from "./Icons";

import { SEARCH_EVENT as EVENT } from "./SearchLauncher";

const SUGGESTIONS = ["Pakistan Navy", "JF-17", "Missiles", "Afghanistan", "Chawinda"];
const dateFmt = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" });

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; data: SearchResponse }
  | { kind: "error" };

export default function SearchDialog({ apiBase, autoOpen = false }: { apiBase: string; autoOpen?: boolean }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [q, setQ] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [active, setActive] = useState(-1);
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
    d.showModal();
    document.documentElement.classList.add("search-open");
    requestAnimationFrame(() => inputRef.current?.select());
  }, []);

  const close = useCallback(() => {
    const d = dialogRef.current;
    if (!d?.open) return;
    d.dataset.closing = "true";
    const done = () => {
      delete d.dataset.closing;
      d.close();
      document.documentElement.classList.remove("search-open");
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) done();
    else setTimeout(done, 160);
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
        const res = await fetch(`${apiBase}/v1/search?q=${encodeURIComponent(term)}&pageSize=6`, { signal: ctl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as SearchResponse;
        if (!ctl.signal.aborted) { setState({ kind: "done", data }); setActive(-1); }
      } catch (err) {
        if (!ctl.signal.aborted && (err as Error).name !== "AbortError") setState({ kind: "error" });
      }
    }, 160);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q, apiBase, retry]);

  const results: ArticleSummary[] = state.kind === "done" ? state.data.items : [];

  function go(href: string) {
    close();
    router.push(href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" && results.length) {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp" && results.length) {
      e.preventDefault();
      setActive((i) => i <= 0 ? results.length - 1 : i - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (results[active]) go(`/articles/${results[active].slug}`);
      else if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="search-dialog"
      aria-label="Search Pakistan Strategic Forum"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === dialogRef.current && close()}
    >
      <div className="search-panel">
        <div className="search-bar">
          <SearchIcon size={20} className="search-bar-icon" />
          <input
            ref={inputRef}
            type="search"
            className="search-field"
            placeholder="Search defence, geopolitics, history…"
            value={q}
            onChange={(e) => updateQuery(e.target.value)}
            aria-label="Search articles"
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
          <button type="button" className="icon-btn search-close" onClick={close}>
            <CloseIcon size={20} />
            <span className="sr-only">Close search</span>
          </button>
        </div>

        <div className="search-body">
          {state.kind === "idle" && (
            <div className="search-hint">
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

          {state.kind === "error" && <div className="search-empty" role="alert"><p>We couldn’t load your results. Check your connection and try again.</p><button type="button" className="btn btn-outline" onClick={() => setRetry((n) => n + 1)}>Try again</button></div>}

          {state.kind === "done" && results.length === 0 && (
            <p className="search-empty">
              No articles match “{state.data.query}”. Try a broader term, such as a service, region or platform.
            </p>
          )}

          <p className="sr-only" role="status" aria-live="polite">{state.kind === "loading" ? "Searching…" : state.kind === "done" ? `${state.data.total} results` : ""}</p>
          <ul id={listId} className="search-results" role="listbox" aria-label="Results" hidden={!results.length}>
            {results.map((a, i) => (
              <li key={a.slug} id={`${listId}-${i}`} role="option" aria-selected={i === active} className="search-result">
                <Link href={`/articles/${a.slug}`} onClick={(e) => { e.preventDefault(); go(`/articles/${a.slug}`); }} tabIndex={-1}>
                  <span className="search-thumb">
                    {a.image ? <Image src={a.image.url} alt="" width={96} height={64} sizes="96px" /> : <Image src="/brand/psf-emblem-64.png" alt="" width={32} height={32} />}
                  </span>
                  <span className="search-meta">
                    <span className="search-kicker">{a.topic.subtopic ? `${a.topic.name} · ${a.topic.subtopic.name}` : a.topic.name} · {a.format}</span>
                    <span className="search-title">{a.title}</span>
                    <span className="search-date">{dateFmt.format(new Date(a.publishedAt))} · {a.author.name}</span>
                  </span>
                  <ArrowRight className="search-go" />
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="search-actions">
        <button type="button" className="search-dismiss" onClick={close}><CloseIcon size={18} /> Close</button>
        {q.trim().length >= 2 && <button className="search-all" type="button" onClick={() => go(`/search?q=${encodeURIComponent(q.trim())}`)}>
          {state.kind === "done" ? `View all ${state.data.total} results` : "Search all articles"}<ArrowRight size={16} />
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
