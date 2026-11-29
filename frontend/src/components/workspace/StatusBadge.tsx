import { STATUS_LABEL } from "@/lib/workspace";
export function StatusBadge({status,label}:{status:string;label?:string}){return <span className="workspace-badge" data-status={status}>{label||STATUS_LABEL[status]||status.replaceAll("_"," ")}</span>;}
