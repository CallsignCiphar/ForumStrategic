import {notFound} from 'next/navigation';import {AuthFrame} from '@/components/auth/AuthFrame';import {AccountExportDownload} from '@/components/auth/AccountExportDownload';
export const metadata={title:'Private data export',robots:{index:false,follow:false},referrer:'no-referrer' as const};
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))notFound();return <AuthFrame><AccountExportDownload id={id}/></AuthFrame>;}
