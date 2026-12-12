import Link from "next/link";
import {privateApi,requireWorkspaceUser} from "@/lib/account-server";
import {workspaceDate} from "@/lib/workspace";
type Item={direction?:"received"|"sent";href?:string;model?:"add_and_notify"|"invitation";id:string;title:string;author:string;withNames?:string[];status:string;editable:boolean;invitedAt:string};
function label(i:Item){
 if(i.direction==="sent")return "Co-authors you listed";
 return i.status==="pending"?"Awaiting response":i.status==="accepted"?(i.model==="add_and_notify"?"Added":"Accepted"):"Declined";
}
export default async function Coauthors(){
 await requireWorkspaceUser("submission.own");
 const {items}=await privateApi<{items:Item[]}>("/me/coauthors");
 return <><div className="workspace-heading"><div><h1>Co-authored work</h1><p>Work you are listed on as a co-author, and work where you added co-authors.</p></div></div>
  <section className="workspace-panel">{!items.length?<div className="workspace-empty"><h2>No co-authored work</h2><p>Work will appear here when you add co-authors or a contributor lists you as one.</p></div>
  :<ul className="workspace-activity">{items.map(i=><li key={i.id}><Link href={i.href||"/portal/coauthors/"+i.id}>{i.title}</Link>
   <small>{i.direction==="sent"?"You added "+(i.withNames||[]).join(", "):(i.model==="add_and_notify"?"Added by ":"Invited by ")+i.author} · {workspaceDate(i.invitedAt)}</small>
   <span className="workspace-badge">{label(i)}{i.direction!=="sent"&&!i.editable&&i.model!=="add_and_notify"?" · Locked for review":""}</span></li>)}</ul>}</section></>;
}
