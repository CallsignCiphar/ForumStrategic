import Link from "next/link";

/** Floating bar to compare the three homepage concepts. */
export function Switcher({ current }: { current: "a" | "b" | "c" | "d" }) {
  const items = [
    { id: "a", label: "A · Prestige journal" },
    { id: "b", label: "B · Strategic intelligence" },
    { id: "c", label: "C · Bold contemporary" },
    { id: "d", label: "D · The Strategic Map" },
  ] as const;
  return (
    <nav className="concept-switch" aria-label="Design concepts">
      <span className="cs-title">Design concepts</span>
      {items.map((i) => (
        <Link key={i.id} href={`/concepts/${i.id}`} aria-current={current === i.id ? "page" : undefined}>{i.label}</Link>
      ))}
      <Link href="/" className="cs-back">Current site</Link>
    </nav>
  );
}
