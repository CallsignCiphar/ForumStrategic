"use client";
import Link from 'next/link';
import {useFeatures} from '@/components/FeaturesProvider';
import {usePathname,useSearchParams} from 'next/navigation';
import {useEffect,useState} from 'react';
import {LayoutDashboard,FileText,BookOpen,GraduationCap,ListChecks,Settings,Users,KeyRound,Newspaper,Star,Globe2,FolderTree,Bell,IdCard,Inbox,Megaphone,ChartNoAxesCombined,History,ChevronDown,Camera,type LucideIcon} from 'lucide-react';
import type {AccountUser} from '@/lib/auth-client';
import type {AdminAction} from '@psf/contracts';
type Item={label:string;href:string;permission?:string;allPermissions?:string[];badge?:string[];superOnly?:boolean};
type Group=Item&{icon:LucideIcon;children?:Item[];match?:string[]};
const editorial=(family:string,research=false):Item[]=>[
 {label:'All',href:`/admin/${family}?status=`},
 ...(research?[{label:'New submissions',status:'submitted,desk_review',badge:['research-new']},{label:'Under review',status:'in_review'},{label:'Revisions requested',status:'revisions_requested,returned_formatting,minor_edits'},{label:'Editor decision needed',status:'editor_decision',badge:['research-decisions']},{label:'Awaiting final approval',status:'awaiting_approval,approved',badge:['research-approval']}]:[{label:'Pending review',status:'submitted,desk_review,in_review',badge:[family]}]).map(({status,...rest})=>({...rest,href:`/admin/${family}?status=${status}`})),
 ...[['Published', 'published'],['Scheduled','scheduled'],...research?[]:[['Changes requested','revisions_requested,returned_formatting,minor_edits']],['Rejected','rejected'],['Drafts','draft,unpublished'],...research?[['Withdrawn','withdrawn']]:[],['Deleted','deleted']].map(([label,status])=>({label:!research&&label==='Published'?'Live':label,href:`/admin/${family}?status=${status}`})),
 ...research?[{label:'Overdue reviews',href:'/admin/research?status=&review=overdue',badge:['overdue']}]:[]
];
const groups:Group[]=[
 {label:'Overview',href:'/admin',icon:LayoutDashboard},
 {label:'Analytics',href:'/admin/analytics',permission:'analytics.view',icon:ChartNoAxesCombined},
 {label:'Users',href:'/admin/users',permission:'users.view|applications.view',match:['/admin/users','/admin/applications'],icon:Users,badge:['applications'],children:[
  {label:'All users',href:'/admin/users',permission:'users.view'},
  {label:'Account deletion requests',href:'/admin/users/requests',allPermissions:['users.view','users.edit'],badge:['deletion-requests']},
  {label:'Pending applications',href:'/admin/applications?status=pending',permission:'applications.view',badge:['applications']},
  ...[['Article Writers','article_writer'],['Research Writers','research_writer'],['Approvers','approver'],['Experts','expert'],['Photographers','photographer']].map(([label,role])=>({label,href:'/admin/users?role='+role,permission:'users.view'})),
  {label:'Staff and admins',href:'/admin/users?access=staff',permission:'users.view'},
  ...[['Invited','invited'],['Deactivated','deactivated'],['Banned','banned'],['Permanently rejected','permanently_rejected']].map(([label,status])=>({label,href:'/admin/users?status='+status,permission:'users.view'}))]},
 {label:'Roles and permissions',href:'/admin/roles',permission:'roles.view',icon:KeyRound},
 {label:'Articles',href:'/admin/articles',permission:'articles.view_all',icon:FileText,badge:['articles'],children:editorial('articles')},
 {label:'Reports',href:'/admin/reports',permission:'reports.view_all',icon:BookOpen,badge:['reports'],children:editorial('reports')},
 {label:'Research papers',href:'/admin/research',permission:'research.view_all',icon:GraduationCap,badge:['research-new','research-decisions','research-approval','overdue'],children:editorial('research',true)},
 {label:'Gallery',href:'/admin/gallery',permission:'gallery.view_all',icon:Camera,badge:['gallery'],children:[{label:'All photographs',href:'/admin/gallery'},{label:'Pending review',href:'/admin/gallery?status=pending_review'},{label:'Published',href:'/admin/gallery?status=published'},{label:'Deleted',href:'/admin/gallery?status=deleted'}]},
 {label:'Newsroom',href:'/admin/newsroom',permission:'newsroom.manage',icon:Newspaper},
 {label:'Featured and Top Stories',href:'/admin/featured',permission:'featured.manage',icon:Star,badge:['featured']},
 {label:'Taxonomy',href:'/admin/taxonomy',permission:'taxonomy.manage',icon:FolderTree,children:[['Topics','topics'],['Content labels','content-labels'],['Report categories','report-categories'],['Research categories','research-categories'],['Gallery categories','gallery-categories'],['Tags','tags']].map(([label,key])=>({label,href:'/admin/taxonomy/'+key}))},
 {label:'Global Watch',href:'/admin/global-watch',permission:'globe.manage',icon:Globe2,badge:['globe']},
 {label:'Ad management',href:'/admin/ads',permission:'ads.view',icon:Megaphone,badge:['campaigns'],children:[{label:'Campaigns',href:'/admin/ads/campaigns'},{label:'Slot calendar',href:'/admin/ads/calendar'}]},
 {label:'Inbox',href:'/admin/inbox',permission:'inbox.view',icon:Inbox,badge:['inbox'],children:[{label:'All messages',href:'/admin/inbox'},...['contact','corrections','advertise','copyright'].map(source=>({label:source[0].toUpperCase()+source.slice(1),href:'/admin/inbox?source='+source}))]},
 {label:'ID cards',href:'/admin/id-cards',permission:'cards.view',icon:IdCard},
 {label:'CMS',href:'/admin/cms',permission:'cms.edit|navigation.manage|media.manage',icon:FileText,children:[
  {label:'Pages',href:'/admin/cms/pages',permission:'cms.edit'},
  {label:'Navigation',href:'/admin/cms/pages/navigation',permission:'navigation.manage'},
  {label:'Footer',href:'/admin/cms/pages/footer',permission:'navigation.manage'},
  {label:'Section images',href:'/admin/cms/pages/section-images',permission:'cms.edit'},
  {label:'Collaborators',href:'/admin/cms/pages/collaborators',permission:'cms.edit'},
  {label:'Social links',href:'/admin/cms/social',permission:'navigation.manage'},
  {label:'Videos',href:'/admin/cms/videos',permission:'cms.edit'},
  {label:'Media library',href:'/admin/cms/media',permission:'media.manage'},
  {label:'Brand assets',href:'/admin/cms/pages/branding',permission:'cms.edit'}]},
 {label:'Activity logs',href:'/admin/activity-logs',permission:'logs.view',superOnly:true,icon:History},
 {label:'Settings',href:'/admin/settings',permission:'settings.manage',superOnly:true,icon:Settings},
 {label:'Notifications',href:'/admin/notifications',icon:Bell},
];
const pathMatches=(path:string,target:string)=>path===target||target!=='/admin'&&path.startsWith(target+'/');
export function adminNavigation(user:AccountUser){const permitted=(i:Item)=>(!i.permission||i.permission.split('|').some(p=>user.permissions.includes(p)))&&(!i.allPermissions||i.allPermissions.every(p=>user.permissions.includes(p)))&&(!i.superOnly||user.roles.includes('super_admin')||user.platformRoles.some(r=>r.key==='super_admin'));
 return groups.filter(permitted).filter(i=>!user.permissions.includes('research.review')||!['/admin/articles','/admin/reports','/admin/research'].includes(i.href)).map(g=>({...g,children:g.children?.filter(permitted)})).filter(g=>!g.children||g.children.length);
}
export function adminPageTitle(path:string,user:AccountUser){if(path.startsWith('/admin/account'))return 'Account';const group=adminNavigation(user).find(g=>(g.match||[g.href]).some(h=>pathMatches(path,h)));return group?.children?.toSorted((a,b)=>b.href.length-a.href.length).find(c=>pathMatches(path,c.href.split('?')[0])&&c.href.split('?')[0]!==group.href)?.label||group?.label||'Overview';}
export function AdminNavigation({user,counts,collapsed,onExpand}:{user:AccountUser;counts:AdminAction[];collapsed:boolean;onExpand:()=>void}){
 const {research}=useFeatures();
 const path=usePathname(),search=useSearchParams(),items=adminNavigation(user),current=items.find(g=>(g.match||[g.href]).some(h=>pathMatches(path,h))),[expanded,setExpanded]=useState<Record<string,boolean>>({});
 useEffect(()=>{setExpanded(current?.children?{[current.href]:true}:{});},[path,search,current?.href]);
 const count=(keys?:string[])=>counts.filter(c=>keys?.includes(c.key)).reduce((n,c)=>n+c.count,0);
 const badge=(i:Item)=>count(i.badge)>0?<span className="workspace-nav-badge" aria-label={count(i.badge)+' need attention'}>{count(i.badge)>99?'99+':count(i.badge)}</span>:null;
 function activeChild(children:Item[]){return children.filter(c=>{const [pathname,query]=c.href.split('?');if(!pathMatches(path,pathname))return false;const q=new URLSearchParams(query);return [...q].every(([k,v])=>{const actual=search.get(k)??(k==='status'&&['/admin/articles','/admin/reports','/admin/research'].includes(path)?path==='/admin/research'?'submitted,desk_review':'submitted,desk_review,in_review':'');return actual===v;});}).sort((a,b)=>b.href.length-a.href.length)[0]?.href;}
 return <nav aria-label="Workspace"><ul role="list">{items.map((g,index)=>{const sectionOf=(href:string)=>['/admin/users','/admin/roles'].includes(href)?'People':['/admin/articles','/admin/reports','/admin/research','/admin/newsroom','/admin/gallery','/admin/featured','/admin/taxonomy'].includes(href)?'Content':['/admin/global-watch','/admin/ads','/admin/inbox','/admin/id-cards'].includes(href)?'Operations':['/admin/cms','/admin/activity-logs','/admin/settings','/admin/notifications'].includes(href)?'Site':null;const group=sectionOf(g.href),section=group&&group!==sectionOf(items[index-1]?.href||'')?group:null;const label=g.href==='/admin/research'&&!research?g.label+' (off)':g.label;const id='nav-'+g.href.replaceAll('/','-'),open=!!expanded[g.href],active=current?.href===g.href,childActive=g.children?activeChild(g.children):null;return <li key={g.href}>{section&&!collapsed&&<span className="workspace-nav-section">{section}</span>}{g.children?<><button className="workspace-nav-parent" aria-expanded={!collapsed&&open} aria-controls={id} title={collapsed?label:undefined} aria-label={label} data-active={active||undefined} onClick={()=>{if(collapsed){onExpand();setExpanded(s=>({...s,[g.href]:true}));}else setExpanded(s=>({...s,[g.href]:!s[g.href]}));}}><g.icon size={18} aria-hidden/><span>{label}</span>{badge(g)}<ChevronDown className="workspace-nav-chevron" size={14} aria-hidden/></button><ul id={id} role="list" className="workspace-subnav" hidden={collapsed||!open}>{g.children.map(c=><li key={c.href}><Link prefetch={false} href={c.href} aria-current={c.href===childActive?'page':undefined}><span>{c.label}</span>{badge(c)}</Link></li>)}</ul></>:<Link prefetch={false} href={g.href} aria-current={active?'page':undefined} aria-label={g.label} title={collapsed?g.label:undefined}><g.icon size={18} aria-hidden/><span>{label}</span>{badge(g)}</Link>}</li>;})}</ul></nav>;
}
