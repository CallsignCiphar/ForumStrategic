import Link from "next/link";
import {ArrowRight} from "lucide-react";
import type {NewsroomFeed} from "@psf/contracts";
import {coverageRegions} from "@/lib/coverage";
import {PublicAd} from "@/components/PublicAd";

export function NewsroomRegions({
  regions, title = "Most active regions this week", empty = "No published updates in this period.",
  link = {href: "/global-watch", label: "See them on Global Watch"},
}: {
  regions: NewsroomFeed["regions"]; title?: string; empty?: string; link?: {href: string; label: string};
}) {
  const maximum = Math.max(1, ...regions.map(region => region.count));
  return <aside className="space-y-6" aria-labelledby="newsroom-regions-heading">
    <section className="card p-5 sm:p-6">
      <h2 id="newsroom-regions-heading" className="font-semibold text-[17px]">{title}</h2>
      {regions.length ? <ol role="list" className="mt-4 space-y-3.5">
        {regions.map(region => <li key={region.region} className="text-sm">
          <Link href={"/newsroom?" + new URLSearchParams({region: region.region, range: "7"})} className="block rounded-lg hover:bg-brand-50">
            <span className="flex justify-between gap-2">
              <span className="font-medium text-ink-800">{coverageRegions.find(value => value.id === region.region)?.name || region.region}</span>
              <span className="tabular-nums text-ink-500">{region.count} {region.count === 1 ? "update" : "updates"}</span>
            </span>
            <span className="mt-1.5 h-2 rounded-full bg-brand-50 block" aria-hidden>
              <span className="h-2 rounded-full bg-brand-600 block" style={{width: `${region.count / maximum * 100}%`}} />
            </span>
          </Link>
        </li>)}
      </ol> : <p className="mt-4 text-sm text-ink-500">{empty}</p>}
      <Link href={link.href} className="mt-5 flex items-center justify-between min-h-11 px-4 gap-2 rounded-xl bg-canvas text-sm font-semibold text-brand-800 hover:bg-brand-50">
        {link.label}<ArrowRight className="size-4 shrink-0" aria-hidden />
      </Link>
    </section>
    <PublicAd slotKey="newsroom_sidebar" display="desktop" />
  </aside>;
}
