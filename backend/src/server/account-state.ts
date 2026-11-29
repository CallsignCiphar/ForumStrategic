import {sql,type SQL} from "drizzle-orm";

/** Legacy timed suspensions expire without needing a scheduled database write. */
export function accountIsAvailable(user:{status:string;suspendedUntil:Date|null;deletedAt?:Date|null},now=new Date()){
 return !user.deletedAt&&(user.status==="active"||user.status==="suspended"&&!!user.suspendedUntil&&user.suspendedUntil<=now);
}

/** Revocation is retained on the invitation, independently of ordinary account restrictions. */
export const revokedInvitationSql=(userId:SQL)=>sql<boolean>`exists(select 1 from user_invitations i where i.user_id=${userId} and i.used_at is null and i.revoked_at is not null)`;
