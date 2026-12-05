import Link from "next/link";
import clsx from "clsx";

export type PillTab = { label: string; href: string; active: boolean; count?: number };
/** Prototype pill tabs: one row that scrolls sideways on small screens. Each tab is a real address. */
export function PillTabs({ items, label, size = "md" }: { items: PillTab[]; label: string; size?: "sm" | "md" }) {
  return (
    <nav aria-label={label} className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 py-1">
      {items.map((it) => (
        <Link key={it.label} href={it.href} prefetch={false} scroll={false} aria-current={it.active ? "page" : undefined}
          className={clsx("shrink-0 rounded-full font-semibold inline-flex items-center gap-2 transition no-underline", size === "sm" ? "h-9 px-3.5 text-[13px]" : "h-10 px-4 text-[14px]", it.active ? "bg-brand-800 text-white shadow-lift" : "bg-white text-ink-700 shadow-soft hover:text-brand-800")}>
          {it.label}
          {it.count !== undefined && <span className={clsx("min-w-6 h-5 px-1.5 rounded-full text-[11px] grid place-items-center tabular-nums", it.active ? "bg-white/20" : "bg-canvas text-ink-500")}>{it.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
