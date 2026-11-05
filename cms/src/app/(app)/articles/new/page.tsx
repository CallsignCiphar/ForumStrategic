"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ErrorNote } from "@/components/kit";
import { Card, PageHeader } from "@/components/ui";
import { api, TOPICS } from "@/lib/api";

export default function NewArticle() {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formats,setFormats]=useState<string[]>([]),[loaded,setLoaded]=useState(false);
  useEffect(()=>{let active=true;api<{contentLabels?:{name:string}[]}>("/taxonomy").then(data=>{if(active){setFormats((data.contentLabels||[]).map(label=>label.name));setLoaded(true);}}).catch(error=>{if(active)setErr((error as Error).message);});return()=>{active=false;};},[]);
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
            <label>Content label<select name="format" required disabled={!formats.length}>{!formats.length&&<option value="">{loaded?"No active content labels":"Loading content labels…"}</option>}{formats.map(x=><option key={x}>{x}</option>)}</select></label>
            <label>Section<select name="topic" defaultValue="defence">{TOPICS.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</select></label>
          </div>
          <button className="btn btn-primary" disabled={busy||!formats.length}>{busy ? "Creating…" : "Create draft"}</button>
        </form>
      </Card>
    </>
  );
}
