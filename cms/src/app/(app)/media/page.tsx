"use client";

import { useState } from "react";
import { MediaDetails, MediaGrid } from "@/components/media/MediaGrid";
import { Card, PageHeader } from "@/components/ui";
import type { Media } from "@/lib/api";

export default function MediaLibrary() {
  const [sel, setSel] = useState<Media | null>(null);
  const [key, setKey] = useState(0);
  return (
    <>
      <PageHeader eyebrow="Content" title="Media library" sub="Every image used on the site. Uploads are resized and stripped of location and camera data automatically." />
      <div className="media-page">
        <Card><MediaGrid key={key} selected={sel?.id} onSelect={setSel} /></Card>
        <Card title={sel ? "Image details" : "Details"}>
          {sel ? <MediaDetails m={sel} onSaved={(m) => { setSel(m); setKey((k) => k + 1); }} onDeleted={() => { setSel(null); setKey((k) => k + 1); }} /> : <p className="muted">Select an image to edit its alt text, caption and credit.</p>}
        </Card>
      </div>
    </>
  );
}
