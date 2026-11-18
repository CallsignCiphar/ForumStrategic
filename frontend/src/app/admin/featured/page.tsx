import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { PageHead } from "@/components/workspace/WorkspaceKit";
import { btn } from "@/components/ui";
import {privateApi,requireWorkspaceUser} from "@/lib/account-server";
import type {FeaturedOverview} from "@/lib/featured";
import {FeaturedManager} from "@/components/workspace/FeaturedManager";
export default async function Page({searchParams}:{searchParams:Promise<{slot?:string;post?:string}>}){
 await requireWorkspaceUser("featured.manage");
 const [data,query]=await Promise.all([privateApi<FeaturedOverview>("/admin/featured"),searchParams]);
 return <><PageHead title="Featured and Top Stories" desc="Choose what leads each section, now and on a schedule." actions={<Link href="/admin/featured/timeline" prefetch={false} className={btn("secondary","md","rounded-full")}><CalendarDays className="size-4" aria-hidden/>Timeline</Link>}/><FeaturedManager data={data} initialSlot={query.slot} initialPost={query.post}/></>;
}
