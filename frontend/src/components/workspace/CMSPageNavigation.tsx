"use client";

const targets = [
  ["showInHeader", "Show in header", "Adds a link under About"],
  ["showInFooter", "Show in footer", "Adds a link to the About column"],
] as const;

export type PageNavigationKey = (typeof targets)[number][0];

export function CMSPageNavigation({ header, footer, onChange }: {
  header: boolean;
  footer: boolean;
  onChange: (key: PageNavigationKey, checked: boolean) => void;
}) {
  return targets.map(([key, label, hint]) => {
    const checked = key === "showInHeader" ? header : footer;
    return <div key={key} className="flex items-center justify-between gap-3 rounded-2xl bg-canvas p-3.5">
      <div><p className="font-semibold text-[14px]">{label}</p><p className="text-[12.5px] text-ink-500">{hint}</p></div>
      <button type="button" role="switch" aria-label={label} aria-checked={checked} onClick={() => onChange(key, !checked)}
        className="relative h-6 w-11 shrink-0 rounded-full bg-ink-300 transition aria-checked:bg-brand-700">
        <span aria-hidden className={"absolute top-1 size-4 rounded-full bg-white transition-all " + (checked ? "left-6" : "left-1")}/>
      </button>
    </div>;
  });
}
