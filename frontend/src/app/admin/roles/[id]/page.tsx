import Link from "next/link";
import {notFound} from "next/navigation";
import {RoleEditor} from "@/components/workspace/RoleEditor";
import {StatusBadge} from "@/components/workspace/StatusBadge";
import {UserRolesEditor} from "@/components/workspace/UserRolesEditor";
import {privateApi,requireWorkspaceUser} from "@/lib/account-server";
import {accountRank,type PlatformRole} from "@/lib/roles";

type Member={
 id:string;
 name:string;
 roles:string[];
 platformRoles:{id:string;rank:number}[];
 displayStatus:string;
};
type Directory={users:Member[];page:number;pageCount:number};

export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{scope?:string;q?:string;p?:string}>}){
 const user=await requireWorkspaceUser("roles.view");
 const {id}=await params;
 const filters=await searchParams;
 const data=await privateApi<{items:PlatformRole[];permissions:string[]}>("/admin/roles");
 const role=data.items.find(item=>item.id===id);
 if(!role)notFound();

 const rank=accountRank(user);
 const superAdmin=user.roles.includes("super_admin")||user.platformRoles.some(item=>item.key==="super_admin");
 const canInspect=user.permissions.includes("users.view");
 const canAssign=canInspect&&user.permissions.includes("users.assign_roles")&&role.rank<rank&&role.key!=="super_admin";
 const scope=filters.scope==="search"&&canAssign?"search":"assigned";
 const q=typeof filters.q==="string"?filters.q.trim().slice(0,100):"";
 const page=Math.max(1,Math.min(100000,Math.floor(Number(filters.p))||1));
 const query=new URLSearchParams({q,page:String(page),pageSize:"25"});
 if(scope==="assigned")query.set("role",role.key);
 const directory=canInspect&&(scope==="assigned"||q.length>=2)?await privateApi<Directory>("/admin/users?"+query):null;
 const membershipUrl=(nextScope:string,nextPage=1)=>{
  const search=new URLSearchParams({scope:nextScope,p:String(nextPage)});
  if(q&&nextScope===scope)search.set("q",q);
  return "/admin/roles/"+id+"?"+search+"#assigned-users";
 };

 return <>
  <RoleEditor
   role={role}
   permissions={data.permissions}
   actorRank={rank}
   canCreate={user.permissions.includes("roles.manage")}
   grantable={superAdmin?data.permissions:user.permissions.filter(permission=>!["roles.manage","logs.view","logs.export","settings.manage"].includes(permission))}
   editable={user.permissions.includes("roles.manage")&&role.rank<rank&&role.key!=="super_admin"&&!user.platformRoles.some(item=>item.id===id)&&(!role.system&&!role.permissions.includes("roles.manage")||superAdmin)}
  />
  {canInspect&&<section className="workspace-panel scroll-mt-24" id="assigned-users">
   <h2>{scope==="assigned"?"Assigned users":"Find accounts"}</h2>
   {canAssign&&<nav className="btn-row mt-3" aria-label="Membership views">
    <Link className="btn btn-outline" href={membershipUrl("assigned")} aria-current={scope==="assigned"?"page":undefined}>Assigned users</Link>
    <Link className="btn btn-outline" href={membershipUrl("search")} aria-current={scope==="search"?"page":undefined}>Find accounts</Link>
   </nav>}
   <form className="workspace-filters mt-3" action={membershipUrl(scope)}>
    <input type="hidden" name="scope" value={scope}/>
    <label>Search by name or email<input type="search" name="q" defaultValue={q} maxLength={100} minLength={scope==="search"?2:undefined} required={scope==="search"}/></label>
    <button className="btn btn-outline">Search accounts</button>
   </form>
   {scope==="search"&&!directory&&<p>Enter at least two characters to find an account.</p>}
   {directory&&!directory.users.length&&<p>No accounts match this search.</p>}
   {!!directory?.users.length&&<ul className="workspace-user-activity" role="list">
    {directory.users.map(member=>{
     const manageable=canAssign&&member.id!==user.id&&accountRank(member)<rank&&!["deleted","banned","invite_revoked"].includes(member.displayStatus);
     const assigned=member.roles.includes(role.key)||member.platformRoles.some(item=>item.id===role.id);
     return <li className="flex flex-wrap items-center gap-3" key={member.id}>
      <Link className="min-w-0 break-words" href={"/admin/users/"+member.id}>{member.name}</Link>
      <StatusBadge status={member.displayStatus}/>
      {manageable&&<UserRolesEditor id={member.id} name={member.name} buttonLabel={assigned?"Review removal":"Review assignment"}/>}
     </li>;
    })}
   </ul>}
   {!!directory&&directory.pageCount>1&&<nav className="workspace-pagination" aria-label="Membership pages">
    <span>Page {directory.page} of {directory.pageCount}</span>
    <div>
     {directory.page>1&&<Link className="btn btn-outline" href={membershipUrl(scope,directory.page-1)}>Previous</Link>}
     {directory.page<directory.pageCount&&<Link className="btn btn-outline" href={membershipUrl(scope,directory.page+1)}>Next</Link>}
    </div>
   </nav>}
  </section>}
 </>;
}
