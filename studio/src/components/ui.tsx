import Link from "next/link";
type Stage = string;
import { I } from "./Icons";

const STAGE_TONE: Record<string, string> = {
  Draft: "grey", Submitted: "blue", "Desk check": "violet", "In review": "navy", "Revisions requested": "amber",
  Revised: "blue", "Final check": "violet", "Ready to publish": "gold", Published: "green", Declined: "red",
  Invited: "blue", Accepted: "navy", Reviewing: "navy", Declined2: "red",
  Accept: "green", "Minor revisions": "blue", "Major revisions": "amber", Reject: "red",
  Active: "green", "Active · 2FA": "green", "Pending verification": "amber", Pending: "amber",
  Ongoing: "gold", Developing: "red", Concluded: "green",
};

export function Badge({ children, tone }: { children: string; tone?: string }) {
  return <span className={`badge tone-${tone ?? STAGE_TONE[children] ?? "grey"}`}>{children}</span>;
}

export function StageBadge({ stage }: { stage: Stage | string }) {
  return <Badge>{stage}</Badge>;
}

export function PageHeader({ eyebrow, title, sub, actions, back }: { eyebrow?: string; title: string; sub?: string; actions?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="page-header">
      <div>
        {back && <Link href={back.href} className="back-link"><I.Back /> {back.label}</Link>}
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {sub && <p className="page-sub">{sub}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Card({ title, action, children, className = "", pad = true }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <div className="card-head">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      <div className={pad ? "card-body" : ""}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, delta, icon }: { label: string; value: string; delta?: string; icon?: React.ReactNode }) {
  return (
    <div className="stat">
      <div className="stat-top"><span>{label}</span>{icon}</div>
      <strong>{value}</strong>
      {delta && <span className="stat-delta">{delta}</span>}
    </div>
  );
}

export function Avatar({ initials, size = "md", tone }: { initials: string; size?: "sm" | "md" | "lg"; tone?: "gold" | "navy" }) {
  return <span className={`avatar avatar-${size} ${tone ? `avatar-${tone}` : ""}`} aria-hidden="true">{initials}</span>;
}

export function Progress({ stage }: { stage: Stage }) {
  const steps = ["Submitted", "Desk check", "Peer review", "Revisions", "Final check", "Published"];
  const idx =
    stage === "Draft" ? -1 : stage === "Submitted" ? 0 : stage === "Desk check" ? 1 : stage === "In review" ? 2 : stage === "Revisions requested" || stage === "Revised" ? 3 : stage === "Final check" || stage === "Ready to publish" ? 4 : stage === "Published" ? 5 : 0;
  return (
    <ol className="progress" aria-label="Submission progress">
      {steps.map((s, i) => (
        <li key={s} data-state={i < idx ? "done" : i === idx ? "current" : "todo"}>
          <span className="progress-dot">{i < idx ? <I.Check size={14} /> : i + 1}</span>
          <span className="progress-label">{s}</span>
        </li>
      ))}
    </ol>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}
