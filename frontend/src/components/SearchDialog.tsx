"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowRight, Camera, CornerDownLeft, FileText, GraduationCap, Newspaper, ScrollText, Search, Tags, UserRound, X } from "lucide-react";
import type { GalleryFeed, SearchOverlay } from "@psf/contracts";
import { trapModalTab } from "@/lib/modal-focus";
import { searchRows, searchResultsHref, type SearchScope as Scope } from "@/lib/source-search";
import { SEARCH_EVENT } from "./SearchLauncher";
import { useFeatures } from "@/components/FeaturesProvider";

const ICON = { articles: FileText, reports: ScrollText, research: GraduationCap, newsroom: Newspaper, gallery: Camera, authors: UserRound, topics: Tags };

/* Presentation from PSF prototype UI commit 16142e7, wired to live public feeds. */
type SearchState =
  | { kind: "idle" | "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; groups: SearchOverlay["groups"]; photos: GalleryFeed["items"]; partial: boolean };

export default function SearchDialog({ apiBase, autoOpen = false }: { apiBase: string; autoOpen?: boolean }) {
  const { research } = useFeatures();
  const [q, setQ] = useState("");
  const [scope, setScope] = useState<Scope>("all");
  const [cursor, setCursor] = useState(0);
  const [shown, setShown] = useState(false);
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<SearchState>({ kind: "idle" });
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const router = useRouter();

  const open = useCallback(() => {
    if (!dialog.current) return;
    if (dialog.current.open) {
      document.documentElement.classList.add("search-open");
      return;
    }
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.current.showModal();
    document.documentElement.classList.add("search-open");
    setShown(true);
    input.current?.focus();
  }, []);

  const onClose = useCallback(() => {
    if (!dialog.current?.open) return;
    dialog.current.close();
    document.documentElement.classList.remove("search-open");
    setShown(false);
    setQ("");
    setScope("all");
    setCursor(0);
    const target = opener.current;
    if (target?.isConnected && target.getClientRects().length) target.focus({ preventScroll: true });
    else document.querySelector<HTMLElement>('header button[aria-label="Search"]')?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (autoOpen) open();
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      const typing = target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"));
      if ((event.key === "k" && (event.ctrlKey || event.metaKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        open();
      }
    };
    window.addEventListener(SEARCH_EVENT, open);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(SEARCH_EVENT, open);
      window.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("search-open");
    };
  }, [autoOpen, open]);

  const scopes: { key: Scope; label: string }[] = [
    { key: "all", label: "All" }, { key: "articles", label: "Articles" }, { key: "reports", label: "Reports" },
    ...(research ? [{ key: "research" as const, label: "Research" }] : []),
    { key: "newsroom", label: "Newsroom" }, { key: "gallery", label: "Gallery" },
  ];
  const term = q.trim();
  const selectedScope = !research && scope === "research" ? "all" : scope;
  const needsPhotos = selectedScope === "all" || selectedScope === "gallery";
  const needsPublications = selectedScope !== "gallery";

  useEffect(() => {
    if (!shown || term.length < 2) {
      setState({ kind: "idle" });
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    setState({ kind: "loading" });
    const request = async <T,>(url: string): Promise<T> => {
      const response = await fetch(url, { cache: "no-store", signal });
      if (response.status === 429) throw new Error("Search limit reached. Please wait a minute before trying again.");
      if (!response.ok) throw new Error("Search couldn’t load. Please try again.");
      return response.json() as Promise<T>;
    };
    const timer = window.setTimeout(async () => {
      const input = new URLSearchParams({ q: term, mode: "overlay" });
      const gallery = new URLSearchParams({ q: term, pageSize: "8" });
      const [publications, photos] = await Promise.allSettled([
        needsPublications ? request<SearchOverlay>(apiBase + "/v1/search?" + input) : Promise.resolve(null),
        needsPhotos ? request<GalleryFeed>("/api/v1/gallery/photos?" + gallery) : Promise.resolve(null),
      ]);
      if (signal.aborted) return;
      const groups = publications.status === "fulfilled" ? publications.value?.groups : undefined;
      const galleryItems = photos.status === "fulfilled" ? photos.value?.items : undefined;
      const partial = publications.status === "rejected" || photos.status === "rejected";
      if (!groups && !galleryItems && partial) {
        const error = publications.status === "rejected" ? publications.reason : photos.status === "rejected" ? photos.reason : null;
        setState({ kind: "error", message: error instanceof Error ? error.message : "Search couldn’t load. Please try again." });
      } else {
        setState({ kind: "ready", groups: groups || [], photos: galleryItems || [], partial });
      }
    }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [apiBase, needsPhotos, needsPublications, retry, shown, term]);

  const results = useMemo(() => state.kind === "ready" ? searchRows(state.groups, state.photos, selectedScope, research) : [], [state, selectedScope, research]);
  useEffect(() => { setCursor(0); }, [term, selectedScope, results]);
  useEffect(() => { document.getElementById("sr-" + cursor)?.scrollIntoView({ block: "nearest" }); }, [cursor]);

  function go(href: string) {
    onClose();
    router.push(href);
  }
  function submit() { if (term.length >= 2) go(searchResultsHref(term, selectedScope)); }
  function changeQuery(value: string) {
    setQ(value);
    if (value.trim() !== term) setState({ kind: value.trim().length < 2 ? "idle" : "loading" });
  }
  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown" && results.length) {
      event.preventDefault();
      setCursor((i) => Math.min(i + 1, results.length - 1));
    } else if (event.key === "ArrowUp" && results.length) {
      event.preventDefault();
      setCursor((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter" && results[cursor]) {
      event.preventDefault();
      go(results[cursor].href);
    }
  }

  return (
    <dialog ref={dialog} aria-label="Search" data-public-search className="fixed inset-0 m-0 h-full w-full max-h-none max-w-none bg-transparent p-0 backdrop:bg-transparent"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onKeyDown={(event) => trapModalTab(event.currentTarget, event.nativeEvent)}>
      <div className="absolute inset-0 bg-brand-950/55 backdrop-blur-[2px] animate-fade-in" onClick={onClose} />
      <div className="relative mx-auto w-full sm:max-w-[640px] sm:px-4 sm:mt-[10vh] h-full sm:h-auto animate-fade-in">
        <div className="bg-white sm:rounded-3xl shadow-pop overflow-hidden h-full sm:h-auto flex flex-col">
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex items-center gap-3 px-4 sm:px-5 h-16 sm:h-[68px]">
            <Search className="size-5 text-brand-700 shrink-0" aria-hidden />
            <input ref={input} value={q} onChange={(e) => changeQuery(e.target.value)} onKeyDown={onKeyDown} placeholder="Search Pakistan Strategic Forum" aria-label="Search"
              role="combobox" aria-expanded={results.length > 0} aria-controls={results.length ? "search-results" : undefined} aria-activedescendant={results[cursor] ? `sr-${cursor}` : undefined}
              style={{ outline: "none" }} className="flex-1 min-w-0 h-full bg-transparent text-[17px] sm:text-lg placeholder:text-ink-400" />
            {q && <button type="button" onClick={() => { changeQuery(""); input.current?.focus(); }} aria-label="Clear search" className="size-9 grid place-items-center rounded-full text-ink-500 hover:bg-canvas hover:text-ink-900"><X className="size-4" /></button>}
            <button type="button" onClick={onClose} className="h-8 px-2.5 rounded-lg ring-1 ring-line text-xs font-semibold text-ink-500 hover:text-ink-900">Esc</button>
          </form>
          <div className="flex gap-1.5 px-4 sm:px-5 pb-3 overflow-x-auto no-scrollbar border-b border-line" role="tablist" aria-label="Search in">
            {scopes.map((s) => (
              <button key={s.key} role="tab" aria-selected={selectedScope === s.key} onClick={() => setScope(s.key)}
                className={clsx("h-8 px-3 rounded-full text-[13px] font-semibold whitespace-nowrap transition", selectedScope === s.key ? "bg-brand-800 text-white" : "text-ink-600 hover:bg-canvas hover:text-brand-800")}>{s.label}</button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto sm:max-h-[52vh]">
            {term.length < 2 ? (
              <p className="px-5 py-10 text-center text-[15px] text-ink-500">Search articles, reports, news and photos by title, author or place.</p>
            ) : state.kind === "idle" || state.kind === "loading" ? (
              <p role="status" className="px-5 py-10 text-center text-[15px] text-ink-500">Searching…</p>
            ) : state.kind === "error" ? (
              <p role="alert" className="px-5 py-10 text-center text-[15px] text-ink-500">{state.message} <button type="button" className="font-semibold text-brand-800 underline" onClick={() => setRetry((value) => value + 1)}>Retry</button></p>
            ) : results.length ? (
              <ul id="search-results" role="listbox" className="p-2">
                {results.map((r, i) => { const Icon = ICON[r.kind]; return (
                  <li key={r.href} id={`sr-${i}`} role="option" aria-selected={i === cursor}>
                    <Link href={r.href} onClick={(event) => { if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onClose(); }} onMouseEnter={() => setCursor(i)} className={clsx("group flex items-center gap-3 rounded-2xl px-3 py-2.5", i === cursor && "bg-brand-50")}>
                      <span className="size-9 shrink-0 grid place-items-center rounded-xl bg-canvas text-brand-800"><Icon className="size-[18px]" /></span>
                      <span className="min-w-0 flex-1"><span className="block font-medium text-[15px] text-ink-900 line-clamp-1">{r.title}</span><span className="block text-[13px] text-ink-500 truncate">{r.meta}</span></span>
                      <ArrowRight className={clsx("size-4 text-brand-700 shrink-0", i === cursor ? "opacity-100" : "opacity-0")} />
                    </Link>
                  </li>
                ); })}
              </ul>
            ) : state.kind === "ready" && state.partial ? null : (
              <p className="px-5 py-10 text-center text-ink-500">No matches for &ldquo;{q}&rdquo;. Try fewer words or another section.</p>
            )}
            {state.kind === "ready" && state.partial && <p role="status" className="px-5 py-4 text-center text-[15px] text-ink-500">Some search results couldn’t load. <button type="button" className="font-semibold text-brand-800 underline" onClick={() => setRetry((value) => value + 1)}>Retry</button></p>}
          </div>
          {term.length >= 2 && (
            <button onClick={submit} className="flex items-center justify-between gap-3 px-5 h-12 border-t border-line text-[14px] font-semibold text-brand-800 hover:bg-brand-50">
              <span className="truncate">See all results for &ldquo;{q}&rdquo;</span><span className="flex items-center gap-1 text-xs text-ink-500 font-medium shrink-0"><CornerDownLeft className="size-3.5" />Enter</span>
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
