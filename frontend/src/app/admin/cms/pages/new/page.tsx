import { requireWorkspaceUser } from "@/lib/account-server";
import { NewCMSPage } from "@/components/workspace/NewCMSPage";

export default async function Page() {
  const user = await requireWorkspaceUser("cms.edit");
  return <NewCMSPage canUpload={user.permissions.includes("media.manage")} canPublish={user.permissions.includes("cms.publish")}/>;
}
