"use client";
/* The Users list, laid out as the prototype's DataList: bulk bar, table on wide screens, cards on phones. */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Eye, EyeOff, Mail, Pencil, RotateCcw, ShieldOff, Trash2, UserCog } from "lucide-react";
import { RowMenu, type RowMenuItem } from "@/components/proto/RowMenu";
import { toast } from "@/components/proto/toast";
import { Status, Tag } from "../WorkspaceKit";
import { UserAvatar } from "../UserAvatar";
import { UserRolesDialog } from "../UserRolesEditor";
import { UserEmailChange } from "../UserEmailChange";
import { UserRemoval } from "../UserRemoval";
import { UserSecurityResetDialog } from "../UserSecurityReset";
import { BulkDialog, type BulkAction } from "../UserBulkActions";
import { QueuedExport } from "../QueuedExport";
import { UserAccessDialog } from "./UserAccessDialog";

export type UserRow = {
  id: string; name: string; email: string; photoUrl: string | null; roles: { label: string; staff: boolean }[];
  status: string; joined: string; joinedAt: string; last: string; lastAt: string | null; items: number; published: number; pending: number;
  version: number; deletedAt: string | null; suspended: boolean;
  can: { edit: boolean; roles: boolean; email: boolean; mfa: boolean; access: boolean; remove: boolean };
};
export type UserBulkPermissions = Record<BulkAction, boolean>;
type Open = { kind: "roles" | "email" | "mfa" | "access" | "removal"; row: UserRow; trigger: HTMLElement };

const bulkLabels: [BulkAction, string, boolean][] = [["change_role", "Change role", false], ["email", "Send email", false], ["deactivate", "Deactivate", true], ["delete", "Delete", true]];
const pill = "h-9 px-3.5 rounded-full text-[13px] font-semibold text-white inline-flex items-center gap-1.5 border-0 disabled:opacity-50";

