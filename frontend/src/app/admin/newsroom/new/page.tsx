import { privateApi,requireWorkspaceUser } from "@/lib/account-server";
import { api } from "@/lib/api";
import { NewsroomEditor,type LocationOption } from "@/components/workspace/NewsroomEditor";
export default async function Page(){await requireWorkspaceUser("newsroom.manage");const [locations,topics]=await Promise.all([privateApi<{items:LocationOption[]}>("/locations"),api.topics()]);return <NewsroomEditor locations={locations.items} topics={topics}/>;}
