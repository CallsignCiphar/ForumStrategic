import Link from 'next/link';
import type {PublicAuthorProfile} from '@psf/contracts';
import {AuthorProfile} from '@/components/AuthorProfile';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
export const metadata={title:'Private author profile preview',robots:{index:false,follow:false}};
export default async function ProfilePreview({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){await requireWorkspaceUser();const q=await searchParams,p=await privateApi<PublicAuthorProfile>('/me/profile/preview?'+new URLSearchParams({family:typeof q.family==='string'?q.family:'all',page:typeof q.page==='string'?q.page:'1'}));return <><aside className="profile-preview-note"><strong>Private preview of your saved profile</strong><p>{p.eligible?'This shows the details currently available to readers.':'This author page will become available after you publish work, or after staff approve an eligible public profile.'} Changes still in the form are not included.</p><Link href="/portal/profile">Return to profile</Link></aside><div className="profile-preview-surface"><AuthorProfile profile={p} preview/></div></>;}
