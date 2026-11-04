import {requireWorkspaceUser} from '@/lib/account-server';
export const metadata={title:'My Contributions',robots:{index:false,follow:false}};
export default async function Layout({children}:{children:React.ReactNode}){await requireWorkspaceUser('gallery.submit');return children;}
