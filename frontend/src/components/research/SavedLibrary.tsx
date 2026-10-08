"use client";

import Link from "next/link";
import { cite, type PaperCard } from "@/lib/research";
import { download } from "./CiteButton";
import { SaveButton } from "./SaveButton";
import { useSaved } from "./useSaved";
import { rPath, researchAbs } from "@/lib/site";

/** Reader's saved papers, with one-click export of every citation. */
export function SavedLibrary({ papers, baseUrl }: { papers: PaperCard[]; baseUrl: string }) {
  const { saved } = useSaved();
  const list = saved.map((s) => papers.find((p) => p.slug === s)).filter((p): p is PaperCard => !!p);
  const exportAll = (style: "BibTeX" | "RIS") =>
    download(`psf-research-library.${style === "RIS" ? "ris" : "bib"}`,
      list.map((p) => cite({ title: p.title, authors: p.authors.map((a) => a.name), year: p.year, doi: p.doi, url: researchAbs(baseUrl, `/papers/${p.slug}`), issue: p.issue.label }, style)).join("\n\n"));

  if (!list.length) {
    return (
      <div className="rs-empty">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4V3Z" /></svg>
        <h2>Your library is empty</h2>
        <p>Save papers while you browse and they’ll collect here, ready to cite and export to Zotero, Mendeley or EndNote.</p>
        <Link href={rPath("/library")} className="btn btn-primary">Browse the library</Link>
      </div>
    );
  }
  return (
    <div className="rs-saved">
      <div className="rs-saved-bar">
        <p><strong>{list.length}</strong> saved {list.length === 1 ? "paper" : "papers"}</p>
        <div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => exportAll("BibTeX")}>Export BibTeX</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => exportAll("RIS")}>Export RIS</button>
        </div>
      </div>
      <ol role="list" className="rs-saved-list">
        {list.map((p) => (
          <li key={p.slug}>
            <div>
              <span className={`rs-type t-${p.type.split(" ")[0].toLowerCase()}`}>{p.type}</span>
              <h3><Link href={rPath(`/papers/${p.slug}`)}>{p.title}</Link></h3>
              <p>{p.authors.map((a) => a.name).join(", ")} · {p.year} · DOI {p.doi}</p>
            </div>
            <SaveButton slug={p.slug} title={p.title} />
          </li>
        ))}
      </ol>
      <p className="rs-note">Saved in this browser. When reader accounts launch, your library will sync across devices.</p>
    </div>
  );
}
