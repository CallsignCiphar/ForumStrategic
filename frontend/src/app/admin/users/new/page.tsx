import {requireWorkspaceUser,privateApi} from '@/lib/account-server';
import {InviteUser,type InvitationOptions} from '@/components/workspace/InviteUser';
export default async function Page(){const user=await requireWorkspaceUser('users.create');return <InviteUser canViewUsers={user.permissions.includes('users.view')} {...await privateApi<InvitationOptions>('/admin/invitations')}/>;}
