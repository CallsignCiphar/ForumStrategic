import Link from "next/link";
import {AuthFrame} from "@/components/auth/AuthFrame";
export const metadata={title:"Write for PSF",robots:{index:false,follow:false}};
export default function Join(){return <AuthFrame wide kind="join">
 <h1>Write for PSF</h1>
 <div className="join-options">
  <section className="join-option"><h2>Write articles and reports</h2><p>Analysis, explainers and opinion on defence, security and strategy. Reviewed by PSF editors.</p><Link className="btn btn-primary" href="/join/article">Apply as a writer</Link></section>
  <section className="join-option"><h2>Publish research</h2><p>Submit research papers and policy briefs for double-blind peer review.</p><Link className="btn btn-primary" href="/join/research">Apply as a researcher</Link></section>
 </div>
 <p className="auth-link-note">Approvers and PSF Experts are invited by PSF and cannot sign up here.</p>
 <p className="auth-link-note">Already have an account? <Link href="/sign-in">Sign in</Link></p>
 </AuthFrame>;}
