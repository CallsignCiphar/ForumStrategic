import Link from "next/link";
import {siteUrl} from "@/lib/site";
/** The public correction form keeps requests in the unified, permission-checked inbox. */
export function ReportButton({slug,family="articles"}:{slug:string;family?:"articles"|"reports"|"research"}){return <div className="reader-report-links"><Link className="report-btn" href={"/corrections?"+new URLSearchParams({item:siteUrl(`/${family}/${slug}`)})+"#message"}>Report an error</Link><Link className="report-btn" href={"/copyright?"+new URLSearchParams({item:siteUrl(`/${family}/${slug}`)})+"#message"}>Rights or copyright concern</Link></div>;}
