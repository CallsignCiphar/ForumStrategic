import {SocialLinks} from './SocialLinks';
import type {SocialChannel,Topic} from '@psf/contracts';
import type {PublicPlatformConfig} from '@/lib/platform-config';
import type {PageSnapshot,LinkValue} from '@psf/site-content';
import {pageValues} from '@/lib/page-values';
import {CookieSettingsButton} from './CookieConsent';
import {StaticImage as Image} from './StaticImage';
import Link from 'next/link';
import {siteHref,topicHref} from '@/lib/site';
export function Footer({topics,general,social=[],content,logo}:{topics:Topic[];general:PublicPlatformConfig['general'];social?:SocialChannel[];content:PageSnapshot;logo?:string}){
 const v=pageValues(content),siteName=general.siteName,year=new Intl.DateTimeFormat('en-GB',{year:'numeric',timeZone:'Asia/Karachi'}).format(new Date()),action=v.link('action');
 const groups=[{title:v.text('topicsTitle'),links:topics.filter(t=>t.showInNav!==false).map(t=>({label:t.name,href:topicHref(t.slug)}))},...v.rows<{title:string;links:LinkValue[]}>('columns')];
 const copyright=v.text('copyright').replaceAll('{year}',String(year)).replaceAll('{siteName}',siteName);
 return <footer className="site-footer"><div className="container footer-top"><Link href={siteHref('/')} className="footer-brand" aria-label={siteName+', home'}><Image src={logo||"/brand/psf-emblem-300.png"} alt="" width={48} height={48} sizes="48px"/><span className="footer-name">{siteName==='Pakistan Strategic Forum'?<><span>Pakistan</span>{" "}<span>Strategic Forum</span></>:<span>{siteName}</span>}</span></Link><p className="footer-about">{v.text('mission')}</p><Link className="btn btn-light" href={action.href}>{action.label}</Link></div>
 <div className="container footer-columns">{groups.filter(g=>g.links.length>0).map((g,i)=><nav key={i} className="footer-col" aria-label={g.title}><h2>{g.title}</h2><ul>{g.links.map((a,j)=><li key={j}><Link href={a.href}>{a.label}</Link></li>)}</ul></nav>)}</div>{social.some(channel=>channel.footer)&&<div className="container footer-social"><SocialLinks channels={social} placement="footer"/></div>}<div className="footer-bottom"><div className="container footer-bottom-inner"><p>{copyright}</p><div className="footer-bottom-actions"><CookieSettingsButton/><a href="#main">{v.text('backToTop')}</a></div></div></div></footer>;
}
