import type { Metadata } from "next";
import { SavedLibrary } from "@/components/research/SavedLibrary";
import { loadResearch } from "@/lib/research-load";

export const metadata: Metadata = { title: "My library", robots: { index: false } };

export default async function SavedPage() {
  const { cards, baseUrl } = await loadResearch();
  return (
    <section className="container rs-page rs-narrow" aria-labelledby="saved-h">
      <header className="rs-head">
        <p className="rs-eyebrow">My library</p>
        <h1 id="saved-h">Your saved <em>research.</em></h1>
        <p>Everything you’ve saved, ready to read, cite and export to your reference manager.</p>
      </header>
      <SavedLibrary papers={cards} baseUrl={baseUrl} />
    </section>
  );
}
