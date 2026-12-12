"use client";

import type { Topic } from "@psf/contracts";
import { Plus, Search, X } from "lucide-react";
import { useId, useRef, useState } from "react";

/** The supplied expertise picker uses the same canonical topic keys as the signup API. */
export function SignupExpertise({ topics, selected, onChange, disabled, error, required = true, hint }: {
  required?: boolean;
  hint?: string;
  topics: Topic[];
  selected: string[];
  onChange: (value: string[]) => void;
  disabled: boolean;
  error?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const options = topics.flatMap(topic => [
    { key: topic.slug, name: topic.name },
    ...topic.subtopics.filter(subtopic => subtopic.active !== false).map(subtopic => ({
      key: topic.slug + "/" + subtopic.slug,
      name: topic.name + " / " + subtopic.name,
    })),
  ]);
  const matching = options.filter(option => !selected.includes(option.key) &&
    option.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8);
  const showOptions = open && !disabled && selected.length < 5 && matching.length > 0;

  return (
    <div className="auth-field" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={event => {
      if (event.key === "Escape" && showOptions) {
        input.current?.focus();
        setOpen(false);
      }
    }}>
      <label htmlFor={id}>Areas of expertise{required && <span aria-hidden className="text-danger-700 ml-0.5">*</span>}</label>
      <div className="relative">
        <div className="min-h-12 px-4 py-2 rounded-xl bg-white ring-1 ring-line-strong flex flex-wrap items-center gap-2 focus-within:ring-2 focus-within:ring-brand-400" onClick={() => { input.current?.focus(); setOpen(true); }}>
          {selected.map(key => {
            const name = options.find(option => option.key === key)?.name || key;
            return <span key={key} className="min-h-8 pl-3 pr-1 rounded-full bg-mint-100 text-brand-800 text-[13px] font-semibold inline-flex items-center gap-1">
              {name}
              <button type="button" aria-label={`Remove ${name}`} disabled={disabled} className="size-6 grid place-items-center rounded-full hover:bg-white" onClick={event => {
                event.stopPropagation();
                onChange(selected.filter(value => value !== key));
                requestAnimationFrame(() => input.current?.focus());
              }}><X className="size-3.5" aria-hidden /></button>
            </span>;
          })}
          <span className="flex items-center gap-2 flex-1 min-w-24">
            <Search className="size-4 text-ink-400 shrink-0" aria-hidden />
            <input ref={input} id={id} type="text" className="source-expertise-input" value={query} disabled={disabled || selected.length >= 5}
              aria-invalid={!!error || undefined} aria-describedby={id + "-hint"} aria-controls={showOptions ? id + "-options" : undefined}
              placeholder={selected.length < 5 ? "Add a topic" : "Five topics selected"} autoComplete="off"
              onFocus={() => setOpen(true)} onChange={event => { setQuery(event.target.value); setOpen(true); }}
              onKeyDown={event => {
                if (event.key === "Enter") event.preventDefault();
                if (event.key === "ArrowDown" && showOptions) {
                  event.preventDefault();
                  document.getElementById(id + "-options")?.querySelector("button")?.focus();
                }
              }} />
          </span>
        </div>
        {showOptions && (
          <ul id={id + "-options"} aria-label="Matching topics" className="absolute z-20 mt-2 left-0 right-0 max-h-64 overflow-auto rounded-2xl bg-white shadow-pop ring-1 ring-line p-1.5">
            {matching.map(option => <li key={option.key}><button type="button" onMouseDown={event => event.preventDefault()} onClick={() => {
              setQuery("");
              if (selected.length < 4) input.current?.focus();
              setOpen(false);
              onChange([...selected, option.key]);
            }} className="w-full text-left px-3 py-2.5 rounded-xl text-[15px] hover:bg-brand-50 flex items-center gap-2"><Plus className="size-4 text-brand-600 shrink-0" aria-hidden />{option.name}</button></li>)}
          </ul>
        )}
      </div>
      <small id={id + "-hint"} aria-live="polite">{error || hint || `Choose 1 to 5 topics or subtopics. ${selected.length} of 5 chosen.`}</small>
    </div>
  );
}
