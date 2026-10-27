import Link from 'next/link';
import type {NewsroomFeed} from '@psf/contracts';
import {coverageRegions} from '@/lib/coverage';
import {CoverageMapLink} from '@/components/CoverageMapLink';
import {PublicAd} from '@/components/PublicAd';
export function NewsroomRegions({regions,title='Most active regions this week',empty='No published updates in this period.',link={href:'/global-watch',label:'Explore Global Watch'}}:{regions:NewsroomFeed['regions'];title?:string;empty?:string;link?:{href:string;label:string}}){return <div className="newsroom-sidebar"><aside className="newsroom-regions" aria-labelledby="newsroom-regions-heading"><h2 id="newsroom-regions-heading">{title}</h2>{regions.length?<ol role="list">{regions.map(region=><li key={region.region}><Link href={'/newsroom?'+new URLSearchParams({region:region.region,range:'7'})}><span>{coverageRegions.find(value=>value.id===region.region)?.name||region.region}</span><strong>{region.count}<span className="sr-only"> updates</span></strong></Link></li>)}</ol>:<p>{empty}</p>}<Link href={link.href} className="text-link">{link.label} →</Link><PublicAd slotKey="newsroom_sidebar" display="desktop"/></aside><CoverageMapLink/></div>;}
