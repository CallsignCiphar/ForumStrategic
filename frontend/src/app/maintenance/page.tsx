import {statePage,publicationBrand} from '@/lib/page-content';
import {CMSPreviewNotice} from '@/components/CMSPreviewNotice';
import Image from 'next/image';
import Link from 'next/link';
import {headers} from 'next/headers';
import {notFound} from 'next/navigation';
import {publicPlatformConfig} from '@/lib/platform-config';
import './maintenance.css';
export const metadata={title:'Temporarily unavailable',robots:{index:false,follow:false}};
export default async function Maintenance(){const config=await publicPlatformConfig(await headers()).catch(()=>null),page=await statePage('maintenance'),brand=await publicationBrand();if(config&&!config.maintenance.enabled&&!page.preview)notFound();return <>{page.preview&&<CMSPreviewNotice pageKey="maintenance"/>}<main className="maintenance-page" id="main"><div className="maintenance-card"><Image src={brand.logo} width={96} height={96} alt="" priority/><p className="eyebrow">{config?.general.siteName||'Pakistan Strategic Forum'}</p><h1>{config?.maintenance.title||'We’ll be back shortly'}</h1><p className="maintenance-message">{config?.maintenance.message||'PSF is temporarily unavailable. Please try again shortly.'}</p><a href="" className="btn btn-primary">{page.content.fields.retryLabel as string}</a><Link className="maintenance-sign-in" href="/sign-in">{page.content.fields.signInLabel as string}</Link></div></main></>;}
