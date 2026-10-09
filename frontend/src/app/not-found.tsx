import Link from "next/link";
import { ArrowRight } from "@/components/Icons";
import { siteUrl } from "@/lib/site";

export default function NotFound() {
  return (
    <section className="container page-body">
      <div className="empty-state">
        <h1>This page is on its way</h1>
        <p>
          We’re building Pakistan Strategic Forum section by section. This page isn’t ready yet, or the address may have
          changed. Search our coverage or head back to the front page.
        </p>
        <Link href={siteUrl("/")} className="btn btn-primary arrow-link">
          Back to the front page <ArrowRight />
        </Link>
      </div>
    </section>
  );
}
