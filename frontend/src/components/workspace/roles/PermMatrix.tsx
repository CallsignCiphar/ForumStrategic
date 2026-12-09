"use client";
/* The prototype's permission grid (components/dash/PermMatrix.tsx), bound to the platform's real permissions.
   Anything that is not one of the five columns sits under its module as an extra switch, so nothing is lost. */
import clsx from "clsx";
import { Check, Minus } from "lucide-react";
import { permissionLabel } from "@/lib/roles";

const ACTS = ["View", "Create", "Edit", "Approve / publish", "Delete"] as const;
type Row = { module: string; cells: (string | null)[]; extra?: [string, string][] };
const manage = (p: string): (string | null)[] => [p, p, p, null, null];
const content = (family: string): Row["cells"] => [`${family}.view_all`, `${family}.submit`, `${family}.edit_any`, `${family}.publish`, `${family}.delete`];
const lifecycle = (family: string): [string, string][] => [[`${family}.deactivate`, "Deactivate"], [`${family}.hard_delete`, "Delete permanently"]];

export const MATRIX: Row[] = [
  { module: "Articles", cells: content("articles"), extra: [["articles.decide", "Decide on submissions"], ["articles.write_direct", "Publish directly from the PSF desk"], ...lifecycle("articles")] },
  { module: "Reports", cells: content("reports"), extra: [["reports.decide", "Decide on submissions"], ["reports.write_direct", "Publish directly from the PSF desk"], ...lifecycle("reports")] },
  { module: "Research papers", cells: ["research.view_all", "research.submit", "research.screen", "research.publish", "research.delete"], extra: [["research.review", "Peer review"], ["research.assign", "Assign reviewers"], ["research.final_decide", "Final decision"], ["research.see_identities", "See identities"], ...lifecycle("research")] },
  { module: "Gallery", cells: content("gallery"), extra: [["gallery.decide", "Decide on submissions"], ["gallery.write_direct", "Publish photos directly from the PSF desk"], ...lifecycle("gallery")] },
  { module: "Newsroom", cells: manage("newsroom.manage"), extra: lifecycle("newsroom") },
  { module: "Fact checks", cells: manage("factchecks.manage"), extra: [["factchecks.delete", "Delete and restore"]] },
  { module: "Featured and Top Stories", cells: manage("featured.manage") },
  { module: "Taxonomy", cells: manage("taxonomy.manage") },
  { module: "Global Watch", cells: manage("globe.manage") },
  { module: "Ad management", cells: ["ads.view", "ads.manage", "ads.manage", null, "ads.delete"], extra: [["ads.export", "Export reports"], ...lifecycle("ads")] },
  { module: "Inbox", cells: ["inbox.view", "inbox.manage", "inbox.manage", null, null] },
  { module: "ID cards", cells: ["cards.view", "cards.manage", "cards.manage", null, null] },
  { module: "CMS", cells: [null, "cms.edit", "cms.edit", "cms.publish", "cms.delete"], extra: [["navigation.manage", "Navigation"], ["media.manage", "Media library"], ...lifecycle("cms")] },
  { module: "Users", cells: ["users.view", "users.create", "users.edit", null, "users.soft_delete"], extra: [["users.assign_roles", "Assign roles"], ["users.change_email", "Change email"], ["users.deactivate", "Deactivate"], ["users.ban", "Ban"], ["users.delete", "Remove and restore"], ["users.view_ip", "See sign-up country and IP"], ["users.impersonate_view", "View as user"]] },
  { module: "Applications", cells: ["applications.view", null, null, "applications.decide", null], extra: [["applications.reject_permanent", "Reject permanently"]] },
  { module: "Overview", cells: ["dashboard.view", null, null, null, null] },
  { module: "Analytics", cells: ["analytics.view", null, null, null, null], extra: [["analytics.export", "Export"]] },
  { module: "Roles", cells: ["roles.view", "roles.manage", "roles.manage", null, null] },
  { module: "Settings", cells: [null, null, "settings.manage", null, null], extra: [["settings.modules", "Modules"], ["settings.maintenance", "Maintenance mode"]] },
  { module: "Activity logs", cells: ["logs.view", null, null, null, null], extra: [["logs.export", "Export"]] },
];

