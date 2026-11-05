import {InboxWorkspace} from '@/components/workspace/InboxWorkspace';
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){return <InboxWorkspace selectedId={(await params).id} searchParams={searchParams}/>;}
