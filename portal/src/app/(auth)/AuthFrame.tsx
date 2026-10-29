import Image from "next/image";
import { I } from "@/components/Icons";
import { SITE_URL } from "@/lib/api";

/** Two-panel frame shared by sign-in, sign-up and recovery screens. */
export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth">
      <aside className="auth-brand" aria-label="Pakistan Strategic Forum">
        <a href={SITE_URL} className="auth-logo">
          <span className="side-seal big"><Image src="/psf-emblem-300.png" alt="" width={300} height={300} priority /></span>
          <span><strong>Pakistan Strategic Forum</strong><span>PSF Portal</span></span>
        </a>
        <div className="auth-quote">
          <p className="eyebrow gold">One account</p>
          <h2>Read, write, review and publish — with one secure PSF account.</h2>
          <ul role="list">
            <li><I.Pen /> Submit papers and analysis, and track every stage</li>
            <li><I.Users /> A structured editorial and peer-review process</li>
            <li><I.Shield /> Two-factor sign-in and full audit trail for staff</li>
          </ul>
        </div>
        <p className="auth-foot">Protected workspace · sessions expire automatically · every staff action is logged</p>
      </aside>
      <main id="main" className="auth-form"><div className="auth-card">{children}</div></main>
    </div>
  );
}
