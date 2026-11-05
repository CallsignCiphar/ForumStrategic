import {requireWorkspaceUser} from '@/lib/account-server';
export const metadata={title:'Gallery submissions',robots:{index:false,follow:false}};
export default async function Layout({children}:{children:React.ReactNode}){await requireWorkspaceUser('gallery.view_all');return children;}
