"use client";
/* Three-dot action menu, ported from the prototype (components/dash/RowActions.tsx). */
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { MoreHorizontal, type LucideIcon } from "lucide-react";

export type RowMenuItem = { label: string; icon?: LucideIcon; href?: string; run?: (trigger: HTMLButtonElement) => void; danger?: boolean; note?: boolean };

export function RowMenu({ title, items, disabled, onOpen }: { title: string; items: RowMenuItem[]; disabled?: boolean; onOpen?: () => void }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null);
  const btn = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open || !btn.current) { setPos(null); return; }
    const r = btn.current.getBoundingClientRect();
    const needed = items.length * 40 + 24;
    const up = window.innerHeight - r.bottom < needed && r.top > window.innerHeight - r.bottom;
    setPos({ top: up ? r.top : r.bottom + 6, left: Math.max(8, Math.min(r.right - 232, window.innerWidth - 240)), up });
  }, [open, items.length]);
  useEffect(() => { if (pos) menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true }); }, [pos]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!menu.current?.contains(e.target as Node)) setOpen(false); };
    const down = (e: MouseEvent) => { if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Tab") { if (e.key === "Escape") e.preventDefault(); setOpen(false); btn.current?.focus(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const list = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
      const at = list.indexOf(document.activeElement as HTMLElement);
      list[(at + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length]?.focus();
    };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key); window.addEventListener("scroll", away, true); window.addEventListener("resize", away);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); window.removeEventListener("scroll", away, true); window.removeEventListener("resize", away); };
  }, [open]);
  return (
    <>
      <button ref={btn} type="button" disabled={disabled || !items.length} onClick={(e) => { e.stopPropagation(); if (!open) onOpen?.(); setOpen(!open); }} aria-haspopup="menu" aria-expanded={open} aria-label={`Actions for ${title}`}
        className={clsx("size-11 md:size-9 grid place-items-center rounded-full transition disabled:opacity-40", open ? "bg-brand-800 text-white" : "text-ink-500 hover:bg-canvas hover:text-ink-900 ring-1 ring-transparent hover:ring-line")}>
        <MoreHorizontal className="size-5" aria-hidden />
      </button>
      {open && pos && createPortal(
        <div ref={menu} role="menu" aria-label={`Actions for ${title}`} onClick={(e) => e.stopPropagation()} style={{ top: pos.top, left: pos.left, transform: pos.up ? "translateY(calc(-100% - 6px))" : undefined }}
          className="fixed z-[75] w-[232px] max-h-[70vh] overflow-y-auto rounded-2xl bg-white shadow-pop ring-1 ring-line p-1.5 animate-fade-in text-left">
          {items.map((it) => {
            const cls = clsx("w-full flex items-center gap-2.5 h-10 px-3 rounded-xl text-[14px] font-medium no-underline text-left", it.danger ? "text-danger-700 hover:bg-danger-50 focus-visible:bg-danger-50" : "text-ink-800 hover:bg-brand-50 hover:text-brand-800 focus-visible:bg-brand-50");
            const inner = <>{it.icon && <it.icon className="size-4 shrink-0" aria-hidden />}<span className="truncate">{it.label}</span></>;
            if (it.note) return <p key={it.label} role="status" className="m-0 px-3 py-2 text-[13px] text-ink-500">{it.label}</p>;
            return it.href
              ? <Link key={it.label} role="menuitem" prefetch={false} href={it.href} className={cls} onClick={() => setOpen(false)}>{inner}</Link>
              : <button key={it.label} role="menuitem" type="button" className={cls} onClick={() => { setOpen(false); const trigger = btn.current!; trigger.focus(); it.run?.(trigger); }}>{inner}</button>;
          })}
        </div>,
        document.body,
      )}
    </>
  );
}
