"use client";

import {ArrowDownUp, ChevronDown, Search} from "lucide-react";
import Link from "next/link";
import type {ReactNode} from "react";
import type {PublicBrowseFeed, TaxonomyCategory, Topic} from "@psf/contracts";
import {BrowseFilters} from "@/components/BrowseFilters";
import {browseHref, hasBrowseFilters} from "@/lib/browse-params";
import "./discovery.css";

import type {DiscoveryChoice} from "./choices";

export function DiscoveryFilters({
  path, values, locked, facets, topics, categories, choices, sort, search, searchLabel,
  researchVisible, error, errorField, resetHref, count, preserveView,
}: {
  path: string; values: Record<string, string>; locked: Record<string, string>;
  facets: PublicBrowseFeed["facets"]; topics: Topic[]; categories?: TaxonomyCategory[];
  choices: DiscoveryChoice[]; sort?: DiscoveryChoice; search?: boolean; searchLabel?: string;
  researchVisible: boolean; error?: string; errorField?: string; resetHref?: string;
  count?: ReactNode; preserveView?: string;
}) {
  const active = hasBrowseFilters(values, {...locked, sort: ""});
  const preserved = {...values.sort ? {sort: values.sort} : {}, ...preserveView ? {view: preserveView} : {}};
  const reset = resetHref || browseHref(path, preserveView ? {view: preserveView} : {}, 1);
  const filterKey = JSON.stringify(Object.entries(values).filter(([key]) => key !== 'page'));

  function change(name: string, value: string) {
    const next: Record<string, string> = {...values, ...preserved};
    if (value && !(name === "sort" && value === "latest")) next[name] = value;
    else delete next[name];
    if (name === "topic") delete next.subtopic;
    if (name === "kind") {
      delete next.type;
      delete next.category;
      if (value !== "research") delete next.institution;
    }
    if (name === "range" && value !== "custom") {
      delete next.from;
      delete next.to;
    }
    window.location.assign(browseHref(path, next, 1));
  }

  return (
    <div className="card discovery-filter-bar">
      <div className="discovery-filter-controls">
        {searchLabel && (
          <form key={`query:${filterKey}`} className="discovery-filter-query" action={path + "#browse-results"} method="get" role="search" aria-label={searchLabel}>
            <Search size={16} aria-hidden />
            <input type="search" name="q" maxLength={120} aria-label={searchLabel} placeholder={searchLabel} defaultValue={values.q} />
            {Object.entries({...values, ...preserved}).filter(([key]) => !["q", "page"].includes(key)).map(([key, value]) => (
              <input type="hidden" name={key} value={value} key={key} />
            ))}
            <button type="submit" className="sr-only focus:not-sr-only">Search</button>
          </form>
        )}
        <div className="discovery-quick-filters">
          {choices.map(choice => <Picker key={choice.name} {...choice} value={values[choice.name] || ""} onChange={change} />)}
        </div>
        <BrowseFilters key={`filters:${filterKey}`} compact search={search} path={path} values={values} locked={locked} facets={facets} topics={topics}
          categories={categories} researchVisible={researchVisible} error={error} errorField={errorField} resetHref={reset} preserved={preserved} />
        {sort && <Picker {...sort} value={values.sort || sort.options[0].value} onChange={change} sort />}
      </div>
      {(!error && (count || active)) && <div className="discovery-filter-summary">
        {count && <span role="status">{count}</span>}
        {active && <Link href={reset} className="discovery-clear">Clear filters</Link>}
      </div>}
    </div>
  );
}

function Picker({name, label, options, value, onChange, sort}: DiscoveryChoice & {
  value: string; onChange: (name: string, value: string) => void; sort?: boolean;
}) {
  const fallback = name === "range" && value === "custom" ? "Custom dates" : label;
  return (
    <label className={sort ? "discovery-picker discovery-sort" : "discovery-picker"} data-active={!sort && !!value && value !== "all" || undefined}>
      {sort && <ArrowDownUp size={16} className="discovery-sort-icon" aria-hidden />}
      <span>{options.find(option => option.value === value)?.label || fallback}</span>
      <ChevronDown size={16} aria-hidden />
      <select aria-label={sort ? "Sort" : label} value={value} onChange={event => onChange(name, event.target.value)}>
        {!sort && <option value="">{label}</option>}
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        {value && !options.some(option => option.value === value) && <option value={value}>{fallback}</option>}
      </select>
    </label>
  );
}
