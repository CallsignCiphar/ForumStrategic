import {headers} from 'next/headers';
import {requireWorkspaceUser,privateApi} from '@/lib/account-server';
import {publicPlatformConfig} from '@/lib/platform-config';
import {InviteUser,type InvitationOptions} from '@/components/workspace/InviteUser';
const researchRoles=new Set(['research_writer','academic_reviewer','psf_reviewer','reviewer']);
export default async function Page(){
 const user=await requireWorkspaceUser('users.create');
 const [options,config]=await Promise.all([privateApi<InvitationOptions>('/admin/invitations'),publicPlatformConfig(await headers())]);
 // Research roles are offered only while the research module is open, as on the Users list.
 const items=config.modules.research.enabled?options.items:options.items.filter(role=>!researchRoles.has(role.key));
 return <InviteUser canViewUsers={user.permissions.includes('users.view')} {...options} items={items}/>;
}
