import Link from "next/link";
import { CMS_SYSTEM_TEMPLATE_KEYS, pageTemplate } from "@psf/site-content";
import { Plus, Settings2 } from "lucide-react";
import { privateApi, requireWorkspaceUser } from "@/lib/account-server";
import { PageCMSIndex, type PageListData } from "@/components/workspace/PageCMSIndex";
import { PageHead } from "@/components/workspace/WorkspaceKit";
import { btn } from "@/components/ui";
import "@/components/workspace/page-cms.css";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireWorkspaceUser();
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (Array.isArray(value)) value.forEach(entry => params.append(key, entry));
    else if (value !== undefined) params.set(key, value);
  }
  const data = await privateApi<PageListData>("/admin/cms/pages?" + params);
  const canEdit = user.permissions.includes("cms.edit");
  const canManageNavigation = user.permissions.includes("navigation.manage");
  const secondary = btn("secondary", "md", "rounded-full");

  return <>
    <div className="cms-pages-heading"><PageHead title="Pages" desc="Create and edit publication and policy pages. Saved drafts stay private until published."
      actions={<>
        {canManageNavigation && <>
          <Link href="/admin/cms/pages/navigation" className={secondary}><Settings2 className="size-4" aria-hidden />Header navigation</Link>
          <Link href="/admin/cms/pages/footer" className={secondary}>Footer navigation</Link>
        </>}
        {canEdit && <>
          <Link href="/admin/cms/pages/section-images" className={secondary}>Section images</Link>
          <Link href="/admin/cms/pages/collaborators" className={secondary}>Collaborators</Link>
          <Link href="/admin/cms/pages/branding" className={secondary}>Brand artwork</Link>
          <Link href="/admin/cms/pages/new" className={btn("primary", "md", "rounded-full")}><Plus className="size-4" aria-hidden />New page</Link>
        </>}
      </>} /></div>
    <PageCMSIndex data={data} query={params.toString()} permissions={user.permissions} />
    {canEdit && <details className="workspace-panel mt-5"><summary className="cursor-pointer font-semibold">System templates</summary>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-3" role="list">{CMS_SYSTEM_TEMPLATE_KEYS.map(key=><li key={key}>
        <Link className="text-link" href={'/admin/cms/pages/'+key}>{pageTemplate(key)?.name}</Link>
      </li>)}</ul>
    </details>}
  </>;
}
