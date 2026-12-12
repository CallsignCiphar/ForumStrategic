"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FilterBar, type FilterState, type SelectDef } from "./FilterBar";

/** One dropdown choice or sort order, and the URL parameters it stands for. */
export type FilterChoice = { label: string; params: Record<string, string | string[]> };
export type FilterSelect = { key: string; label: string; options: FilterChoice[]; multi?: boolean; searchable?: boolean };

const values = (v: string | string[]) => (Array.isArray(v) ? v : [v]);
const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join("\u0000") === [...b].sort().join("\u0000");
const owned = (choices: FilterChoice[]) => [...new Set(choices.flatMap((c) => Object.keys(c.params)))];

/** The prototype filter bar, driven by the page address so server results, sharing and Back all agree. */
export function ListFilters({ search, selects = [], sorts = [], defaultSort, toggles = [], dates, count, noun }: {
  search?: { placeholder: string; param?: string; maxLength?: number };
  selects?: FilterSelect[]; sorts?: FilterChoice[]; defaultSort?: string; toggles?: { key: string; label: string; param: string }[]; dates?: { today: string; from: string; to: string };
  count?: number; noun?: string;
}) {
  const router = useRouter(), path = usePathname(), params = useSearchParams(), query = params.toString();
  const [pending, start] = useTransition();
  const searchKey = search?.param ?? "q";
  const read = (source: URLSearchParams): FilterState => {
    const sel: Record<string, string[]> = {};
    for (const s of selects) {
      sel[s.key] = s.options.filter((o) => Object.entries(o.params).every(([k, v]) =>
        s.multi ? values(v).every((x) => source.getAll(k).includes(x)) : same(source.getAll(k), values(v)),
      ) && (s.multi || owned(s.options).every((k) => k in o.params || !source.get(k)))).map((o) => o.label);
      if (!s.multi) sel[s.key] = sel[s.key].slice(0, 1);
    }
    const sort = sorts.find((c) => Object.keys(c.params).length > 0 && Object.entries(c.params).every(([k, v]) => same(source.getAll(k), values(v))))?.label ?? defaultSort ?? sorts[0]?.label ?? "";
    const tog = Object.fromEntries(toggles.map((t) => [t.key, source.get(t.param) === "true"]));
    return { q: source.get(searchKey) ?? "", sel, seg: "", tog, sort, from: dates ? source.get(dates.from) ?? undefined : undefined, to: dates ? source.get(dates.to) ?? undefined : undefined };
  };
  const [state, setState] = useState<FilterState>(() => read(new URLSearchParams(query)));
  const latest = useRef(state), timer = useRef<number | undefined>(undefined);
  // `intended` is the newest address asked for or adopted; `inFlight` holds our own updates still loading.
  const intended = useRef(query), inFlight = useRef(new Set<string>());
  latest.current = state;
  useEffect(() => {
    // Ignore the echo of our own updates; adopt address changes made elsewhere (tabs, links, Back).
    if (inFlight.current.delete(query)) { if (query === intended.current) inFlight.current.clear(); return; }
    if (query === intended.current) return;
    inFlight.current.clear(); intended.current = query; window.clearTimeout(timer.current); setState(read(new URLSearchParams(query)));
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function push(next: FilterState) {
    const p = new URLSearchParams(intended.current);
    p.delete("page");
    const q = next.q.trim();
    if (search) { if (q) p.set(searchKey, q); else p.delete(searchKey); }
    for (const s of selects) {
      for (const k of owned(s.options)) p.delete(k);
      for (const label of next.sel[s.key] ?? []) {
        for (const [k, v] of Object.entries(s.options.find((o) => o.label === label)?.params ?? {})) for (const x of values(v)) if (!p.getAll(k).includes(x)) p.append(k, x);
      }
    }
    if (sorts.length) {
      for (const k of owned(sorts)) p.delete(k);
      for (const [k, v] of Object.entries(sorts.find((c) => c.label === next.sort)?.params ?? {})) for (const x of values(v)) p.append(k, x);
    }
    for (const t of toggles) if (next.tog[t.key]) p.set(t.param, "true"); else p.delete(t.param);
    if (dates) {
      for (const [k, v] of [[dates.from, next.from], [dates.to, next.to]] as const) if (v) p.set(k, v); else p.delete(k);
    }
    const target = p.toString();
    if (target === new URLSearchParams(intended.current).toString()) return;
    intended.current = target; inFlight.current.add(target);
    start(() => router.replace(path + (target ? "?" + target : ""), { scroll: false }));
  }
  function update(next: FilterState) {
    const typing = next.q !== latest.current.q && next.q !== "";
    latest.current = next;
    setState(next);
    window.clearTimeout(timer.current);
    if (typing) timer.current = window.setTimeout(() => push(latest.current), 350);
    else push(next);
  }
  const defs: SelectDef[] = useMemo(() => selects.map((s) => ({ key: s.key, label: s.label, options: s.options.map((o) => o.label), multi: s.multi, searchable: s.searchable })), [selects]);
  return (
    <div aria-busy={pending || undefined} onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) { window.clearTimeout(timer.current); push(latest.current); } }}>
      <FilterBar state={state} setState={update} search={search?.placeholder} selects={defs} toggles={toggles} sorts={sorts.map((s) => s.label)} dates={dates ? { today: dates.today } : undefined} count={count} noun={noun} />
    </div>
  );
}
