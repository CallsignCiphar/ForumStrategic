"use client";
import { useEffect, useState } from "react";
import { AArrowDown, AArrowUp, Type } from "lucide-react";
const KEY = "psf:reading-size";
const CHANGE = "psf:reading-size-change";
const OPTIONS = [
  { value: "small", rootSize: "sm", name: "Smaller reading text", scale: ".9", Icon: AArrowDown },
  { value: "default", rootSize: "", name: "Default reading text", scale: "1", Icon: Type },
  { value: "large", rootSize: "lg", name: "Larger reading text", scale: "1.15", Icon: AArrowUp },
] as const;
/** A local reading preference; never transmitted to the server. */
export function ReaderTextSize({ compact = false }: { compact?: boolean }) {
  const [value, setValue] = useState("default");
  useEffect(() => {
    const apply = (next: string | null) => {
      const option = OPTIONS.find((o) => o.value === next) || OPTIONS[1];
      setValue(option.value);
      document.documentElement.dataset.text = option.rootSize;
      document.documentElement.style.setProperty("--reader-scale", option.scale);
    };
    // Keep the current choice when the mobile control mounts, even if writing to storage failed.
    const current = OPTIONS.find(o => o.rootSize === document.documentElement.dataset.text);
    if (current) apply(current.value);
    else {
      try { apply(localStorage.getItem(KEY)); } catch { apply(null); }
    }
    const localChange = (event: Event) => apply((event as CustomEvent<string>).detail);
    const otherTabChange = (event: StorageEvent) => { if (event.key === KEY || event.key === null) apply(event.newValue); };
    window.addEventListener(CHANGE, localChange); window.addEventListener("storage", otherTabChange);
    return () => { window.removeEventListener(CHANGE, localChange); window.removeEventListener("storage", otherTabChange); };
  }, []);
  return <div className={"inline-flex items-center rounded-full p-0.5 ring-1 "+(compact?"bg-white/8 ring-white/15":"bg-brand-50 ring-line")} role="group" aria-label="Reading text size">
    {OPTIONS.map(o => {
      const Icon = o.Icon;
      const selected = value === o.value;
      return <button type="button" key={o.value} aria-label={o.name} aria-pressed={selected} className={compact ?
        "size-7 grid place-items-center rounded-full " + (selected?"bg-white text-brand-900":"hover:bg-white/10") :
        "size-11 min-h-[44px] min-w-[44px] grid place-items-center rounded-full " + (selected?"bg-brand-800 text-white":"text-brand-800 hover:bg-brand-100")
      } onClick={() => {
        window.dispatchEvent(new CustomEvent(CHANGE, { detail: o.value }));
        try { localStorage.setItem(KEY, o.value); } catch { /* Preference still applies for this page. */ }
      }}><Icon className={o.value === "default" ? "size-3.5" : "size-4"} aria-hidden /></button>;
    })}
  </div>;
}
