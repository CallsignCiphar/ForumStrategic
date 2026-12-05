"use client";
import { useEffect, useRef, useState } from "react";
import { accountApi, AccountError } from "@/lib/auth-client";
import { workspaceDate } from "@/lib/workspace";
import { WorkspaceDialog } from "@/components/workspace/WorkspaceDialog";
import { Card } from "@/components/workspace/WorkspaceKit";

type Device = { id: string; label: string; expiresAt: string; createdAt: string; lastUsedAt: string; current: boolean };
export function TrustedDevices() {
  const [devices, setDevices] = useState<Device[]>([]), [days, setDays] = useState<number|null>(null);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
  const [error, setError] = useState(""), [message, setMessage] = useState("");
  const [selected, setSelected] = useState<Device | "all" | null>(null);
  const trigger = useRef<HTMLElement | null>(null), feedback = useRef<HTMLParagraphElement>(null), dialogFeedback = useRef<HTMLParagraphElement>(null);
  async function load(signal?:AbortSignal) {
    const result = await accountApi<{ devices: Device[]; trustedDeviceDays: number }>("/auth/trusted-devices","GET",undefined,signal);
    if(signal?.aborted)return;setDevices(result.devices); setDays(result.trustedDeviceDays);
  }
  useEffect(() => { let mounted = true;const controller=new AbortController();
    void load(controller.signal).catch(e => { if (mounted) setError((e as Error).message); }).finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false;controller.abort(); };
  }, []);
  useEffect(() => { if(error)(selected?dialogFeedback.current:feedback.current)?.focus();else if(message)feedback.current?.focus(); }, [error,message,selected]);
  function select(value: Device | "all", element: HTMLElement) {
    trigger.current = element; setError(""); setMessage(""); setSelected(value);
  }
  if (!devices.length && !error && !message) return null;
  return <><Card title="Trusted devices" desc={days===null?"Your password is always required.":days?`A trusted device skips a new code for up to ${days===1?"one day":"two days"}. Your password is still required.`:"A new authenticator code is required at every sign-in."} action={devices.length?<button type="button" className="min-h-10 text-[14px] font-semibold text-danger-700" disabled={busy} onClick={e=>select("all",e.currentTarget)}>Revoke all</button>:undefined}>
    {(error || message) && <p ref={feedback} tabIndex={-1} role={error ? "alert" : "status"} className={error ? "auth-error" : "auth-success"}>{error || message}</p>}
    {loading ? <p role="status">Loading trusted devices…</p> : <>
      <details className="group" open={devices.length<=2||undefined}><summary className="cursor-pointer min-h-11 flex items-center text-[14px] font-semibold text-brand-700">{devices.length} trusted {devices.length===1?"device":"devices"}</summary>
      <ul role="list" className="m-0 list-none p-0 divide-y divide-line">{devices.map(device => <li key={device.id} className="flex items-center gap-3.5 py-3">
        <div className="flex-1 min-w-0"><span className="block font-semibold text-[14.5px]">{device.label}{device.current && <span className="ml-2 h-6 px-2 rounded-full bg-mint-100 text-brand-800 text-[11.5px] font-semibold inline-grid place-items-center align-middle">This device</span>}</span><span className="block text-[13px] text-ink-500">Trusted until {workspaceDate(device.expiresAt)} · Last used {workspaceDate(device.lastUsedAt)}</span></div>
        <button type="button" className="min-h-10 shrink-0 px-3.5 rounded-full ring-1 ring-line text-[13px] font-semibold hover:bg-canvas" disabled={busy} onClick={e => select(device, e.currentTarget)}>Revoke<span className="sr-only"> trust for {device.label}</span></button></li>)}</ul></details>
      {error && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => { setBusy(true); void load().then(() => setError("")).catch(e => setError(e.message)).finally(() => setBusy(false)); }}>Try again</button>}
    </>}
    </Card>
    {selected && <WorkspaceDialog title={selected === "all" ? "Revoke all trusted devices?" : "Revoke this trusted device?"} trigger={trigger.current} onClose={() => { if (!busy) setSelected(null); }}>
      <div className="workspace-modal-body"><p>Sessions associated with this trust will end. The next sign-in requires your password and an authenticator code.</p>
        {(selected === "all" || selected.current) && <p>This includes your current trusted session. You may need to sign in again.</p>}
        {error && <p ref={dialogFeedback} tabIndex={-1} role="alert" className="auth-error">{error}</p>}
      </div><footer className="workspace-modal-actions"><div className="btn-row">
        <button type="button" data-dialog-cancel className="btn btn-outline" disabled={busy} onClick={() => setSelected(null)}>Cancel</button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={async () => {
          setBusy(true); setError("");
          try {
            await accountApi("/auth/trusted-devices", "POST", selected === "all" ? { all: true } : { id: selected.id });
            setSelected(null);
            try { await load(); } catch (e) {
              if (e instanceof AccountError && ["unauthorized", "mfa_required"].includes(e.code)) { window.location.assign("/sign-in?next=%2Fportal%2Faccount"); return; }
              throw e;
            }
            setMessage("Device trust revoked.");
          } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
        }}>{busy ? "Revoking…" : "Revoke trust"}</button>
      </div></footer>
    </WorkspaceDialog>}
  </>;
}
