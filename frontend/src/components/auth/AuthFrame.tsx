import Link from "next/link";
import Image from "next/image";
import clsx from "clsx";
import type { ReactNode } from "react";
import { ArrowLeft, BadgeCheck, ShieldCheck, Users } from "lucide-react";
import { publicationBrand } from "@/lib/page-content";
import { sectionImage } from "@/lib/cms-public";
import "@/styles/auth.css";

type AuthKind = "sign-in" | "join" | "recovery" | "invitation" | "status" | "photographer" | "research";
import { Cover } from "@/components/ui";

/* AuthShell presentation from the supplied PSF UI revision 16142e7. */
export async function AuthFrame({ children, wide, panel = true, kind = "sign-in" }: {
  children: ReactNode; wide?: boolean; panel?: boolean; kind?: AuthKind;
}) {
  const aside = kind === "photographer" ? "photo" : kind;
  const [brand, photo] = await Promise.all([
    publicationBrand(),
    aside === "photo" ? sectionImage("join.aside") : Promise.resolve(null),
  ]);
  const copy = {
    "sign-in": { t: "Welcome back to Pakistan Strategic Forum", d: "Sign in to write, share your work, follow your submissions or manage the site." },
    join: { t: "Write for Pakistan Strategic Forum", d: "Join a network of scholars, practitioners and journalists writing on Pakistan's security and the region." },
    research: { t: "Publish peer-reviewed research", d: "Review by an academic reviewer and a PSF reviewer, a reference number and a permanent record for every accepted paper." },
    photo: { t: "Share your photographs", d: "Publish your photographs of Pakistan's air, land and sea forces, framed and credited to you, in the Pakistan Strategic Forum gallery." },
    recovery: { t: "Back to your account", d: "Secure access to your work and contributor workspace." },
    invitation: { t: "Welcome to Pakistan Strategic Forum", d: "Set up your invited account and secure your workspace." },
    status: { t: "Your work starts here", d: "Follow your application and manage your Pakistan Strategic Forum account." },
  }[aside];
  const copyright = `© 2019 to ${new Date().getFullYear()} ${brand.name}`;
  const useWideLayout = wide ?? !panel;
  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[minmax(420px,5fr)_7fr]">
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-brand-900 text-white p-10 xl:p-14 sticky top-0 h-dvh">
        {aside === "photo" ? <Image src={photo?.url || "/brand/contributor/jf17-dawn-patrol.jpg"} unoptimized alt="" fill sizes="40vw" className="object-cover" /> : <Cover seed={aside === "research" ? 12 : aside === "join" ? 46 : 3} kind="contour" dark className="absolute inset-0" />}
        <div className="absolute inset-0 bg-gradient-to-b from-brand-950/70 via-brand-950/40 to-brand-950/90" />
        <Link href="/" className="relative flex items-center gap-3">
          <Image src={brand.logo} alt="" width={48} height={48} className="rounded-full bg-white p-0.5" />
          <span className="font-serif text-xl font-semibold">{brand.name}</span>
        </Link>
        <div className="relative max-w-md">
          <h2 className="font-serif text-[40px] leading-[1.1] font-semibold tracking-[-0.02em] text-balance">{copy.t}</h2>
          <p className="mt-4 text-lg text-white/75 leading-relaxed">{copy.d}</p>
          <ul className="mt-8 space-y-3">
            {([[ShieldCheck, "Secure sign-in with two-factor authentication"], [BadgeCheck, "Verified contributor profile and ID card"], [Users, "Editors and reviewers who reply quickly"]] as const).map(([Icon, t]) => (
              <li key={t} className="flex items-center gap-3 rounded-2xl bg-white/8 ring-1 ring-white/10 backdrop-blur-sm px-4 py-3"><span className="size-9 rounded-xl bg-mint-500/20 text-mint-300 grid place-items-center"><Icon className="size-5" /></span><span className="text-[15px] text-white/90">{t}</span></li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/50">{copyright}</p>
      </aside>

      <div className="flex flex-col min-h-dvh">
        <div className="lg:hidden relative overflow-hidden bg-brand-900 text-white">
          <Cover seed={3} kind="contour" dark className="absolute inset-0 opacity-70" />
          <div className="relative flex items-center justify-between px-4 h-16">
            <Link href="/" className="flex items-center gap-2.5"><Image src={brand.logo} alt="" width={36} height={36} className="rounded-full bg-white p-0.5" /><span className="font-serif font-semibold">{brand.name}</span></Link>
          </div>
        </div>
        <div className="hidden lg:flex justify-end px-10 pt-8">
          <Link href="/" className="inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-semibold text-ink-600 hover:bg-white hover:shadow-soft"><ArrowLeft className="size-4" />Back to the website</Link>
        </div>
        <div className={clsx("flex-1 w-full mx-auto px-4 sm:px-8 py-6 sm:py-10 lg:py-12", useWideLayout ? "max-w-[720px]" : "max-w-[480px]")}>
          {panel ? <section className="auth-panel source-auth-card">{children}</section> : children}
        </div>
        <p className="lg:hidden text-center text-xs text-ink-400 pb-24">{copyright}</p>
      </div>
    </div>
  );
}
