"use client";

import { useState } from "react";
import { Modal } from "@/components/editor/RichEditor";
import type { Media } from "@/lib/api";
import { MediaDetails, MediaGrid } from "./MediaGrid";

/** Modal picker: choose or upload an image, check its alt text, then insert. */
export function MediaPicker({ onPick, onClose, title = "Choose an image" }: { onPick: (m: Media) => void; onClose: () => void; title?: string }) {
  const [sel, setSel] = useState<Media | null>(null);
  return (
    <Modal title={title} onClose={onClose} wide>
      <div className="picker">
        <MediaGrid selected={sel?.id} onSelect={setSel} />
        <aside className="picker-side">
          {sel ? <>
            <MediaDetails m={sel} onSaved={setSel} />
            <button type="button" className="btn btn-primary btn-block" onClick={() => onPick(sel)}>Use this image</button>
            {!sel.alt && <p className="small muted">Tip: add alt text first — you can’t publish without it.</p>}
          </> : <p className="muted">Select an image, or upload one.</p>}
        </aside>
      </div>
      <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button></div>
    </Modal>
  );
}
