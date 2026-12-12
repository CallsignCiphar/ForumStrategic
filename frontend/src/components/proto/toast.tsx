"use client";
/* Prototype toast: a dark pill at the bottom of the screen. */
import { useEffect, useState } from "react";
import { CircleCheck } from "lucide-react";

export function toast(message: string) { window.dispatchEvent(new CustomEvent("psf-toast", { detail: message })); }
export function Toaster() {
  const [items, setItems] = useState<{ id: number; message: string }[]>([]);
  useEffect(() => {
    let next = 0;
    const timers: number[] = [];
    const add = (e: Event) => { const id = ++next; setItems((x) => [...x, { id, message: (e as CustomEvent<string>).detail }]); timers.push(window.setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 6000)); };
    window.addEventListener("psf-toast", add);
    return () => { window.removeEventListener("psf-toast", add); timers.forEach(window.clearTimeout); };
  }, []);
  return (
    <div role="status" aria-live="polite" className="fixed z-[90] left-1/2 -translate-x-1/2 bottom-24 lg:bottom-6 flex w-max max-w-[calc(100vw-32px)] flex-col items-center gap-2 pointer-events-none">
      {items.map((t) => <div key={t.id} className="pointer-events-auto flex items-center gap-2.5 min-h-12 py-3 pl-4 pr-5 rounded-3xl bg-ink-900 text-white text-sm font-medium shadow-pop animate-fade-in"><CircleCheck className="size-5 shrink-0 text-mint-300" aria-hidden />{t.message}</div>)}
    </div>
  );
}
