import {sectionImage} from '@/lib/cms-public';
import {headers} from 'next/headers';
import {publicPlatformConfig} from '@/lib/platform-config';
import {publicationBrand} from '@/lib/page-content';
import Image from 'next/image';
import Link from 'next/link';
import {ArrowLeft,ShieldCheck,BadgeCheck,Users} from 'lucide-react';
import '@/styles/auth.css';

type AuthKind='sign-in'|'join'|'recovery'|'invitation'|'status'|'photographer'|'research';
const copy:Record<AuthKind,{title:string;description:string}>={
 photographer:{title:'Your perspective. In focus.',description:'Share your original photographs with Pakistan Strategic Forum. Our team reviews every contribution, and your work is credited to you.'},
 research:{title:'Research with purpose.',description:'Bring your scholarship to a wider conversation, with academic and PSF review.'},
 'sign-in':{title:'Welcome back to Pakistan Strategic Forum',description:'Sign in to write, submit research, review papers or manage the site.'},
 join:{title:'Your expertise. A wider conversation.',description:'Write analysis, contribute reports or submit original research to Pakistan Strategic Forum.'},
 recovery:{title:'Back to your account',description:'Secure access to your work, research and contributor workspace.'},
 invitation:{title:'Welcome to Pakistan Strategic Forum',description:'Set up your invited account and secure your workspace.'},
 status:{title:'Your work starts here',description:'Follow your application and manage your Pakistan Strategic Forum account.'},
};
export async function AuthFrame({children,wide=false,panel=true,kind='sign-in'}:{children:React.ReactNode;wide?:boolean;panel?:boolean;kind?:AuthKind}){
 const [brand,configuration,asideImage]=await Promise.all([publicationBrand(),publicPlatformConfig(await headers()),sectionImage('join.aside')]);
 const research=configuration.modules.research.enabled,text={...copy[kind]};
 if(!research&&kind==='sign-in')text.description='Sign in to write, share photographs or manage the site.';
 if(!research&&kind==='join')text.description='Write analysis, contribute reports or share your original photographs with Pakistan Strategic Forum.';
 if(!research&&kind==='recovery')text.description='Secure access to your work and contributor workspace.';
 const logo=<><Image src={brand.logo} alt="" width={48} height={48}/><span>{brand.name}</span></>;
 return <div className={'auth-page'+(wide||!panel?' auth-page-wide':'')}>
  <aside className="auth-rail" aria-label="Pakistan Strategic Forum">{asideImage&&<><img className="auth-rail-photo" src={asideImage.url} alt="" width={asideImage.width||1200} height={asideImage.height||1600}/><div className="auth-rail-photo-shade"/></>}
   <Link className="auth-rail-brand" href="/" aria-label={brand.name+', home'}>{logo}</Link>
   <div className="auth-rail-copy"><h2>{text.title}</h2><p>{text.description}</p>
    <ul role="list"><li><ShieldCheck size={20} aria-hidden/><span>Secure access with two-factor authentication</span></li><li><BadgeCheck size={20} aria-hidden/><span>Profiles for approved contributors</span></li><li><Users size={20} aria-hidden/><span>Editorial review at every stage</span></li></ul>
   </div>
   <p className="auth-rail-copyright">© 2019–{new Date().getFullYear()} {brand.name}</p>
  </aside>
  <div className="auth-content"><div className="auth-site-brand"><Link href="/" aria-label={brand.name+', home'}>{logo}</Link></div>
   <Link className="auth-back" href="/"><ArrowLeft size={16} aria-hidden/>Back to the website</Link>
   <div className="auth-content-inner">{panel?<section className={'auth-panel'+(wide?' auth-wide':'')}>{children}</section>:children}</div>
   <p className="auth-copyright">© 2019–{new Date().getFullYear()} {brand.name}. All rights reserved.</p>
  </div>
 </div>;
}
