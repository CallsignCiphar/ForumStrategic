import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { privateApi, requireWorkspaceUser } from "@/lib/account-server";
import { pageImage, sitePage } from "@/lib/page-content";
import { Field, TextInput } from "@/components/form";
import { MediaLibrary, type MediaLibraryData } from "@/components/workspace/MediaLibrary";
import { CMSSettingsTabs } from "@/components/workspace/CMSSettingsFields";
import { PageHead } from "@/components/workspace/WorkspaceKit";

const targets = {
  navigation: ["/admin/cms/pages/navigation", "navigation.manage"],
  footer: ["/admin/cms/pages/footer", "navigation.manage"],
  images: ["/admin/cms/pages/section-images", "cms.edit"],
  collaborators: ["/admin/cms/pages/collaborators", "cms.edit"],
  social: ["/admin/cms/social", "navigation.manage"],
  media: ["/admin/cms/media", "media.manage"],
  global: ["/admin/settings", "settings.manage"],
} as const;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const value = params.tab;
  const tab = typeof value === "string" && Object.hasOwn(targets, value) ? value as keyof typeof targets : "navigation";
  const [path, permission] = targets[tab];
  const user = await requireWorkspaceUser(permission);
  if (tab === "media") {
    const query = new URLSearchParams();
    for (const key of ["q", "page"]) {
      const value = params[key];
      if (typeof value === "string") query.set(key, value);
    }
    const data = await privateApi<MediaLibraryData>("/admin/cms/media?" + query);
    return <MediaLibrary settingsView permissions={user.permissions} data={data} query={query.toString()}/>;
  }
  if (tab !== "global") redirect(path);

  const [general, branding] = await Promise.all([
    privateApi<{ value: { tagline: string } }>("/admin/settings/general"),
    sitePage("branding"),
  ]);
  const share = pageImage(branding, "defaultShare");
  return <>
    <PageHead crumbs={[{ label: "Pages", href: "/admin/cms/pages" }, { label: "CMS settings" }]} title="CMS settings" desc="Published changes apply site-wide"/>
    <CMSSettingsTabs current="global" permissions={user.permissions}/>
    <section className="bg-white rounded-[22px] shadow-soft p-5 sm:p-6">
      <div className="space-y-5 max-w-2xl">
        <h2 className="font-semibold text-[16.5px]">Global settings</h2>
        <Field label="Tagline" htmlFor="cms-tagline" hint="Managed in publication settings.">
          <TextInput id="cms-tagline" readOnly value={general.value.tagline}/>
        </Field>
        <div>
          <p className="text-sm font-semibold text-ink-800">Default share image</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-canvas p-3">
            {share && <img src={share.url} alt="" width={72} height={40} className="rounded-lg object-contain"/>}
            <span className="flex-1 text-[14px] font-semibold">{share ? "Published share image" : "Generated PSF share card"}</span>
            {user.permissions.includes("cms.edit") && <Link className="text-link" href="/admin/cms/pages/branding">Manage image</Link>}
          </div>
          <p className="mt-1.5 text-[13px] text-ink-500">1200 × 630 px. Used when a page has no image of its own.</p>
        </div>
        <a href="/opengraph-image" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-brand-700">
          <ExternalLink className="size-4" aria-hidden/>See the generated share card
        </a>
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-canvas p-4">
          <div><p className="font-semibold">Show cookie banner</p><p className="text-[13px] text-ink-500">Visitors can choose their optional cookie preferences.</p></div>
          <Link className="text-link" href="/admin/settings?tab=consent">Cookie policy</Link>
        </div>
        <Link className="text-link" href="/admin/settings?tab=general">Publication settings</Link>
      </div>
    </section>
  </>;
}
