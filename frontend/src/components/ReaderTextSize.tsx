"use client";
import { useEffect, useState } from "react";
const KEY = "psf:reading-size";
const CHANGE = "psf:reading-size-change";
const OPTIONS = [{ value: "small", label: "A−", name: "Smaller reading text", scale: ".9" }, { value: "default", label: "A", name: "Default reading text", scale: "1" }, { value: "large", label: "A+", name: "Larger reading text", scale: "1.15" }];
/** A local reading preference; never transmitted to the server. */
export function ReaderTextSize() {
  const [value, setValue] = useState("default");
  useEffect(() => {
    const apply = (next: string | null) => {
      const option = OPTIONS.find((o) => o.value === next) || OPTIONS[1];
      setValue(option.value); document.documentElement.style.setProperty("--reader-scale", option.scale);
    };
    try { apply(localStorage.getItem(KEY)); } catch { /* Storage is optional. */ }
    const localChange = (event: Event) => apply((event as CustomEvent<string>).detail);
    const otherTabChange = (event: StorageEvent) => { if (event.key === KEY || event.key === null) apply(event.newValue); };
    window.addEventListener(CHANGE, localChange); window.addEventListener("storage", otherTabChange);
    return () => { window.removeEventListener(CHANGE, localChange); window.removeEventListener("storage", otherTabChange); };
  }, []);
  return <div className="text-size" role="group" aria-label="Reading text size">
    {OPTIONS.map((o) => <button type="button" key={o.value} aria-label={o.name} aria-pressed={value === o.value} onClick={() => {
      window.dispatchEvent(new CustomEvent(CHANGE, { detail: o.value }));
      try { localStorage.setItem(KEY, o.value); } catch { /* Preference still applies for this page. */ }
    }}>{o.label}</button>)}
  </div>;
}
