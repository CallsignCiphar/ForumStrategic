"use client";

import {IMAGE_RULES,imageMatchesRule,type ImageKind} from "../../../../shared/image-rules";
import { useState } from "react";
import { Modal } from "@/components/editor/RichEditor";
import type { Media } from "@/lib/api";
import { MediaDetails, MediaGrid } from "./MediaGrid";

/** Modal picker: choose or upload an image, check its alt text, then insert. */
export function MediaPicker({ onPick, onClose, kind="body", initialFile, title = "Choose an image" }: { kind?:ImageKind; initialFile?:File; onPick: (m: Media) => void; onClose: () => void; title?: string }) {
  const [sel, setSel] = useState<Media | null>(null);
  return (
    <Modal title={title} onClose={onClose} wide>
      <div className="picker">
        <MediaGrid imageKind={kind} initialFile={initialFile} selected={sel?.id} onSelect={setSel} />
        <aside className="picker-side">
          {sel ? <>
            <MediaDetails m={sel} onSaved={setSel} />
            <button type="button" className="btn btn-primary btn-block" disabled={!imageMatchesRule(sel,IMAGE_RULES[kind])} onClick={() => onPick(sel)}>Use this image</button>
            {!imageMatchesRule(sel,IMAGE_RULES[kind])&&<p role="status">Choose an image that meets the {IMAGE_RULES[kind].label.toLowerCase()} requirements.</p>}
            {!sel.alt && <p className="small muted">Tip: add alt text first — you can’t publish without it.</p>}
          </> : <p className="muted">Select an image, or upload one.</p>}
        </aside>
      </div>
      <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button></div>
    </Modal>
  );
}
