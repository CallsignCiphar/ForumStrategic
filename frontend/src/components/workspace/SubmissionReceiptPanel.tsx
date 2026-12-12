import {CircleCheck} from 'lucide-react';
import type {ReactNode, Ref} from 'react';

/* Receipt layout from the supplied portal's Submitted page. */
export function SubmissionReceiptPanel({ title, description, reference, steps, actions, headingRef, children }: {
  title: string;
  description: ReactNode;
  reference?: string;
  steps: {title: string; description: string}[];
  actions: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
  children?: ReactNode;
}) {
  return <section className="max-w-2xl mx-auto bg-white rounded-[32px] shadow-soft p-6 sm:p-10 text-center" aria-labelledby="submission-received-heading">
    <span className="mx-auto size-20 rounded-full bg-mint-100 text-brand-700 grid place-items-center ring-8 ring-mint-100/50" aria-hidden><CircleCheck className="size-10" /></span>
    <h1 className="mt-6 font-serif text-[30px] sm:text-[36px] font-semibold leading-tight" style={{outline:'none'}} id="submission-received-heading" ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</h1>
    <p className="mt-3 text-ink-600 text-[16px] leading-relaxed">{description}</p>
    {reference&&<p className="mt-4 inline-flex min-h-10 px-4 rounded-full bg-canvas font-mono font-semibold items-center justify-center wrap-anywhere">Reference {reference}</p>}
    <h2 className="mt-8 eyebrow text-ink-600 text-left">What happens next</h2>
    <ol className="mt-3 space-y-3 text-left">{steps.map((step,index) => <li key={step.title} className="flex gap-4 rounded-2xl bg-canvas p-4">
      <span className="size-9 rounded-full bg-brand-800 text-white grid place-items-center font-bold text-sm shrink-0" aria-hidden>{index+1}</span>
      <span className="min-w-0"><span className="block font-semibold">{step.title}</span><span className="block text-[14px] text-ink-600">{step.description}</span></span>
    </li>)}</ol>
    {children}
    <div className="mt-8 flex flex-col sm:flex-row sm:flex-wrap gap-3 [&>a]:flex-1">{actions}</div>
  </section>;
}
