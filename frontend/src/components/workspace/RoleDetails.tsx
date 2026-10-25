import {PERMISSION_GROUPS,permissionLabel,ROLE_COLORS} from '@/lib/roles';
export function RoleBadge({name,color='green'}:{name:string;color?:string}){return <span className="role-badge" data-color={ROLE_COLORS.includes(color as never)?color:'green'}>{name}</span>;}
export function PermissionSummary({permissions,expanded=false,subject="account"}:{permissions:string[];expanded?:boolean;subject?:"account"|"role"}){
 const unique=[...new Set(permissions)].sort(),groups=[...new Set(unique.map(p=>p.split('.')[0]))];
 return <details className="role-permission-summary" open={expanded||undefined}><summary>Effective permissions · {unique.length}</summary>{unique.length?<><p>This {subject} can use the following capabilities. Access to individual records still follows ownership, assignment and review restrictions.</p><dl>{groups.map(g=><div key={g}><dt>{PERMISSION_GROUPS[g]||g.replaceAll('_',' ')}</dt><dd>{unique.filter(p=>p.startsWith(g+'.')).map(permissionLabel).join(', ')}</dd></div>)}</dl></>:<p>No contributor or staff capabilities. Basic account access remains available.</p>}</details>;
}
