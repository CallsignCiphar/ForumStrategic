import {hasContributorWorkspacePermissions} from '../../../shared/workspace-access';
export type PlatformRole={id:string;key:string;name:string;description:string;color?:string;permissions:string[];rank:number;system:boolean;version:number;userCount:number;updatedAt:string};
export const permissionLabel=(value:string)=>value==='users.delete'?'Remove and restore accounts':value.split(".").slice(1).join(" ").replaceAll("_"," ").replace(/^./,s=>s.toUpperCase());

export function accountRank(user:{roles:string[];platformRoles:{rank:number}[]}){
 const ranks:Record<string,number>={reader:0,contributor:1,reviewer:1,editor:2,moderator:3,admin:4,super_admin:5};
 return Math.max(0,...user.roles.map(r=>ranks[r]||0),...user.platformRoles.map(r=>r.rank));
}

export const hasContributorWorkspace=(user:{permissions:string[]})=>hasContributorWorkspacePermissions(user.permissions);

export const ROLE_COLORS=['green','blue','amber','red','slate','olive'] as const;
export type RoleColor=typeof ROLE_COLORS[number];
export const PERMISSION_GROUPS:Record<string,string>={dashboard:'Dashboard',analytics:'Analytics',users:'Users',applications:'Applications',roles:'Roles',articles:'Articles',reports:'Reports',research:'Research',gallery:'Gallery',newsroom:'Newsroom',factchecks:'Fact checks',featured:'Featured',taxonomy:'Taxonomy',globe:'Global Watch',ads:'Advertising',inbox:'Inbox',cards:'ID cards',cms:'Page CMS',navigation:'Navigation',media:'Media',logs:'Activity logs',settings:'Settings'};
export const ROLE_DESCRIPTIONS:Record<string,string>={admin:'Manage editorial work, contributors and platform content.',article_writer:'Write and submit articles and reports.',research_writer:'Submit research papers and reports.',approver:'Review assigned research; write articles and reports.',photographer:'Upload original photographs for editorial review.',expert:'Publish as a PSF Expert and contribute articles and reports.',super_admin:'Manage the platform, roles, security and settings.'};
export const REVIEWER_CONFLICTS=['research.see_identities','research.view_all','research.screen','research.assign','research.final_decide','research.publish'];
export function roleRequirements(roles:Pick<PlatformRole,'key'|'permissions'>[],legacy:string[]=[]){const p=new Set(roles.flatMap(r=>r.permissions)),expert=roles.some(r=>r.key==='expert'),reviewer=p.has('research.review')||legacy.includes('reviewer'),research=roles.some(r=>r.key==='research_writer')||legacy.includes('contributor');return {expert,reviewer,research,contributor:reviewer||research||roles.some(r=>r.key==='article_writer'||r.key==='expert'),bioMax:expert?120:160};}
