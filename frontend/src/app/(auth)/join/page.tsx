import Link from "next/link";
import type { Metadata } from "next";
import { Info } from "lucide-react";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { sectionImage } from "@/lib/cms-public";
import { JoinChooser } from "@/components/auth/JoinChooser";

export const metadata: Metadata = { title: "Write for us", robots: { index: false, follow: false } };

export default async function Join({ searchParams }: { searchParams: Promise<{ choose?: string }> }) {
  const [{ choose }, image] = await Promise.all([searchParams, sectionImage("join.aside")]);
  return (
    <AuthFrame kind="join" wide panel={false}>
      <div className="mb-7">
        <p className="eyebrow text-brand-600 mb-2">Join</p>
        <h1 className="font-serif text-[30px] sm:text-[34px] leading-tight font-semibold tracking-[-0.02em]">Contribute to Pakistan Strategic Forum</h1>
        <p className="mt-2 text-[16px] text-ink-600 leading-relaxed">Start with one application. We’ll ask which kind of account you need.</p>
      </div>
      <JoinChooser openOnLoad={choose === "1"} image={image} />
      <p className="mt-5 flex items-start gap-3 rounded-2xl bg-white/70 ring-1 ring-line p-4 text-sm text-ink-600"><Info className="size-5 shrink-0 text-info-700" />Reviewers and Pakistan Strategic Forum Experts are invited by our team and cannot sign up here.</p>
      <p className="mt-6 text-center text-[15px] text-ink-600">Already have an account? <Link href="/sign-in" className="font-semibold text-brand-700 hover:underline">Sign in</Link></p>
    </AuthFrame>
  );
}
