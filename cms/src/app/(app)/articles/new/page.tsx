"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorNote } from "@/components/kit";
import { Card, PageHeader } from "@/components/ui";
import { api, FORMATS, TOPICS } from "@/lib/api";

export default function NewArticle() {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <PageHeader eyebrow="New article" title="Start an article" sub="It's saved as a draft straight away. Nothing is public until you publish." back={{ href: "/articles", label: "Articles" }} />
      <Card>
        <form method="post" className="form" style={{ maxWidth: 620 }} onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setBusy(true); setErr(null);
          try {
            const { post } = await api<{ post: { id: string } }>("/cms/posts", { body: { title: f.get("title"), format: f.get("format"), topic: f.get("topic") } });
            router.replace(`/articles/${post.id}`);
          } catch (ex) { setErr((ex as Error).message); setBusy(false); }
        }}>
          <ErrorNote error={err} />
          <label>Headline<input name="title" required maxLength={220} autoFocus placeholder="What happened, or what's the argument?" /></label>
          <div className="grid-2">
            <label>Format<select name="format" defaultValue="News">{FORMATS.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label>Section<select name="topic" defaultValue="defence">{TOPICS.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</select></label>
          </div>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Creating…" : "Create draft"}</button>
        </form>
      </Card>
    </>
  );
}
