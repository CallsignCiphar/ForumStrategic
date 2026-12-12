import {notFound} from "next/navigation";
import {RoleEditor} from "@/components/workspace/RoleEditor";
import {RoleMembers,type RoleMember} from "@/components/workspace/roles/RoleMembers";
import {privateApi,requireWorkspaceUser} from "@/lib/account-server";
import {accountRank,type PlatformRole} from "@/lib/roles";

export default async function Page({params}:{params:Promise<{id:string}>}){
 const user=await requireWorkspaceUser("roles.view");
 const {id}=await params;
 const data=await privateApi<{items:PlatformRole[];permissions:string[]}>("/admin/roles");
 const role=data.items.find(item=>item.id===id);
 if(!role)notFound();

 const rank=accountRank(user);
 const superAdmin=user.roles.includes("super_admin")||user.platformRoles.some(item=>item.key==="super_admin");
 const canView=user.permissions.includes("users.view");
 const canAssign=canView&&user.permissions.includes("users.assign_roles")&&role.rank<rank&&role.key!=="super_admin";
 const members=canView?(await privateApi<{users:RoleMember[]}>("/admin/users?"+new URLSearchParams({role:role.key,pageSize:"25"}))).users:[];

 return <RoleEditor
  role={role}
  permissions={data.permissions}
  actorRank={rank}
  canCreate={user.permissions.includes("roles.manage")}
  grantable={superAdmin?data.permissions:user.permissions.filter(permission=>!["roles.manage","logs.view","logs.export","settings.manage"].includes(permission))}
  editable={user.permissions.includes("roles.manage")&&role.rank<rank&&role.key!=="super_admin"&&!user.platformRoles.some(item=>item.id===id)&&(!role.system&&!role.permissions.includes("roles.manage")||superAdmin)}
  members={<RoleMembers role={role} members={members} actor={{id:user.id,rank}} canAssign={canAssign} canView={canView}/>}
 />;
}
