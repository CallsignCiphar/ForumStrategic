import {requireWorkspaceUser} from "@/lib/account-server";
import "@/styles/advertising.css";
export default async function Layout({children}:{children:React.ReactNode}){await requireWorkspaceUser("ads.view");return children;}
