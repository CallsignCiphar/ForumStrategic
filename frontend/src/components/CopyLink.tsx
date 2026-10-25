"use client";

import {readerEvent} from "@/lib/reader-events";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, LinkIcon } from "./Icons";

export function CopyLink({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fallback = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => { if (state === "failed") { fallback.current?.focus(); fallback.current?.select(); } }, [state]);
  async function copy() {
    if (timer.current) clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");readerEvent("share_click","copy");
      timer.current = setTimeout(() => setState("idle"), 2400);
    } catch {
      setState("failed");
    }
  }
  return (
    <div className="copy-link">
      <button type="button" className="share-btn" onClick={copy} data-state={state}>
        {state === "copied" ? <CheckIcon size={16} /> : <LinkIcon size={16} />}
        <span aria-live="polite">{state === "copied" ? "Link copied" : "Copy link"}</span>
      </button>
      {state === "failed" && <label className="copy-fallback">Copy this link manually
        <input ref={fallback} readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Article link to copy" />
      </label>}
    </div>
  );
}
