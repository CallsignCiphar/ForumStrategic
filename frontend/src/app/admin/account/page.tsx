import {headers} from 'next/headers';
import {publicPlatformConfig} from '@/lib/platform-config';
import { AccountPanel } from "@/components/auth/AccountPanel";
export const metadata={title:"Account and security"};
export default async function Page(){return <section className="workspace-account"><AccountPanel workspace="admin" researchEnabled={(await publicPlatformConfig(await headers())).modules.research.enabled}/></section>;}
