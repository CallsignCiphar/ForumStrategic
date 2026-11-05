/** Legacy timed suspensions expire without needing a scheduled database write. */
export function accountIsAvailable(user:{status:string;suspendedUntil:Date|null;deletedAt?:Date|null},now=new Date()){
 return !user.deletedAt&&(user.status==="active"||user.status==="suspended"&&!!user.suspendedUntil&&user.suspendedUntil<=now);
}
