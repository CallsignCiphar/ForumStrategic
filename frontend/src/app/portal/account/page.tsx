import {headers} from 'next/headers';
import {publicPlatformConfig} from '@/lib/platform-config';
import {AccountPanel} from '@/components/auth/AccountPanel';
export const metadata={title:'Account and security',robots:{index:false,follow:false}};
export default async function Account(){const {modules}=await publicPlatformConfig(await headers());return <div className="workspace-account"><AccountPanel researchEnabled={modules.research.enabled}/></div>;}
