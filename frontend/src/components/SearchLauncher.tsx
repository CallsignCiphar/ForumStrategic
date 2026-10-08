"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

export const SEARCH_EVENT = "psf:open-search";

export function openSearch() {
  window.dispatchEvent(new Event(SEARCH_EVENT));
}

// The dialog's code is only downloaded the first time a reader opens search.
const SearchDialog = dynamic(() => import("./SearchDialog"), { ssr: false });

export function SearchLauncher({ apiBase }: { apiBase: string }) {
  const [wanted, setWanted] = useState(false);

  useEffect(() => {
    if (wanted) return;
    const open = () => setWanted(true);
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener(SEARCH_EVENT, open);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(SEARCH_EVENT, open);
      window.removeEventListener("keydown", onKey);
    };
  }, [wanted]);

  return wanted ? <SearchDialog apiBase={apiBase} autoOpen /> : null;
}
