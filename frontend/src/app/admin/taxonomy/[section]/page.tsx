import Link from 'next/link';
import {notFound} from 'next/navigation';
import type {TaxonomyAdmin,TaxonomyKind,TaxonomyTags} from '@psf/contracts';
import {privateApi,requireWorkspaceUser} from '@/lib/account-server';
import {PageHead} from '@/components/workspace/WorkspaceKit';
import {WorkspaceTabs} from '@/components/workspace/WorkspaceTabs';
import {TaxonomyManager} from '@/components/workspace/TaxonomyManager';
import {TagManager} from '@/components/workspace/TagManager';
import '@/styles/taxonomy-admin.css';
const sections:{key:string;title:string;kind?:TaxonomyKind}[]=[{key:'topics',title:'Topics and subtopics',kind:'topic'},{key:'content-labels',title:'Content labels',kind:'content_label'},{key:'report-categories',title:'Report categories',kind:'report_category'},{key:'research-categories',title:'Research categories',kind:'research_category'},{key:'gallery-categories',title:'Gallery categories',kind:'gallery_category'},{key:'tags',title:'Tags'}];
export default async function Page({params,searchParams}:{params:Promise<{section:string}>;searchParams:Promise<{q?:string;sort?:string;usage?:string;page?:string;pageSize?:string}>}){
 await requireWorkspaceUser('taxonomy.manage');const {section}=await params,current=sections.find(s=>s.key===section);if(!current)notFound();
 const query=await searchParams,q=(query.q||'').slice(0,80),sort=query.sort==='name'?'name':'usage';
 const categories=current.kind?await privateApi<TaxonomyAdmin>('/admin/taxonomy'):null,tags=current.kind?null:await privateApi<TaxonomyTags>('/admin/taxonomy/tags?'+new URLSearchParams({q,sort,usage:query.usage==='unused'?'unused':'',page:query.page||'1',pageSize:['50','100'].includes(query.pageSize||'')?query.pageSize!:'25'}));
 return <><PageHead title={section==='tags'?'Tags':'Taxonomy'} crumbs={section==='tags'?[{label:'Taxonomy',href:'/admin/taxonomy/topics'},{label:'Tags'}]:undefined}
  desc={section==='tags'?'Find, rename and merge tags used across published and editorial content.':'Reorder topics and categories. Move content to another category before removing a category in use.'}/><WorkspaceTabs label="Category types" active={section}>{sections.map(s=><Link prefetch={false} key={s.key} href={'/admin/taxonomy/'+s.key} aria-current={s.key===section?'page':undefined}>{s.title}</Link>)}</WorkspaceTabs>{current.kind&&categories?<TaxonomyManager key={section} initial={categories} kind={current.kind}/>:tags&&<TagManager key={q+'|'+sort} initial={tags} q={q} sort={sort}/>}</>;
}
