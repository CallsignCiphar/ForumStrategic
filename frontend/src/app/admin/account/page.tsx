import Link from "next/link";
import {SavedViewsAccount} from "@/components/workspace/SavedViewsAccount";
import { AccountPanel } from "@/components/auth/AccountPanel";
export const metadata={title:"Account and security"};
export default function Page(){return <><section className="workspace-panel workspace-account"><AccountPanel/><Link className="workspace-backlink" href="/admin/notifications/preferences">Notification preferences →</Link></section><SavedViewsAccount/></>;}
