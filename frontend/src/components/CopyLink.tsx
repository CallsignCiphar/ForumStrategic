"use client";

import { useState } from "react";
import { CheckIcon, LinkIcon } from "./Icons";

export function CopyLink({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2400);
  }
  return (
    <button type="button" className="share-btn" onClick={copy} data-state={state}>
      {state === "copied" ? <CheckIcon size={16} /> : <LinkIcon size={16} />}
      <span aria-live="polite">{state === "copied" ? "Link copied" : state === "failed" ? "Copy failed" : "Copy link"}</span>
    </button>
  );
}
