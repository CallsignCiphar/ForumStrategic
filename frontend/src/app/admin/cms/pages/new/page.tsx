import {requireWorkspaceUser} from '@/lib/account-server';import {NewCMSPage} from '@/components/workspace/NewCMSPage';
export default async function Page(){await requireWorkspaceUser('cms.edit');return <NewCMSPage/>;}
