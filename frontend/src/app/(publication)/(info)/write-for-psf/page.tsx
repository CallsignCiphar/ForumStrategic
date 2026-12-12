import Link from "next/link";
import {
  ArrowRight, BadgeCheck, Camera, ChevronDown, FileCheck2, FilePen, GraduationCap, Image as ImageIcon, Lightbulb, ListChecks, MailCheck,
  PenLine, Scale, SearchCheck, Send, Target, UserRoundPlus,
} from "lucide-react";
import {CMSPageHero as PageHero} from '@/components/CMSPageHero';
import { SectionHeader, btn } from "@/components/ui";
import {headers} from "next/headers";
import {publicPlatformConfig} from "@/lib/platform-config";
import {sitePage,pageMetadata} from "@/lib/page-content";


export const generateMetadata=()=>pageMetadata('publish-with-us');

export default async function WriteForPsf() {
  const configuration=await publicPlatformConfig(await headers()),research=configuration.modules?.research.enabled===true,hero=(await sitePage('publish-with-us')).content.fields;
  const tracks = [
    { i: PenLine, t: "Articles and reports", who: "Analysts, practitioners, retired officers, journalists and students", what: "Analysis, explainers, opinion, interviews and event reports", review: "Edited and approved by PSF editors" },
    ...(research ? [{ i: GraduationCap, t: "Research", who: "Researchers, faculty and postgraduate students", what: "Research papers and policy briefs", review: "Two reviewers: an academic and a PSF reviewer" }] : []),
    { i: Camera, t: "Photographs", who: "Photographers of Pakistan's air, land and sea", what: "Single photographs for the gallery, credited to you", review: "Checked by PSF editors before publication" },
  ];
  const steps = [
    { i: UserRoundPlus, t: "Create your account", d: "Select Write for us, choose the kind of account you need and fill in your details. Only fields marked * are required." },
    { i: MailCheck, t: "Verify your email", d: "Enter the 6-digit code we send you. Your account is created only after your email is verified." },
    { i: FilePen, t: "Tell us about yourself", d: research ? "Writers share their background and links, researchers add institution, programme and ID card, photographers add social links." : "Writers share their background and links, photographers add their social links." },
    { i: SearchCheck, t: "Application review", d: "Our team reviews every application. If we need more information we ask through your application status page, and we email you once a decision is made." },
    { i: PenLine, t: "Write in your portal", d: "Once approved, write or upload in your portal. Drafts save automatically, and you can add co-authors by name." },
    { i: Send, t: "Preview and submit", d: "Check the preview and the share card, confirm the declarations, then submit for review." },
    { i: FileCheck2, t: "Editorial decision", d: "Editors approve, request changes or decline, always with a note. Changes reopen your draft so you can resubmit." },
    { i: BadgeCheck, t: "Published under your name", d: "Approved content is published with contributor credit and can be shared with a preview card on WhatsApp, X and Facebook. Your profile appears only if you make it public." },
  ];
  const checklist = [
    research ? "A clear title: 10–120 characters for articles and reports; 10–200 for research" : "A clear title: 10–120 characters for articles and reports",
    "Articles need a plain-language body; reports can use a full PDF with an optional web body",
    "A topic, subtopic and at least one location from the standard list",
    "Required card and cover images for your format, with accurate alt text and image credits",
    "Sources for every factual claim (recommended), and key takeaways (optional)",
    "Your declaration that the work is original and follows the Contributor Agreement",
  ];
  const faq: [string, string][] = [
    ["Do I need an account?", "Yes. You apply once, our team reviews the application, and then you can write and submit from your portal."],
    ["Can I hold more than one role?", "Yes. Once approved for one role, apply for another from your portal account page."],
    ["Can I write with someone else?", "Yes. Add co-authors by name in the editor. Co-authors must have registered PSF accounts. Your portal shows the requirements before submission."],
    ["Can I take a piece down after it is published?", "You can deactivate your own piece from My Articles. Reactivating it sends it back to our editors for approval."],
    ["Do you pay contributors?", "Contributions are unpaid unless agreed in writing. Read the Contributor Agreement for the applicable terms."],
    ["Can I republish my article elsewhere?", "After publication you may republish with a link back to the original. Check the contributor agreement for details."],
  ];
  return (
    <>
      <PageHero art={46} cmsKey="guide.hero" crumbs={[{ name: "About", href: "/about" }, { name: "How to write for us",href:"/write-for-psf" }]} eyebrow={String(hero.eyebrow||"Contributor guide")} title={String(hero.title||"How to write for Pakistan Strategic Forum")}
        lede={String(hero.lede||"Everything you need to go from first idea to published piece: who can contribute, how to apply, how to submit and what happens next.")}
        actions={<><Link href="/join?choose=1" className={btn("light", "md", "rounded-full")}>Start your application<ArrowRight className="size-4" /></Link><Link href="/sign-in" className={btn("outline-light", "md", "rounded-full")}>Sign in</Link></>} />

      <section className="container-site mt-12">
        <SectionHeader eyebrow="Who can contribute" title="Choose how you want to contribute" />
        <div className={`grid gap-5 ${tracks.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          {tracks.map((c) => (
            <div key={c.t} className="card p-6 flex flex-col">
              <span className="size-12 rounded-2xl bg-mint-100 text-brand-800 grid place-items-center"><c.i className="size-6" /></span>
              <h2 className="mt-5 font-serif text-[24px] font-semibold">{c.t}</h2>
              <dl className="mt-4 grid gap-2.5 text-[15px]">
                {[["Who", c.who], ["What", c.what], ["Review", c.review]].map(([dt, dd]) => <div key={dt} className="rounded-2xl bg-canvas p-3.5"><dt className="text-[12px] font-semibold uppercase tracking-wider text-brand-700">{dt}</dt><dd className="mt-0.5 text-ink-700">{dd}</dd></div>)}
              </dl>
            </div>
          ))}
        </div>
      </section>

      <section className="container-site mt-14">
        <SectionHeader eyebrow="Step by step" title="From application to publication" />
        <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {steps.map((s, i) => (
            <li key={s.t} className="card p-5 flex flex-col">
              <span className="flex items-center justify-between"><span className="size-10 rounded-xl bg-brand-800 text-white grid place-items-center"><s.i className="size-5" /></span><span className="font-serif text-2xl font-semibold text-brand-300 tabular-nums">{i + 1}</span></span>
              <p className="mt-4 font-semibold text-ink-900">{s.t}</p>
              <p className="mt-1 text-sm text-ink-600 leading-relaxed">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="container-site mt-14 grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card p-6 sm:p-8">
          <p className="eyebrow text-brand-600 flex items-center gap-2"><ListChecks className="size-4" />Before you submit</p>
          <h2 className="mt-2 font-serif text-[26px] font-semibold">Submission checklist</h2>
          <ul className="mt-5 space-y-3">{checklist.map((c) => <li key={c} className="flex gap-3 text-ink-700"><BadgeCheck className="size-5 text-brand-600 shrink-0 mt-0.5" />{c}</li>)}</ul>
        </div>
        <div className="lg:col-span-5 rounded-3xl bg-mint-100 p-6 sm:p-8">
          <p className="eyebrow text-brand-700 flex items-center gap-2"><ImageIcon className="size-4" />House style</p>
          <h2 className="mt-2 font-serif text-[26px] font-semibold">Write it the PSF way</h2>
          <ul className="mt-5 space-y-3 text-ink-700 text-[15px]">
            <li>Plain, direct language. Explain acronyms and technical terms the first time you use them.</li>
            <li>British English spelling: defence, organisation, programme.</li>
            <li>Analysis must show its evidence. Opinion must be labelled as opinion.</li>
            <li>Strictly apolitical: no domestic party politics.</li>
            <li>No classified material and no operational details that could endanger lives.</li>
          </ul>
        </div>
      </section>

      <section className="container-site mt-14">
        <SectionHeader eyebrow="Standards" title="What our editors look for" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[[Target, "A clear argument", "Say what you think in the first paragraph."], [SearchCheck, "Evidence", "Sources for every factual claim."], [Lightbulb, "Something new", "A fact, angle or argument readers have not seen."], [Scale, "Fairness", "Represent opposing views accurately."]].map(([I, t, d]) => { const Icon = I as typeof Target; return (
            <div key={t as string} className="card p-5"><span className="size-11 rounded-2xl bg-mint-100 text-brand-800 grid place-items-center"><Icon className="size-5" /></span><p className="mt-4 font-semibold text-lg">{t as string}</p><p className="mt-1 text-sm text-ink-600">{d as string}</p></div>
          ); })}
        </div>
      </section>

      <section className="container-site mt-14 grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 card overflow-hidden">
          <h2 className="font-serif text-[24px] font-semibold px-6 pt-6">Formats and lengths</h2>
          <div className="overflow-x-auto">
            <table className="mt-4 w-full text-[15px]">
              <caption className="px-6 py-3 text-left text-sm text-ink-600">Article lengths below are editorial recommendations. The submission editor shows the required limits for your selected format.</caption>
              <thead><tr className="bg-canvas text-left text-[13px] text-ink-500"><th className="px-6 py-3 font-semibold">Format</th><th className="px-6 py-3 font-semibold">Length</th></tr></thead>
              <tbody className="divide-y divide-line">
                {[["Analysis", "1,200 to 2,500 words"], ["Explainer", "800 to 1,500 words"], ["Opinion", "800 to 1,200 words"], ["Event report", "Written in the editor, with a 40 to 300 character summary. PSF generates the PDF"], ...(research ? [["Research paper", "3,000 to 12,000 words"], ["Policy brief", "1,500 to 4,000 words"]] : [])].map(([a, b]) => <tr key={a}><td className="px-6 py-3.5 font-medium">{a}</td><td className="px-6 py-3.5 text-ink-600">{b}</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>
        <div className="lg:col-span-6 space-y-3">
          <h2 className="font-serif text-[24px] font-semibold mb-2">Frequently asked</h2>
          {faq.map(([q, a]) => <details key={q} className="group card px-5 sm:px-6"><summary className="flex items-center justify-between gap-4 min-h-14 py-3.5 cursor-pointer list-none font-semibold text-[16px] [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="size-5 shrink-0 text-brand-700 transition-transform group-open:rotate-180" /></summary><p className="pb-5 -mt-1 text-ink-600 leading-relaxed">{a}</p></details>)}
        </div>
      </section>

      <section className="container-site mt-14">
        <div className="rounded-3xl bg-brand-800 text-white p-6 sm:p-10 flex flex-col md:flex-row md:items-center gap-6 justify-between">
          <div><h2 className="font-serif text-[28px] font-semibold">Ready to contribute?</h2><p className="mt-2 text-white/80 max-w-xl">Read the <Link href="/editorial-policy" className="underline underline-offset-4">editorial policy</Link> and <Link href="/contributor-agreement" className="underline underline-offset-4">contributor agreement</Link> first.</p></div>
          <Link href="/join?choose=1" className={btn("light", "lg", "rounded-full shrink-0")}>Start your application<ArrowRight className="size-4" /></Link>
        </div>
      </section>
    </>
  );
}
