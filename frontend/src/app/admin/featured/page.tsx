import {privateApi,requireWorkspaceUser} from "@/lib/account-server";
import type {FeaturedOverview} from "@/lib/featured";
import {FeaturedManager} from "@/components/workspace/FeaturedManager";
export default async function Page({searchParams}:{searchParams:Promise<{slot?:string;post?:string}>}){
 await requireWorkspaceUser("featured.manage");
 const [data,query]=await Promise.all([privateApi<FeaturedOverview>("/admin/featured"),searchParams]);
 return <><div className="workspace-heading"><div><h1>Featured and top stories</h1><p>Choose what leads each section, now and on a schedule.</p></div></div><FeaturedManager data={data} initialSlot={query.slot} initialPost={query.post}/></>;
}
