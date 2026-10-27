import { STATUS_LABEL } from "@/lib/workspace";
export function StatusBadge({status}:{status:string}){return <span className="workspace-badge" data-status={status}>{STATUS_LABEL[status]||status.replaceAll("_"," ")}</span>;}
