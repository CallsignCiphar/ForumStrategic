import Link from "next/link";
import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Prototype list footer: "Showing a to b of T" with round page buttons. */
export function Pagination({ path, query, page, pageCount, total, shown, pageSize = 25, param = "page" }: {
  path: string; query: string; page: number; pageCount: number; total: number; shown: number; pageSize?: number; param?: string;
}) {
  if (!total) return null;
  const first = (page - 1) * pageSize + 1;
  const href = (n: number) => { const p = new URLSearchParams(query); if (n > 1) p.set(param, String(n)); else p.delete(param); const s = p.toString(); return path + (s ? "?" + s : ""); };
  const numbers = [...new Set([1, page - 1, page, page + 1, pageCount])].filter((n) => n >= 1 && n <= pageCount).sort((a, b) => a - b);
  const round = "size-9 grid place-items-center rounded-full ring-1 ring-line no-underline";
  const arrow = (n: number, label: string, Icon: typeof ChevronLeft, off: boolean) => off
    ? <span aria-disabled="true" aria-label={label} className={clsx(round, "text-ink-300")}><Icon className="size-4" aria-hidden /></span>
    : <Link prefetch={false} href={href(n)} aria-label={label} className={clsx(round, "text-ink-700 hover:bg-brand-50")}><Icon className="size-4" aria-hidden /></Link>;
  return (
    <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[13px] text-ink-500">
      <span>Showing {first} to {first + Math.max(shown, 1) - 1} of {total.toLocaleString("en-GB")}</span>
      {pageCount > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-1">
          {arrow(page - 1, "Previous page", ChevronLeft, page <= 1)}
          {numbers.map((n, i) => (
            <span key={n} className="contents">
              {i > 0 && n - numbers[i - 1] > 1 && <span aria-hidden className="px-1">…</span>}
              <Link prefetch={false} href={href(n)} aria-label={"Page " + n} aria-current={n === page ? "page" : undefined}
                className={clsx("size-9 grid place-items-center rounded-full text-[13px] font-semibold tabular-nums no-underline", n === page ? "bg-brand-800 text-white" : "ring-1 ring-line text-ink-700 hover:bg-brand-50")}>{n}</Link>
            </span>
          ))}
          {arrow(page + 1, "Next page", ChevronRight, page >= pageCount)}
        </nav>
      )}
    </div>
  );
}
