"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { lockModalScroll, trapModalTab } from "@/lib/modal-focus";
import { ArrowRight, Camera, Check, GraduationCap, PenLine, X } from "lucide-react";
import { useFeatures } from "@/components/FeaturesProvider";

/* One card covers every way to contribute. Clicking it asks which account the person wants. */
export function JoinChooser({ openOnLoad, image }: { openOnLoad?: boolean; image?: { url: string } | null }) {
  const { research } = useFeatures();
  const [open, setOpen] = useState(!!openOnLoad);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const heading = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    const release = lockModalScroll();
    element.showModal();
    return () => {
      element.close();
      release();
      trigger.current?.focus({ preventScroll: true });
    };
  }, [open]);
  const tracks = [
    { k: "article", i: PenLine, t: "Write articles and reports", d: "Analysis, explainers, opinion and event reports, reviewed by our editors." },
    ...(research ? [{ k: "research", i: GraduationCap, t: "Publish research", d: "Research papers and policy briefs, reviewed by an academic and a PSF reviewer." }] : []),
    { k: "photographer", i: Camera, t: "Share photographs", d: "Your photographs of air, land and sea in our gallery, credited to you." },
  ];
  return (
    <>
      <button ref={trigger} type="button" onClick={() => setOpen(true)} className="group w-full text-left grid sm:grid-cols-[240px_1fr] rounded-[28px] overflow-hidden bg-white shadow-soft hover:shadow-lift transition hover:-translate-y-0.5">
        <span className="relative block h-44 sm:h-auto bg-brand-950">
          <Image src={image?.url || "/brand/contributor/formation-flypast.jpg"} unoptimized alt="" fill sizes="240px" className="object-cover" />
          <span className="absolute inset-0 bg-gradient-to-t from-brand-950/70 to-transparent" />
        </span>
        <span className="p-6 sm:p-7 flex flex-col">
          <span className="eyebrow text-brand-600">Become a contributor</span>
          <span className="mt-2 font-serif text-[26px] leading-tight font-semibold">Contribute to Pakistan Strategic Forum</span>
          <span className="mt-2 text-[15px] leading-relaxed text-ink-600">Write for us{research ? ", publish research " : " "}or share your photographs. One application, reviewed by our team.</span>
          <span className="mt-4 flex flex-wrap gap-2">
            {tracks.map((t) => <span key={t.k} className="h-8 px-3 rounded-full bg-mint-100 text-brand-800 text-[13px] font-semibold inline-flex items-center gap-1.5"><t.i className="size-3.5" />{t.t}</span>)}
          </span>
          <span className="mt-6 self-start h-12 px-6 rounded-full bg-brand-800 text-white font-semibold inline-flex items-center gap-2">Get started<ArrowRight className="size-4 transition group-hover:translate-x-0.5" /></span>
        </span>
      </button>

      {open && (
        <dialog ref={dialog} aria-labelledby={heading}
          className="fixed inset-0 m-0 h-full w-full max-h-none max-w-none bg-transparent p-0 backdrop:bg-transparent"
          onCancel={(event) => { event.preventDefault(); setOpen(false); }}
          onKeyDown={(event) => trapModalTab(event.currentTarget, event.nativeEvent)}>
          <div className="grid h-full place-items-end sm:place-items-center sm:p-4">
          <div className="absolute inset-0 bg-ink-900/55 animate-fade-in" onClick={() => setOpen(false)} />
          <div className="relative w-full sm:max-w-[560px] max-h-[92dvh] overflow-y-auto bg-white rounded-t-[28px] sm:rounded-[28px] shadow-pop p-6 sm:p-8 animate-fade-in pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <div className="flex items-start justify-between gap-4">
              <div><p className="eyebrow text-brand-600">Sign up</p><h2 id={heading} className="mt-1.5 font-serif text-[26px] sm:text-[28px] font-semibold leading-tight">What would you like to do?</h2></div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="size-10 shrink-0 grid place-items-center rounded-full hover:bg-canvas"><X className="size-5" /></button>
            </div>
            <p className="mt-2 text-[15px] text-ink-600">Choose the account you need. You can apply for another one later from your portal.</p>
            <ul className="mt-6 space-y-3">
              {tracks.map((t) => (
                <li key={t.k}>
                  <Link href={`/join/${t.k}`} className="group flex items-center gap-4 rounded-2xl p-4 ring-1 ring-line hover:ring-brand-400 hover:bg-brand-50 transition">
                    <span className="size-12 shrink-0 rounded-2xl bg-mint-100 text-brand-800 grid place-items-center group-hover:bg-brand-800 group-hover:text-white transition"><t.i className="size-6" /></span>
                    <span className="min-w-0 flex-1"><span className="block font-semibold text-[17px] text-ink-900">{t.t}</span><span className="block text-[14px] text-ink-600 leading-snug">{t.d}</span></span>
                    <ArrowRight className="size-5 text-brand-700 shrink-0 transition group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-5 flex items-start gap-2 text-[13px] text-ink-500"><Check className="size-4 text-brand-600 shrink-0 mt-0.5" />Every application is reviewed by our team before your account is activated.</p>
          </div>
          </div>
        </dialog>
      )}
    </>
  );
}
