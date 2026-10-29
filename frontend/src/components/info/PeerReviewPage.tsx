import Link from 'next/link';
import {sitePage} from '@/lib/page-content';
import {pageValues,type CopySection} from '@/lib/page-values';
import {PageCopy} from '@/components/PageCopy';
import {DocumentPage} from '@/components/policy/DocumentPage';
export async function PeerReviewPage(){
 const page=await sitePage('peer-review'),v=pageValues(page),sections=v.rows<CopySection>('sections'),primary=v.link('primary'),secondary=v.link('secondary');
 return <DocumentPage currentHref="/research/peer-review" title={v.text('title')} eyebrow={v.text('eyebrow')} accent={v.text('accent')} updated={page.publishedAt||undefined} items={sections.map((s,i)=>({id:'review-section-'+(i+1),label:`${i+1}. ${s.title}`}))}>
  <p className="pol-introduction">{v.text('lede')}</p>
  {sections.map((s,i)=><section key={i} className="pol-sec" id={'review-section-'+(i+1)} aria-labelledby={'review-section-'+(i+1)+'-h'}><h2 id={'review-section-'+(i+1)+'-h'}>{i+1}. {s.title}</h2><PageCopy text={s.body}/></section>)}
  <div className="pol-process-actions"><Link className="btn btn-primary" href={primary.href}>{primary.label}</Link><Link className="btn btn-outline" href={secondary.href}>{secondary.label}</Link></div>
 </DocumentPage>;
}
