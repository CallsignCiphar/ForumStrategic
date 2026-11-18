import clsx from "clsx";
import { Check } from "lucide-react";

/* Stepper from the supplied PSF UI revision 16142e7. */
const STEPS = ["Account", "Verify email", "About you", "Submitted"];
export function Stepper({ current, labels = STEPS, loading = false }: { current: number; labels?: readonly string[]; loading?: boolean }) {
  return (
    <ol className="flex items-center gap-2 mb-8" aria-label="Application progress">
      {labels.map((s, i) => {
        const done = !loading && i < current, now = !loading && i === current;
        return (
          <li key={s} className="flex-1 min-w-0" aria-label={s} aria-current={now ? "step" : undefined}>
            <div className={clsx("h-1.5 rounded-full", done ? "bg-brand-700" : now ? "bg-mint-500" : "bg-line")} />
            <p className={clsx("mt-2 text-[12px] sm:text-[13px] leading-[1.5] font-semibold truncate", now ? "text-brand-800" : done ? "text-ink-600" : "text-ink-400")}>
              <span className="tabular-nums inline-flex align-[-2px]">{done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}</span><span className="hidden sm:inline"> · {s}</span><span className="sm:hidden">{now ? ` ${s}` : ""}</span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
