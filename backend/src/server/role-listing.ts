import {z} from 'zod';
import {asc,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {requireUser} from './session';
import {TablePageSize,LIST_EXPORT_ROW_LIMIT} from './list-controls';
import {PLATFORM_PERMISSIONS,effectiveRolePermissions,isRetiredSystemRole} from './platform-permissions';
export async function roleDirectory(req:Request,exportAll=false){
  await requireUser(req, "roles.view");
  const grants=(await db.execute<{role_id:string;count:number}>(sql`
    select role_id,count(*)::int as count from (
      select role_id,user_id from platform_role_grants
      union
      select p.id,u.user_id from user_roles u join platform_roles p on p.key=u.role::text
    ) assigned group by role_id
  `)).rows;
  const roles=await db.select().from(schema.platformRoles).orderBy(asc(schema.platformRoles.rank),asc(schema.platformRoles.name));
  const p=new URL(req.url).searchParams,params=z.object({q:z.string().trim().max(100).default(''),type:z.enum(['','system','custom']).default(''),sort:z.enum(['name','users','updated']).default('name'),page:z.coerce.number().int().min(1).max(100000).default(1),pageSize:TablePageSize}).parse(Object.fromEntries(p));
  const all=roles.filter(role=>!isRetiredSystemRole(role.key)).map(role=>({...role,permissions:effectiveRolePermissions(role.key,role.permissions),userCount:grants.find(g=>g.role_id===role.id)?.count||0})),filtered=all.filter(r=>(!params.q||(r.name+' '+(r.description||'')).toLowerCase().includes(params.q.toLowerCase()))&&(!params.type||r.system===(params.type==='system'))).sort((a,b)=>(params.sort==='users'?b.userCount-a.userCount:params.sort==='updated'?+b.updatedAt-+a.updatedAt:0)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
  if(exportAll)params.pageSize=(LIST_EXPORT_ROW_LIMIT+1);
  const pageCount=Math.max(1,Math.ceil(filtered.length/params.pageSize)),page=Math.min(params.page,pageCount);
  await requireUser(req,'roles.view');
  return {items:(p.has('pageSize')||exportAll)?filtered.slice((page-1)*params.pageSize,page*params.pageSize):filtered,total:filtered.length,page,pageSize:params.pageSize,pageCount,permissions:PLATFORM_PERMISSIONS};
}
