"use client";
import { useEffect, useRef, useState } from "react";
import { accountApi, AccountError } from "@/lib/auth-client";
import { workspaceDate } from "@/lib/workspace";
import { WorkspaceDialog } from "@/components/workspace/WorkspaceDialog";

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
  return <section className="account-section"><h2>Trusted devices</h2>
    <p>{days===null?"Your password is always required. The current trusted-device policy is not available yet.":days ? `After a successful authenticator check, a trusted device can skip a new code for up to ${days === 1 ? "one day" : "two days"}. Your password is still required. Sensitive actions always require a fresh password and code.` : "A new authenticator code is required at every sign-in."}</p>
    <p>Trust expires from the original verification time; signing in does not extend it. Only trust devices you control.</p>
    {(error || message) && <p ref={feedback} tabIndex={-1} role={error ? "alert" : "status"} className={error ? "auth-error" : "auth-success"}>{error || message}</p>}
    {loading ? <p role="status">Loading trusted devices…</p> : <>
      <ul role="list" className="account-devices">{devices.map(device => <li key={device.id}><div>
        <strong>{device.label}</strong>{device.current && <span className="workspace-badge">This device</span>}
        <p>Trusted until {workspaceDate(device.expiresAt)}</p><small>Last used {workspaceDate(device.lastUsedAt)}</small>
      </div><button type="button" className="btn btn-outline" disabled={busy} onClick={e => select(device, e.currentTarget)}>Revoke<span className="sr-only"> trust for {device.label}</span></button></li>)}</ul>
      {!devices.length && !error && <p>No devices currently have trusted sign-in.</p>}
      {error && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => { setBusy(true); void load().then(() => setError("")).catch(e => setError(e.message)).finally(() => setBusy(false)); }}>Try again</button>}
      <button type="button" className="btn btn-outline" disabled={busy || !devices.length} onClick={e => select("all", e.currentTarget)}>Revoke all trusted devices</button>
    </>}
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
  </section>;
}
