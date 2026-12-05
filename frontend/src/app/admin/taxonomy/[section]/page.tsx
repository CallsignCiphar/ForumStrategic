import Link from 'next/link';
import {headers} from 'next/headers';
import {ChevronRight} from 'lucide-react';
import {notFound} from 'next/navigation';
import type {TaxonomyAdmin,TaxonomyKind,TaxonomyTags} from '@psf/contracts';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import {PageHead} from '@/components/workspace/WorkspaceKit';
import {WorkspaceTabs} from '@/components/workspace/WorkspaceTabs';
import {TaxonomyManager} from '@/components/workspace/TaxonomyManager';
import {TagManager} from '@/components/workspace/TagManager';
import '@/styles/taxonomy-admin.css';
import {publicPlatformConfig} from '@/lib/platform-config';
const sections:{key:string;title:string;kind?:TaxonomyKind}[]=[{key:'topics',title:'Topics',kind:'topic'},{key:'content-labels',title:'Content labels',kind:'content_label'},{key:'report-categories',title:'Report categories',kind:'report_category'},{key:'research-categories',title:'Research categories',kind:'research_category'},{key:'gallery-categories',title:'Gallery categories',kind:'gallery_category'},{key:'tags',title:'Tags'}];
export default async function Page({params,searchParams}:{params:Promise<{section:string}>;searchParams:Promise<{q?:string;sort?:string;usage?:string;page?:string;pageSize?:string}>}){
 await requireWorkspaceUser('taxonomy.manage');const {section}=await params,current=sections.find(s=>s.key===section);if(!current)notFound();
 if(!current.kind){
  const query=await searchParams;
  const tags=await privateApi<TaxonomyTags>('/admin/taxonomy/tags?'+new URLSearchParams({q:(query.q||'').slice(0,80),sort:['name','newest'].includes(query.sort||'')?query.sort!:'usage',usage:['unused','used'].includes(query.usage||'')?query.usage!:'',page:query.page||'1',pageSize:'25'}));
  return <TagManager data={tags}/>;
 }
 const categories=await privateApi<TaxonomyAdmin>('/admin/taxonomy'),research=(await publicPlatformConfig(await headers())).modules?.research.enabled===true;
 // As in the prototype, research categories are offered only while the research module is on.
 const shown=sections.filter(s=>s.key!=='research-categories'||research||section===s.key);
 return <><PageHead title="Taxonomy" desc="Drag to reorder. A topic or category with content cannot be deleted until its items are moved."/><WorkspaceTabs label="Category types" active={section}>{shown.map(s=><Link prefetch={false} key={s.key} href={'/admin/taxonomy/'+s.key} aria-current={s.key===section?'page':undefined}>{s.title}{!s.kind&&<ChevronRight className="inline size-4 ml-1 align-text-bottom" aria-hidden/>}</Link>)}</WorkspaceTabs><TaxonomyManager key={section} initial={categories} kind={current.kind}/></>;
}
