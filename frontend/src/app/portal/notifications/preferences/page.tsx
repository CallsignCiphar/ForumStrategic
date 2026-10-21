import {privateApi,getAccount} from "@/lib/account-server";
import {NotificationPreferences,type Preferences} from "@/components/workspace/Notifications";
export const metadata={title:"Notification preferences",robots:{index:false,follow:false}};
export default async function Page(){const {user}=await getAccount();return <NotificationPreferences deliveryEmail={user?.email} initial={await privateApi<Preferences>("/me/notifications/preferences")} base="/portal/notifications" admin={false}/>;}
