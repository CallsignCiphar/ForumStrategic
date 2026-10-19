import Link from "next/link";
import { AccountPanel } from "@/components/auth/AccountPanel";
import { getAccount } from "@/lib/account-server";
export const metadata={title:"Account and security",robots:{index:false,follow:false}};
export default async function Account(){const {user}=await getAccount();const setupRequired=!!user&&(user.mfaRecoveryPending||user.mfaRequired&&!user.mfaEnabled);return <section className="workspace-panel workspace-account"><AccountPanel/>{!setupRequired&&<Link className="workspace-backlink" href="/portal/notifications/preferences">Notification preferences →</Link>}</section>;}
