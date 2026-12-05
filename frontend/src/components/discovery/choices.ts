import type {FilterSelect} from "@/components/proto/ListFilters";
import {chosen} from "@/lib/browse-params";

type Option = {value: string; label: string};

/** A dropdown whose choices come from the server. Chosen values stay listed even when they no longer match anything. */
export function multiSelect(key: string, label: string, options: Option[], values: Record<string, string>, extra: {searchable?: boolean} = {}): FilterSelect {
  const missing = chosen(values[key]).filter(value => !options.some(option => option.value === value)).map(value => ({value, label: value}));
  return {key, label, multi: true, ...extra, options: [...options, ...missing].map(option => ({label: option.label, params: {[key]: option.value}}))};
}

export function dateSelect(label: string, options: [string, string][]): FilterSelect {
  return {key: "range", label, options: options.map(([value, name]) => ({label: name, params: {range: value}}))};
}

/** Articles link to an exact tag; show it as a removable choice while it is applied. */
export function tagSelect(values: Record<string, string>): FilterSelect[] {
  return values.tag ? [{key: "tag", label: "Tag", options: [{label: values.tag, params: {tag: values.tag}}]}] : [];
}

export const kindOptions = (research: boolean, newsroom = true): Option[] => [
  {value: "article", label: "Articles"}, {value: "report", label: "Reports"},
  ...research ? [{value: "research", label: "Research"}] : [],
  ...newsroom ? [{value: "newsroom", label: "Newsroom"}] : [],
];