export function UsersTable({ rows, query, total, bulk, canExport }: { rows: UserRow[]; query: string; total: number; bulk: UserBulkPermissions; canExport: boolean }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [open, setOpen] = useState<Open | null>(null);
  const [bulkOpen, setBulkOpen] = useState<{ action: BulkAction; ids: string[]; trigger: HTMLElement } | null>(null);
  const all = useRef<HTMLInputElement>(null);
  const selectable = canExport || Object.values(bulk).some(Boolean);
  useEffect(() => { setSelected([]); }, [query]);
  useEffect(() => { setSelected((s) => s.filter((id) => rows.some((r) => r.id === id))); }, [rows]);
  const every = rows.length > 0 && rows.every((r) => selected.includes(r.id));
  useEffect(() => { if (all.current) all.current.indeterminate = !every && selected.length > 0; }, [every, selected]);
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const close = () => setOpen(null);
  const done = (message: string) => { setOpen(null); toast(message); router.refresh(); };

  function actions(u: UserRow): RowMenuItem[] {
    const to = `/admin/users/${u.id}`, show = (kind: Open["kind"]) => (trigger: HTMLButtonElement) => setOpen({ kind, row: u, trigger });
    if (u.deletedAt) return u.can.remove ? [{ label: "Restore", icon: RotateCcw, run: show("removal") }] : [{ label: "View", icon: Eye, href: to }];
    const items: RowMenuItem[] = [{ label: "View", icon: Eye, href: to }];
    if (u.can.edit) items.push({ label: "Edit", icon: Pencil, href: to + "#user-profile-edit" });
    if (u.can.roles) items.push({ label: "Edit roles", icon: UserCog, run: show("roles") });
    if (u.can.email) items.push({ label: "Change email", icon: Mail, run: show("email") });
    if (u.can.mfa) items.push({ label: "Reset two-factor", icon: ShieldOff, run: show("mfa") });
    if (u.can.access) items.push(u.suspended ? { label: "Reactivate", icon: RotateCcw, run: show("access") } : { label: "Deactivate", icon: EyeOff, run: show("access") });
    if (u.can.remove) items.push({ label: "Delete", icon: Trash2, danger: true, run: show("removal") });
    return items;
  }
  const roles = (u: UserRow) => <span className="flex flex-wrap gap-1">{u.roles.length ? u.roles.map((r) => <Tag key={r.label} tone={r.staff ? "dark" : "grey"}>{r.label}</Tag>) : <span className="text-ink-500">No role</span>}</span>;
  const person = (u: UserRow) => <span className="flex items-center gap-3 min-w-0"><UserAvatar name={u.name} url={u.photoUrl} /><span className="min-w-0"><Link prefetch={false} href={`/admin/users/${u.id}`} className="block font-semibold text-[14.5px] text-ink-900 truncate no-underline hover:text-brand-800">{u.name}</Link><span className="block text-[13px] text-ink-500 truncate">{u.email}</span></span></span>;
  const items = (u: UserRow) => <span title={`${u.published} published, ${u.pending} pending`} className="font-semibold tabular-nums">{u.items}</span>;
  const menu = (u: UserRow) => <span className="inline-flex items-center gap-2">
    {u.deletedAt ? <span className="h-6 px-2 rounded-full bg-danger-50 text-danger-700 text-[11.5px] font-semibold inline-flex items-center">Deleted</span>
      : u.suspended && <span className="h-6 px-2 rounded-full bg-canvas ring-1 ring-line text-[11.5px] font-semibold text-ink-500 inline-flex items-center">Inactive</span>}
    <RowMenu title={u.name} items={actions(u)} />
  </span>;
  const check = (u: UserRow, size: string) => <input type="checkbox" aria-label={`Select ${u.name}`} checked={selected.includes(u.id)} onChange={() => toggle(u.id)} className={clsx(size, "accent-brand-800 shrink-0")} />;
  const go = (u: UserRow) => (e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest("a,button,input,label,[role=menu]") && !window.getSelection()?.toString()) router.push(`/admin/users/${u.id}`); };

  return (
    <div className="min-w-0">
      {selected.length > 0 && (
        <div role="region" aria-label="Selected users" className="sticky top-[72px] z-20 mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-brand-900 text-white p-2 pl-4 shadow-pop animate-fade-in">
          <span className="text-sm font-semibold mr-auto" aria-live="polite">{selected.length} selected</span>
          {bulkLabels.filter(([key]) => bulk[key]).map(([key, label, danger]) => <button key={key} type="button" onClick={(e) => setBulkOpen({ action: key, ids: selected, trigger: e.currentTarget })} className={clsx(pill, danger ? "bg-danger-700 hover:bg-[#9a1d14]" : "bg-white/12 hover:bg-white/20")}>{label}</button>)}
          {canExport && <QueuedExport kind="USERS" query={query} selected={selected} total={total} label="Export selected to Excel" className={clsx(pill, "bg-white/12 hover:bg-white/20")} />}
          <button type="button" onClick={() => setSelected([])} className="h-9 px-3 rounded-full text-[13px] font-semibold text-white/70 hover:text-white bg-transparent border-0">Clear</button>
        </div>
      )}
      <div className="mt-4 bg-white rounded-[22px] shadow-soft overflow-hidden">
        {rows.length === 0 ? <p className="p-10 text-center text-ink-500">No users match these filters.</p> : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-[14px]">
                <thead><tr className="text-left text-[12.5px] text-ink-500 border-b border-line">
                  {selectable && <th scope="col" className="w-12 pl-5"><input ref={all} type="checkbox" aria-label="Select all" checked={every} onChange={() => setSelected(every ? [] : rows.map((r) => r.id))} className="size-4 accent-brand-800" /></th>}
                  {["User", "Roles", "Status", "Joined", "Last active"].map((label) => <th key={label} scope="col" className="px-3 lg:px-4 py-3.5 font-semibold first:pl-6">{label}</th>)}
                  <th scope="col" className="px-3 lg:px-4 py-3.5 font-semibold text-right">Items</th>
                  <th scope="col" className="w-16 pr-4"><span className="sr-only">Actions</span></th>
                </tr></thead>
                <tbody>
                  {rows.map((u) => (
                    <tr key={u.id} onClick={go(u)} className={clsx("border-b border-line last:border-0 transition cursor-pointer hover:bg-brand-50/50", selected.includes(u.id) && "bg-mint-100/40")}>
                      {selectable && <td className="pl-5">{check(u, "size-4")}</td>}
                      <td className="px-3 lg:px-4 py-3.5 first:pl-6 align-middle max-w-[280px]">{person(u)}</td>
                      <td className="px-3 lg:px-4 py-3.5 align-middle">{roles(u)}</td>
                      <td className="px-3 lg:px-4 py-3.5 align-middle"><Status s={u.status} /></td>
                      <td className="px-3 lg:px-4 py-3.5 align-middle text-ink-600"><time dateTime={u.joinedAt} className="lg:whitespace-nowrap">{u.joined}</time></td>
                      <td className="px-3 lg:px-4 py-3.5 align-middle text-ink-600"><span className="lg:whitespace-nowrap" title={u.lastAt ?? undefined}>{u.last}</span></td>
                      <td className="px-3 lg:px-4 py-3.5 align-middle text-right">{items(u)}</td>
                      <td className="pr-4 py-3.5 align-middle text-right">{menu(u)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="md:hidden divide-y divide-line list-none p-0 m-0">
              {rows.map((u) => (
                <li key={u.id} onClick={go(u)} className={clsx("flex gap-3 p-4", selected.includes(u.id) && "bg-mint-100/40")}>
                  {selectable && check(u, "mt-1 size-5")}
                  <div className="min-w-0 flex-1">
                    <div className="min-w-0">{person(u)}</div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-ink-500"><Status s={u.status} />{roles(u)}<span title={`${u.published} published, ${u.pending} pending`}>{u.items}<span className="sr-only"> items</span></span></div>
                  </div>
                  <div className="shrink-0 self-center">{menu(u)}</div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {open?.kind === "roles" && <UserRolesDialog id={open.row.id} name={open.row.name} trigger={open.trigger} onClose={close} onSaved={() => done("Roles saved and logged. Existing sessions have ended.")} />}
      {open?.kind === "email" && <UserEmailChange id={open.row.id} email={open.row.email} dialog={{ trigger: open.trigger, onClose: close, onDone: done }} />}
      {open?.kind === "mfa" && <UserSecurityResetDialog id={open.row.id} email={open.row.email} trigger={open.trigger} onClose={close} onSaved={() => done("Two-factor reset. The user sets it up again at next sign-in.")} />}
      {open?.kind === "access" && <UserAccessDialog id={open.row.id} name={open.row.name} version={open.row.version} published={open.row.published} reactivate={open.row.suspended} dialog={{ trigger: open.trigger, onClose: close, onDone: done }} />}
      {open?.kind === "removal" && <UserRemoval id={open.row.id} name={open.row.name} email={open.row.email} version={open.row.version} deletedAt={open.row.deletedAt} dialog={{ trigger: open.trigger, onClose: close, onDone: done }} />}
      {bulkOpen && <BulkDialog action={bulkOpen.action} ids={bulkOpen.ids} trigger={bulkOpen.trigger} onClose={() => setBulkOpen(null)} onSaved={(r) => {
        const n = `${r.count} account${r.count === 1 ? "" : "s"}`;
        toast(bulkOpen.action === "email" ? `${n.replace("account", "message")} queued. Awaiting delivery.` : bulkOpen.action === "delete" ? `${n} moved to Deleted.` : bulkOpen.action === "deactivate" ? `${n} deactivated.${r.reviewsFlagged ? ` ${r.reviewsFlagged} open reviews flagged.` : ""}` : `Roles updated for ${n}.`);
        setBulkOpen(null); setSelected([]); router.refresh();
      }} />}
    </div>
  );
}
