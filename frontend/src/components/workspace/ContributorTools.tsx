'use client';
import {useFeatures} from '@/components/FeaturesProvider';
import Link from 'next/link';
import {PenLine} from 'lucide-react';
import type {AccountUser} from '@/lib/auth-client';
/** The prototype's single top-bar writing button. Other kinds of work start from their own lists. */
export function ContributorTools({user}:{user:AccountUser}){
 const {research}=useFeatures();
 const first=[['articles.submit','Write article','/portal/articles/new'],['reports.submit','New report','/portal/reports/new'],['research.submit','New submission','/portal/research/new'],['gallery.submit','Upload a photo','/portal/contributions/upload']].find(([permission])=>(permission!=='research.submit'||research)&&user.permissions.includes(permission));
 if(!first)return null;
 const [,label,href]=first;
 return <Link prefetch={false} href={href} aria-label={label} title={label} className="ml-auto lg:ml-0 shrink-0 h-10 px-3 sm:px-4 rounded-full bg-brand-800 text-white text-sm font-semibold inline-flex items-center gap-1.5 no-underline hover:bg-brand-700"><PenLine className="size-4" aria-hidden/><span className="hidden sm:inline">{label}</span></Link>;
}
