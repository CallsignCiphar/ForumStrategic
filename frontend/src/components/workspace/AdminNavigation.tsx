"use client";
import Link from 'next/link';
import clsx from 'clsx';
import {useFeatures} from '@/components/FeaturesProvider';
import {usePathname,useSearchParams} from 'next/navigation';
import {useEffect,useState} from 'react';
import {LayoutDashboard,FileText,ScrollText,GraduationCap,Settings,Users,UserCog,Newspaper,Star,Globe2,FolderTree,Bell,BadgeCheck,Inbox,Megaphone,BarChart3,Activity,ChevronDown,Images,PanelsTopLeft,type LucideIcon} from 'lucide-react';
import type {AccountUser} from '@/lib/auth-client';
import type {AdminAction} from '@psf/contracts';
type Item={label:string;href:string;permission?:string;allPermissions?:string[];badge?:string[];superOnly?:boolean};
type Group=Item&{icon:LucideIcon;children?:Item[];match?:string[]};
const editorial=(family:string,research=false):Item[]=>[
 {label:'All',href:`/admin/${family}?status=`},
 ...(research?[{label:'New submissions',status:'submitted,desk_review',badge:['research-new']},{label:'Under review',status:'in_review'},{label:'Revisions requested',status:'revisions_requested,returned_formatting,minor_edits'},{label:'Editor decision needed',status:'editor_decision',badge:['research-decisions']},{label:'Awaiting final approval',status:'awaiting_approval,approved',badge:['research-approval']}]:[{label:'Pending review',status:'submitted,desk_review,in_review',badge:[family]}]).map(({status,...rest})=>({...rest,href:`/admin/${family}?status=${status}`})),
 ...[['Published', 'published'],['Scheduled','scheduled'],...research?[]:[['With author','revisions_requested,returned_formatting,minor_edits']],['Rejected','rejected'],['Drafts','draft,unpublished'],...research?[['Withdrawn','withdrawn']]:[],['Deleted','deleted']].map(([label,status])=>({label:!research&&label==='Published'?'Live':label,href:`/admin/${family}?status=${status}`})),
 ...research?[{label:'Overdue reviews',href:'/admin/research?status=&review=overdue',badge:['overdue']}]:[]
];
const groups:Group[]=[
 {label:'Overview',href:'/admin',icon:LayoutDashboard},
 {label:'Analytics',href:'/admin/analytics',permission:'analytics.view',icon:BarChart3},
 {label:'Users',href:'/admin/users',permission:'users.view|applications.view',match:['/admin/users','/admin/applications'],icon:Users,badge:['applications'],children:[
  {label:'All users',href:'/admin/users',permission:'users.view'},
  {label:'Account deletion requests',href:'/admin/users/requests',allPermissions:['users.view','users.edit'],badge:['deletion-requests']},
  {label:'Pending applications',href:'/admin/applications?status=pending',permission:'applications.view',badge:['applications']},
  ...[['Article Writers','article_writer'],['Research Writers','research_writer'],['Reviewers','academic_reviewer&role=psf_reviewer&role=approver&role=reviewer'],['Experts','expert'],['Photographers','photographer']].map(([label,role])=>({label,href:'/admin/users?role='+role,permission:'users.view'})),
  {label:'Staff and admins',href:'/admin/users?access=staff',permission:'users.view'},
  ...[['Invited','invited'],['Invitation revoked','invite_revoked'],['Deactivated','deactivated'],['Banned','banned'],['Permanently rejected','permanently_rejected']].map(([label,status])=>({label,href:'/admin/users?status='+status,permission:'users.view'}))]},
 {label:'Roles and permissions',href:'/admin/roles',permission:'roles.view',icon:UserCog},
 {label:'Articles',href:'/admin/articles',permission:'articles.view_all',icon:FileText,badge:['articles'],children:editorial('articles')},
 {label:'Reports',href:'/admin/reports',permission:'reports.view_all',icon:ScrollText,badge:['reports'],children:editorial('reports')},
 {label:'Research papers',href:'/admin/research',permission:'research.view_all',icon:GraduationCap,badge:['research-new','research-decisions','research-approval','overdue'],children:editorial('research',true)},
 {label:'Gallery',href:'/admin/gallery',permission:'gallery.view_all',icon:Images,badge:['gallery'],children:[{label:'All photographs',href:'/admin/gallery'},{label:'Pending review',href:'/admin/gallery?status=pending_review'},{label:'Published',href:'/admin/gallery?status=published'},{label:'Deleted',href:'/admin/gallery?status=deleted'}]},
 {label:'Newsroom',href:'/admin/newsroom',permission:'newsroom.manage',icon:Newspaper},
 {label:'Featured and Top Stories',href:'/admin/featured',permission:'featured.manage',icon:Star,badge:['featured']},
 {label:'Taxonomy',href:'/admin/taxonomy',permission:'taxonomy.manage',icon:FolderTree,children:[['Topics','topics'],['Content labels','content-labels'],['Report categories','report-categories'],['Research categories','research-categories'],['Gallery categories','gallery-categories'],['Tags','tags']].map(([label,key])=>({label,href:'/admin/taxonomy/'+key}))},
 {label:'Global Watch',href:'/admin/global-watch',permission:'globe.manage',icon:Globe2,badge:['globe']},
 {label:'Ad management',href:'/admin/ads',permission:'ads.view',icon:Megaphone,badge:['campaigns'],children:[{label:'Campaigns',href:'/admin/ads/campaigns'},{label:'Slot calendar',href:'/admin/ads/calendar'}]},
 {label:'Inbox',href:'/admin/inbox',permission:'inbox.view',icon:Inbox,badge:['inbox'],children:[{label:'All messages',href:'/admin/inbox'},...['contact','corrections','advertise','copyright'].map(source=>({label:source[0].toUpperCase()+source.slice(1),href:'/admin/inbox?source='+source}))]},
 {label:'ID cards',href:'/admin/id-cards',permission:'cards.view',icon:BadgeCheck},
 {label:'CMS',href:'/admin/cms',permission:'cms.edit|navigation.manage|media.manage',icon:PanelsTopLeft,children:[
  {label:'Pages',href:'/admin/cms/pages',permission:'cms.edit'},
  {label:'Navigation',href:'/admin/cms/pages/navigation',permission:'navigation.manage'},
  {label:'Footer',href:'/admin/cms/pages/footer',permission:'navigation.manage'},
  {label:'Section images',href:'/admin/cms/pages/section-images',permission:'cms.edit'},
  {label:'Collaborators',href:'/admin/cms/pages/collaborators',permission:'cms.edit'},
  {label:'Social links',href:'/admin/cms/social',permission:'navigation.manage'},
  {label:'Videos',href:'/admin/cms/videos',permission:'cms.edit'},
  {label:'Media library',href:'/admin/cms/media',permission:'media.manage'},
  {label:'Brand assets',href:'/admin/cms/pages/branding',permission:'cms.edit'}]},
 {label:'Activity logs',href:'/admin/activity-logs',match:['/admin/activity-logs','/admin/logs'],permission:'logs.view',superOnly:true,icon:Activity},
 {label:'Settings',href:'/admin/settings',permission:'settings.manage',superOnly:true,icon:Settings},
 {label:'Notifications',href:'/admin/notifications',icon:Bell},
];
const pathMatches=(path:string,target:string)=>path===target||target!=='/admin'&&path.startsWith(target+'/');
export function adminNavigation(user:AccountUser){const permitted=(i:Item)=>(!i.permission||i.permission.split('|').some(p=>user.permissions.includes(p)))&&(!i.allPermissions||i.allPermissions.every(p=>user.permissions.includes(p)))&&(!i.superOnly||user.roles.includes('super_admin')||user.platformRoles.some(r=>r.key==='super_admin'));
 return groups.filter(permitted).filter(i=>!user.permissions.includes('research.review')||!['/admin/articles','/admin/reports','/admin/research'].includes(i.href)).map(g=>({...g,children:g.children?.filter(permitted)})).filter(g=>!g.children||g.children.length);
}
// The source gives each workspace screen its own short heading in the phone toolbar.
const adminScreenTitles: Record<string, string> = {
 '/admin/account': 'My account',
 '/admin/ads': 'Campaigns',
 '/admin/ads/campaigns': 'Campaigns',
 '/admin/ads/new': 'New campaign',
 '/admin/ads/campaigns/new': 'New campaign',
 '/admin/ads/calendar': 'Slot calendar',
 '/admin/applications': 'Applications',
 '/admin/cms': 'CMS',
 '/admin/cms/pages': 'CMS',
 '/admin/cms/pages/new': 'CMS editor',
 '/admin/cms/settings': 'CMS settings',
 '/admin/cms/media': 'CMS settings',
 '/admin/cms/social': 'CMS settings',
 '/admin/featured': 'Featured',
 '/admin/featured/timeline': 'Slot timeline',
 '/admin/logs': 'Activity logs',
 '/admin/activity-logs': 'Activity logs',
 '/admin/taxonomy': 'Taxonomy',
 '/admin/taxonomy/tags': 'Tags',
 '/admin/users/invite': 'Invite user',
 '/admin/users/new': 'Invite user',
};
export function adminPageTitle(path:string,user:AccountUser){
 const title = adminScreenTitles[path];
 if (title) return title;
 if (/^\/admin\/cms\/pages\/(navigation|footer|section-images|collaborators)$/.test(path)) return 'CMS settings';
 if (/^\/admin\/cms\/pages\/[^/]+$/.test(path)) return 'CMS editor';
 if (/^\/admin\/users\/(?!requests$)[^/]+$/.test(path)) return 'User detail';
 if (/^\/admin\/applications\/[^/]+$/.test(path)) return 'Application review';
 if (/^\/admin\/roles\/(?!new$)[^/]+$/.test(path)) return 'Role editor';
 if (/^\/admin\/articles\/[^/]+$/.test(path)) return 'Article review';
 if (/^\/admin\/reports\/[^/]+$/.test(path)) return 'Report review';
 if (/^\/admin\/research\/[^/]+$/.test(path)) return 'Research paper';
 if (/^\/admin\/gallery\/[^/]+$/.test(path)) return 'Review photo';
 if (/^\/admin\/ads\/(?:campaigns\/)?[^/]+(?:\/analytics)?$/.test(path)) return 'Campaign';
 const group = adminNavigation(user).find(item => (item.match || [item.href]).some(href => pathMatches(path,href)));
 return group?.children?.toSorted((a,b)=>b.href.length-a.href.length).find(child => {
  const pathname = child.href.split('?')[0];
  return pathname !== group.href && pathMatches(path,pathname);
 })?.label || group?.label || 'Overview';
}
const sections = [
 { label: '', paths: ['/admin', '/admin/analytics'] },
 { label: 'People', paths: ['/admin/users', '/admin/roles'] },
 { label: 'Content', paths: ['/admin/articles', '/admin/reports', '/admin/research', '/admin/gallery', '/admin/newsroom', '/admin/featured', '/admin/taxonomy', '/admin/global-watch'] },
 { label: 'Operations', paths: ['/admin/ads', '/admin/inbox', '/admin/id-cards'] },
 { label: 'Site', paths: ['/admin/cms', '/admin/activity-logs', '/admin/settings', '/admin/notifications'] },
];

