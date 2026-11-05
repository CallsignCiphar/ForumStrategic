import type { Metadata } from "next";
import Link from "next/link";
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';

export const metadata: Metadata = { title: "Briefing subscription", robots: { index: false, follow: false } };

const STATES: Record<string, { title: string; text: string }> = {
  confirmed: { title: "You’re subscribed", text: "Thank you for confirming. Your subscription preference has been recorded. Any future PSF briefing will include an unsubscribe link." },
  unsubscribed: { title: "You’ve been unsubscribed", text: "You won’t receive the PSF briefing any more. We keep your address only so we never email you by mistake." },
  invalid: { title: "That link didn’t work", text: "The link may be incomplete or copied incorrectly. Try the newest email from us." },
};

/** Landing page for the confirm/unsubscribe links in briefing emails (the API redirects here). */
export default async function NewsletterStatus({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const s = STATES[(await searchParams).status ?? ""] ?? STATES.invalid;
  return (
    <>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Briefing", href: "/newsletter" }]} eyebrow="The PSF briefing" title={s.title} lede={s.text} />
      <div className="container page-body">
        <div className="btn-row"><Link href="/" className="btn btn-primary">Back to the front page</Link><Link href="/privacy" className="btn btn-outline">How we handle your data</Link></div>
      </div>
    </>
  );
}