export function PermMatrix({ permissions, selected, grantable, locked, onToggle }: { permissions: string[]; selected: Set<string>; grantable: string[]; locked: boolean; onToggle: (list: string[], checked: boolean) => void }) {
  const known = new Set(permissions), mapped = new Set(MATRIX.flatMap((r) => [...r.cells, ...(r.extra ?? []).map(([p]) => p)]));
  const other = permissions.filter((p) => !mapped.has(p));
  const rows = [...MATRIX, ...(other.length ? [{ module: "Other", cells: [null, null, null, null, null], extra: other.map((p) => [p, permissionLabel(p)] as [string, string]) }] : [])]
    .map((r) => ({ ...r, cells: r.cells.map((p) => (p && known.has(p) ? p : null)), extra: (r.extra ?? []).filter(([p]) => known.has(p)) }))
    .filter((r) => r.cells.some(Boolean) || r.extra.length);
  const off = (p: string) => locked || !grantable.includes(p);
  const why = (p: string) => (!locked && !grantable.includes(p) ? "Outside what you can grant" : permissionLabel(p));
  const cell = (module: string, act: string, p: string | null) => {
    if (!p) return <span aria-hidden className="size-8 grid place-items-center text-ink-300"><Minus className="size-3.5" /></span>;
    const on = selected.has(p);
    return <button type="button" role="checkbox" aria-checked={on} aria-label={`${module}: ${act}`} title={why(p)} disabled={off(p)} onClick={() => onToggle([p], !on)}
      className={clsx("size-9 md:size-8 rounded-lg grid place-items-center transition border-0 disabled:cursor-not-allowed", on ? "bg-brand-700 text-white disabled:opacity-60" : "bg-canvas ring-1 ring-line hover:ring-brand-300 disabled:opacity-40 disabled:hover:ring-line")}>{on && <Check className="size-4" strokeWidth={3} aria-hidden />}</button>;
  };
  const extras = (r: { module: string; extra: [string, string][] }) => r.extra.length > 0 && (
    <div className="flex flex-wrap gap-1.5">
      {r.extra.map(([p, label]) => { const on = selected.has(p); return (
        <button key={p} type="button" role="checkbox" aria-checked={on} aria-label={`${r.module}: ${label}`} title={why(p)} disabled={off(p)} onClick={() => onToggle([p], !on)}
          className={clsx("min-h-8 px-3 py-1 inline-flex items-center gap-1.5 rounded-full text-[12.5px] font-medium transition border-0 disabled:cursor-not-allowed", on ? "bg-brand-700 text-white disabled:opacity-60" : "bg-canvas ring-1 ring-line text-ink-700 hover:ring-brand-300 disabled:opacity-40")}>
          {on && <Check className="size-3.5" strokeWidth={3} aria-hidden />}{label}
        </button>
      ); })}
    </div>
  );
  return (
    <div>
      <p className="text-[13px] text-ink-500 mb-4" role="status"><span className="font-semibold text-ink-900 tabular-nums">{selected.size} of {permissions.length}</span> granted</p>
      <table className="hidden md:table w-full text-[14px]">
        <thead><tr className="text-left text-[12.5px] text-ink-500"><th scope="col" className="py-2 font-semibold">Module</th>{ACTS.map((a) => <th key={a} scope="col" className="py-2 px-1 font-semibold text-center">{a}</th>)}</tr></thead>
        {rows.map((r) => (
          <tbody key={r.module} className="border-t border-line">
            <tr><th scope="row" className="py-2.5 pr-3 font-medium text-left">{r.module}</th>{ACTS.map((a, i) => <td key={a} className="py-2.5"><div className="grid place-items-center">{cell(r.module, a, r.cells[i])}</div></td>)}</tr>
            {r.extra.length > 0 && <tr><td colSpan={6} className="pb-3">{extras(r)}</td></tr>}
          </tbody>
        ))}
      </table>
      <ul className="md:hidden space-y-3 list-none p-0 m-0">
        {rows.map((r) => (
          <li key={r.module} className="rounded-2xl bg-canvas/60 ring-1 ring-line p-3">
            <p className="font-semibold text-[14px] mb-2">{r.module}</p>
            {r.cells.some(Boolean) && <div className="grid grid-cols-5 gap-1 text-center">{ACTS.map((a, i) => <div key={a} className="flex flex-col items-center gap-1">{cell(r.module, a, r.cells[i])}<span className="text-[10px] text-ink-500 leading-tight">{a.replace(" / publish", "")}</span></div>)}</div>}
            {r.extra.length > 0 && <div className="mt-3">{extras(r)}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}
