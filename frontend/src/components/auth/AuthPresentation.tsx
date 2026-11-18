import clsx from "clsx";
import type { ReactNode, Ref } from "react";
import type { LucideIcon } from "lucide-react";

/* AuthTitle and IconBadge from the supplied PSF AuthShell. */
export function AuthTitle({ eyebrow, title, desc, icon, headingRef }: {
  eyebrow?: string;
  title: string;
  desc?: ReactNode;
  icon?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <div className="source-auth-title mb-7">
      {icon && <div className="mb-5">{icon}</div>}
      {eyebrow && <p className="eyebrow text-brand-600 mb-2">{eyebrow}</p>}
      <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="font-serif text-[30px] sm:text-[34px] leading-tight font-semibold tracking-[-0.02em]">{title}</h1>
      {desc && <p className="mt-2 text-[16px] text-ink-600 leading-relaxed">{desc}</p>}
    </div>
  );
}

export function IconBadge({ icon: Icon, tone = "brand" }: { icon: LucideIcon; tone?: "brand" | "danger" | "mint" | "attn" }) {
  return <span className={clsx("size-14 rounded-2xl grid place-items-center", {
    brand: "bg-brand-800 text-white shadow-lift", danger: "bg-danger-50 text-danger-700",
    mint: "bg-mint-100 text-brand-800", attn: "bg-attn-50 text-attn-700",
  }[tone])}><Icon className="size-7" aria-hidden /></span>;
}
