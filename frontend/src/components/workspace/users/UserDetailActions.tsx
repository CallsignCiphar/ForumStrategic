"use client";
/* The prototype's account buttons, wired to the same reviewed dialogs used elsewhere in the workspace. */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban as BanIcon, KeyRound, Mail, ShieldOff, Trash2, Undo2, UserCheck, UserCog, UserX } from "lucide-react";
import { btn } from "@/components/ui";
import { toast } from "@/components/proto/toast";
import { UserRolesDialog } from "../UserRolesEditor";
import { UserSecurityResetDialog } from "../UserSecurityReset";
import { UserEmailChange } from "../UserEmailChange";
import { PasswordResetDialog } from "../UserPasswordReset";
import { UserRemoval } from "../UserRemoval";
import { UserBan } from "../UserBan";
import { UserAccessDialog } from "./UserAccessDialog";

type Open = { key: string; trigger: HTMLElement } | null;
function useDialog() {
  const router = useRouter(), [open, setOpen] = useState<Open>(null);
  const show = (key: string) => (event: React.MouseEvent<HTMLButtonElement>) => setOpen({ key, trigger: event.currentTarget });
  const close = () => setOpen(null);
  const done = (message: string) => { setOpen(null); toast(message); router.refresh(); };
  return { open, show, close, done };
}

export function UserHeroActions({ id, name, email, can }: { id: string; name: string; email: string; can: { roles: boolean; reset: boolean; email: boolean; password: boolean } }) {
  const { open, show, close, done } = useDialog();
  if (!Object.values(can).some(Boolean)) return null;
  const secondary = btn("secondary", "md", "rounded-full");
  return <div className="flex flex-wrap gap-2 lg:max-w-1/2 lg:justify-end" role="group" aria-label="Account actions">
    {can.roles && <button type="button" className={btn("primary", "md", "rounded-full")} onClick={show("roles")}><UserCog className="size-4" aria-hidden />Edit roles</button>}
    {can.reset && <button type="button" className={secondary} onClick={show("reset")}><ShieldOff className="size-4" aria-hidden />Reset 2FA</button>}
    {can.email && <button type="button" className={secondary} onClick={show("email")}><Mail className="size-4" aria-hidden />Change email</button>}
    {can.password && <button type="button" className={secondary} onClick={show("password")}><KeyRound className="size-4" aria-hidden />Send password reset</button>}
    {open?.key === "roles" && <UserRolesDialog id={id} name={name} trigger={open.trigger} onClose={close} onSaved={() => done(`Roles updated for ${name}. They must sign in again.`)} />}
    {open?.key === "reset" && <UserSecurityResetDialog id={id} email={email} trigger={open.trigger} onClose={close} onSaved={() => done(`Two-factor authentication reset for ${name}.`)} />}
    {open?.key === "email" && <UserEmailChange id={id} email={email} dialog={{ trigger: open.trigger, onClose: close, onDone: done }} />}
    {open?.key === "password" && <PasswordResetDialog id={id} email={email} trigger={open.trigger} onClose={close} onSent={() => done("Password reset email queued.")} />}
  </div>;
}

export function UserStatusActions({ id, name, email, version, published, suspended, status, removedCount, deletedAt, can }: {
  id: string; name: string; email: string; version: number; published: number; suspended: boolean; status: string; removedCount: number; deletedAt: string | null;
  can: { access: boolean; ban: boolean; remove: boolean };
}) {
  const { open, show, close, done } = useDialog();
  return <div className="flex flex-wrap gap-2">
    {can.access && !deletedAt && <button type="button" className={btn("secondary", "md", "rounded-full")} onClick={show("access")}>{suspended ? <UserCheck className="size-4" aria-hidden /> : <UserX className="size-4" aria-hidden />}{suspended ? "Reactivate" : "Deactivate"}</button>}
    {can.ban && !deletedAt && <UserBan id={id} name={name} email={email} status={status} removedCount={removedCount} button={{ className: btn("danger", "md", "rounded-full"), children: <><BanIcon className="size-4" aria-hidden />Ban user</> }} />}
    {can.remove && <button type="button" className={btn("ghost", "md", "rounded-full text-danger-700")} onClick={show("remove")}>{deletedAt ? <Undo2 className="size-4" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}{deletedAt ? "Restore account record" : "Delete account"}</button>}
    {open?.key === "access" && <UserAccessDialog id={id} name={name} version={version} published={published} reactivate={suspended} dialog={{ trigger: open.trigger, onClose: close, onDone: done }} />}
    {open?.key === "remove" && <UserRemoval id={id} name={name} email={email} version={version} deletedAt={deletedAt} dialog={{ trigger: open.trigger, onClose: close, onDone: done }} />}
  </div>;
}
