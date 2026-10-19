"use client";
import { useEffect, useRef } from "react";

export function SubmissionNotice({ revised }: { revised: boolean }) {
  const notice = useRef<HTMLElement>(null);
  useEffect(() => { notice.current?.focus(); }, []);
  return <section ref={notice} tabIndex={-1} role="status" className="submission-confirmation" aria-labelledby="submission-confirmed-title">
    <h2 id="submission-confirmed-title">{revised ? "Revision submitted" : "Submitted for editorial review"}</h2>
    <p>Your saved manuscript is with the editorial team. You can follow its progress and read any feedback on this page.</p>
  </section>;
}
