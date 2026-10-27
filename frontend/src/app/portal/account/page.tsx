import Link from "next/link";
import {hasWorkspacePermissions} from "../../../../../shared/workspace-access";
import { AccountPanel } from "@/components/auth/AccountPanel";
import { getAccount } from "@/lib/account-server";
export const metadata={title:"Account and security",robots:{index:false,follow:false}};
export default async function Account(){const {user}=await getAccount();const setupRequired=!!user&&(user.mfaResetRequired||user.mfaRecoveryPending||user.mfaRequired&&!user.mfaEnabled);return <div className="workspace-account"><AccountPanel/>{!setupRequired&&user&&hasWorkspacePermissions(user.permissions)&&<Link className="workspace-backlink" href="/portal/notifications/preferences">Notification preferences →</Link>}</div>;}
