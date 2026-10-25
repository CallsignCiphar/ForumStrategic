"use client";

import QRCode from "qrcode";
import { useState } from "react";
import { useToast } from "@/components/Toast";
import { ErrorNote, Loading } from "@/components/kit";
import { Card, PageHeader } from "@/components/ui";
import { api, ApiError, fmtDateTime, TOPICS, SITE_URL } from "@/lib/api";
import { useApi, useSession } from "@/lib/session";

type Profile = { slug: string; title: string | null; affiliation: string | null; bio: string | null; expertise: string[]; orcid: string | null; isPublic: boolean };
type Sess = { id: string; createdAt: string; lastSeenAt: string; ip: string | null; userAgent: string | null; current: boolean };

export default function AccountPage() {
  const { me, refresh } = useSession();
  const toast = useToast();
  const prof = useApi<{ profile: Profile; name: string }>("/me/profile");
  const sessions = useApi<{ sessions: Sess[] }>("/auth/sessions");
  const [err, setErr] = useState<Record<string, string | null>>({});
  const [mfa, setMfa] = useState<{ secret: string; qr: string } | null>(null);
  if (!me) return null;

  const run = (key: string, fn: () => Promise<void>) => async (e?: React.FormEvent<HTMLFormElement>) => {
    e?.preventDefault();
    setErr((x) => ({ ...x, [key]: null }));
    try { await fn(); } catch (ex) { setErr((x) => ({ ...x, [key]: (ex as ApiError).message })); }
  };

  return (
    <>
      <PageHeader eyebrow="Account" title="Account & security" sub={me.email} />
      <div className="grid-2">
        <Card title="Public profile">
          {!prof.data ? <Loading /> : (
            <form method="post" className="form" onSubmit={run("profile", async () => {
              const f = new FormData(document.getElementById("pf") as HTMLFormElement);
              await api("/me/profile", { method: "PATCH", body: {
                name: f.get("name"), title: f.get("title") || null, affiliation: f.get("affiliation") || null, bio: f.get("bio") || null,
                orcid: f.get("orcid") || "", expertise: String(f.get("expertise") || "").split(",").map((s) => s.trim()).filter(Boolean), isPublic: f.get("isPublic") === "on",
              } });
              await refresh(); prof.reload(); toast("Profile saved");
            })} id="pf">
              <ErrorNote error={err.profile ?? null} />
              <label>Name<input name="name" defaultValue={prof.data.name} maxLength={80} /></label>
              <label>Title<input name="title" defaultValue={prof.data.profile.title ?? ""} placeholder="e.g. Assistant Professor, IR" maxLength={120} /></label>
              <label>Affiliation<input name="affiliation" defaultValue={prof.data.profile.affiliation ?? ""} maxLength={160} /></label>
              <label>Expertise (comma-separated)<input name="expertise" defaultValue={prof.data.profile.expertise.join(", ")} placeholder={TOPICS[0].subs.map((s) => s[1]).slice(0, 3).join(", ")} /></label>
              <label>ORCID iD<input name="orcid" defaultValue={prof.data.profile.orcid ?? ""} placeholder="0000-0002-1825-0097" /></label>
              <label>Short bio<textarea name="bio" rows={4} defaultValue={prof.data.profile.bio ?? ""} maxLength={1200} /></label>
              <label className="check"><input type="checkbox" name="isPublic" defaultChecked={prof.data.profile.isPublic} /> Show my profile publicly on the Scholars page</label>
              <button className="btn btn-primary" type="submit">Save profile</button>
            </form>
          )}
        </Card>

        <div className="stack">
          {!me.emailVerified && (
            <Card title="Confirm your email">
              <p className="muted" style={{ marginBottom: 12 }}>We sent a link to {me.email}. Didn’t get it?</p>
              <ErrorNote error={err.verify ?? null} />
              <button className="btn btn-ghost" onClick={() => run("verify", async () => { await api("/auth/verify-email", { body: {} }); toast("Link sent", "Check your inbox (development: backend log)."); })()}>Resend confirmation link</button>
            </Card>
          )}

          <Card title="Password">
            <form method="post" className="form" onSubmit={run("pw", async () => {
              const el = document.getElementById("pwf") as HTMLFormElement;
              const f = new FormData(el);
              await api("/auth/password", { body: { current: f.get("current"), next: f.get("next") } });
              el.reset(); sessions.reload(); toast("Password changed", "Other devices were signed out.");
            })} id="pwf">
              <ErrorNote error={err.pw ?? null} />
              <label>Current password<input type="password" name="current" autoComplete="current-password" required /></label>
              <label>New password<input type="password" name="next" autoComplete="new-password" minLength={10} required /></label>
              <button className="btn btn-primary" type="submit">Change password</button>
            </form>
          </Card>

          <Card title="Two-factor sign-in">
            <div id="security" />
            <ErrorNote error={err.mfa ?? null} />
            {me.mfaEnabled ? (
              <form method="post" className="form" onSubmit={run("mfa", async () => {
                const f = new FormData(document.getElementById("mfaoff") as HTMLFormElement);
                await api("/auth/mfa/disable", { body: { password: f.get("password"), code: f.get("code") } });
                await refresh(); toast("Two-factor sign-in turned off");
              })} id="mfaoff">
                <p className="alert alert-ok">On. You’ll be asked for a code from your authenticator app at every sign-in.</p>
                <label>Password<input type="password" name="password" required /></label>
                <label>Current code<input name="code" inputMode="numeric" maxLength={6} required /></label>
                <button className="btn btn-warn" type="submit">Turn off</button>
              </form>
            ) : mfa ? (
              <form method="post" className="form" onSubmit={run("mfa", async () => {
                const f = new FormData(document.getElementById("mfaon") as HTMLFormElement);
                await api("/auth/mfa/enable", { body: { code: f.get("code") } });
                setMfa(null); await refresh(); toast("Two-factor sign-in is on");
              })} id="mfaon">
                <p className="muted">Scan with Google Authenticator, 1Password, Authy or similar — or type the key.</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="qr" src={mfa.qr} alt="QR code for your authenticator app" width={180} height={180} />
                <code className="secret mono">{mfa.secret}</code>
                <label>Enter the 6-digit code<input name="code" inputMode="numeric" maxLength={6} autoComplete="one-time-code" required /></label>
                <button className="btn btn-primary" type="submit">Confirm and turn on</button>
              </form>
            ) : (
              <>
                <p className="muted" style={{ marginBottom: 12 }}>Protect your account with a code from your phone. Strongly recommended for reviewers and required practice for staff.</p>
                <button className="btn btn-primary" onClick={() => run("mfa", async () => {
                  const r = await api<{ secret: string; uri: string }>("/auth/mfa/setup", { body: {} });
                  setMfa({ secret: r.secret, qr: await QRCode.toDataURL(r.uri, { margin: 1, width: 360 }) });
                })()}>Set up two-factor sign-in</button>
              </>
            )}
          </Card>

          <Card title="Signed-in devices" action={<button className="btn btn-text" onClick={() => run("sess", async () => { await api("/auth/sessions", { body: { all: true } }); sessions.reload(); toast("Signed out of other devices"); })()}>Sign out all others</button>}>
            <ErrorNote error={err.sess ?? null} />
            {!sessions.data ? <Loading /> : (
              <ul role="list" className="feed">
                {sessions.data.sessions.map((s) => (
                  <li key={s.id}>
                    <span><strong>{browser(s.userAgent)}</strong>{s.current && <span className="badge tone-green" style={{ marginLeft: 8 }}>This device</span>}<br /><span className="small muted">{s.ip} · last active {fmtDateTime(s.lastSeenAt)}</span></span>
                    {!s.current && <button className="btn btn-text" onClick={() => run("sess", async () => { await api("/auth/sessions", { body: { id: s.id } }); sessions.reload(); })()}>Sign out</button>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Your data">
            <p className="small muted" style={{ marginTop: 0 }}>
              Download a copy of everything we hold about your account (JSON). To correct or delete your data, or close your account,
              write to <a href="mailto:privacy@forumstrategic.com">privacy@forumstrategic.com</a> from this email address — see the{" "}
              <a href={`${SITE_URL}/privacy`} target="_blank" rel="noopener">Privacy Policy</a>.
            </p>
            <a className="btn btn-ghost" href="/api/v1/me/export" download>Download my data</a>
          </Card>
        </div>
      </div>
    </>
  );
}

function browser(ua: string | null) {
  if (!ua) return "Unknown device";
  const b = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : /curl/.test(ua) ? "Command line" : "Browser";
  const os = /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Linux/.test(ua) ? "Linux" : "";
  return `${b}${os ? ` on ${os}` : ""}`;
}
