import {PublicationDate} from '@/components/PublicationSettings';
import Image from "next/image";
import Link from "next/link";
import type {CoverageItem} from "@psf/contracts";
import {formatDate} from "@/lib/format";
export function CoverageCards({items,compact=false}:{items:CoverageItem[];compact?:boolean}){return <ul role="list" className={compact?"coverage-item-list":"coverage-card-grid"}>{items.map(item=><li key={item.kind+":"+item.id}><article className="coverage-item">{item.image&&<Link href={item.href} tabIndex={-1} aria-hidden="true"><Image src={item.image.url} width={480} height={270} sizes={compact?"80px":"(max-width:767px) 100vw, 33vw"} alt=""/></Link>}<div><p className="eyebrow">{item.format} · {item.topic.name}</p><h3><Link href={item.href}>{item.title}</Link></h3>{!compact&&<p className="coverage-item-summary">{item.summary}</p>}<p className="coverage-item-meta"><span>{item.byline}</span><time dateTime={item.publishedAt}><PublicationDate value={item.publishedAt}/></time></p>{!compact&&<p className="coverage-item-places">{item.locations.map(l=>l.id.startsWith("country-")?l.countryName:l.name+", "+l.countryName).join(" · ")}</p>}</div></article></li>)}</ul>;}