export function AdminNavigation({ user, counts, collapsed, onExpand, onNavigate }: {
 user: AccountUser; counts: AdminAction[]; collapsed: boolean; onExpand: () => void; onNavigate: () => void;
}) {
 const { research } = useFeatures();
 const path = usePathname();
 const search = useSearchParams();
 const items = adminNavigation(user).map(item => {
  if (research) return item;
  if (item.href === '/admin/research') return { ...item, children: undefined };
  return { ...item, children: item.children?.filter(child => !child.href.includes('role=research_writer')&&!child.href.includes('role=academic_reviewer')&&child.href!=='/admin/taxonomy/research-categories') };
 });
 const current = items.find(group => (group.match || [group.href]).some(href => pathMatches(path, href)));
 const [expanded, setExpanded] = useState<Record<string, boolean>>({});

 useEffect(() => {
  setExpanded(current?.children ? { [current.href]: true } : {});
 }, [path, search, current?.href]);

 function badge(item: Item, active: boolean, child = false) {
  const count = counts.filter(action => item.badge?.includes(action.key)).reduce((total, action) => total + action.count, 0);
  if (!count || collapsed) return null;
  return <span aria-label={`${count} need attention`} className={child ? 'shrink-0 text-[11px] font-bold text-mint-300' : clsx(
   'grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1.5 text-[11px] font-bold tabular-nums',
   active ? 'bg-brand-800 text-white' : 'bg-mint-500 text-brand-950',
  )}>{count > 99 ? '99+' : count}</span>;
 }

 function activeChild(children: Item[]) {
  return children.filter(child => {
   const [pathname, query] = child.href.split('?');
   if (!pathMatches(path, pathname)) return false;
   return [...new URLSearchParams(query)].every(([key, value]) => {
    const editorialDefault = path === '/admin/research' ? 'submitted,desk_review'
     : ['/admin/articles', '/admin/reports'].includes(path) ? 'submitted,desk_review,in_review' : '';
    return (search.get(key) ?? (key === 'status' ? editorialDefault : '')) === value;
   });
  }).sort((a, b) => b.href.length - a.href.length)[0]?.href;
 }

 return (
  <nav aria-label="Workspace" className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-3 [scrollbar-width:none]">
   {sections.map(({ label: heading, paths }) => {
    const group = items.filter(item => paths.includes(item.href));
    if (!group.length) return null;
    return (
     <div key={heading}>
      {heading && !collapsed && <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/50">{heading}</p>}
      <ul className="space-y-0.5">
       {group.map(item => {
        const label = item.href === '/admin/research' && !research ? item.label + ' (off)' : item.label;
        const active = current?.href === item.href;
        const open = !collapsed && (expanded[item.href] ?? active);
        const id = 'nav-' + item.href.replaceAll('/', '-');
        const rowClass = clsx('group flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] font-medium transition',
         active ? 'bg-white text-brand-900 shadow-soft' : 'text-white/75 hover:bg-white/8 hover:text-white');
        const row = <><item.icon className={clsx('size-[18px] shrink-0', active ? 'text-brand-700' : 'text-white/55 group-hover:text-white')} aria-hidden />
         {!collapsed && <span className="flex-1 truncate">{label}</span>}{badge(item, active)}</>;
        if (!item.children) {
         return <li key={item.href}><Link prefetch={false} href={item.href} className={rowClass} aria-current={active ? 'page' : undefined}
          aria-label={label} title={collapsed ? label : undefined} onClick={onNavigate}>{row}</Link></li>;
        }
        const childActive = active ? activeChild(item.children) : null;
        return (
         <li key={item.href}>
          <button type="button" className={rowClass} aria-expanded={open} aria-controls={id} aria-label={label}
           title={collapsed ? label : undefined} onClick={() => {
            if (collapsed) onExpand();
            setExpanded(value => ({ ...value, [item.href]: !open }));
           }}>
           {row}
           {!collapsed && <ChevronDown className={clsx('size-3 shrink-0 transition-transform', active ? 'text-brand-700' : 'text-white/55',
            open ? 'rotate-180' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100')} aria-hidden />}
          </button>
          <ul id={id} hidden={!open} className="mt-1 mb-2 ml-[30px] space-y-0.5 border-l border-white/15 pl-3">
           {item.children.map(child => <li key={child.href}><Link prefetch={false} href={child.href} onClick={onNavigate}
            aria-current={child.href === childActive ? 'page' : undefined}
            className={clsx('flex min-h-9 items-center justify-between gap-2 rounded-lg px-3 py-1 text-[13.5px]',
             child.href === childActive ? 'bg-white/10 text-white' : 'text-white/65 hover:bg-white/5 hover:text-white')}>
            {child.label}{badge(child, false, true)}
           </Link></li>)}
          </ul>
         </li>
        );
       })}
      </ul>
     </div>
    );
   })}
  </nav>
 );
}
