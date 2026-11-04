import {InboxWorkspace} from '@/components/workspace/InboxWorkspace';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){return <InboxWorkspace searchParams={searchParams}/>;}
