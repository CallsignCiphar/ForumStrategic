import {requireWorkspaceUser} from '@/lib/account-server';
import {api} from '@/lib/api';
import {FactCheckEditor} from '@/components/workspace/FactCheckEditor';
export default async function Page(){
 await requireWorkspaceUser('factchecks.manage');
 return <FactCheckEditor topics={await api.topics()} canDelete={false}/>;
}
