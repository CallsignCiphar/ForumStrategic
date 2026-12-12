import Link from 'next/link';
import {ArrowRight} from 'lucide-react';
import {Card} from './WorkspaceKit';
import {RESEARCH_BOARD_GROUPS,type ResearchBoardCounts} from '../../../../shared/research-dashboard';
export function ResearchStatusBoard({counts,reviewer=false}:{counts:ResearchBoardCounts;reviewer?:boolean}){
 return <Card title={reviewer ? "Assigned research" : "Research pipeline"} desc={reviewer ? "Author details follow each paper’s review model." : undefined}
  action={<Link prefetch={false} href={reviewer ? '/portal/reviews' : '/portal/research'} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">{reviewer ? 'View reviews' : 'My Research'}<ArrowRight className="size-4" aria-hidden /></Link>}>
  <dl className={'grid grid-cols-2 sm:grid-cols-3 gap-2 m-0 ' + (RESEARCH_BOARD_GROUPS.length === 6 ? 'lg:grid-cols-6' : '')}>{RESEARCH_BOARD_GROUPS.map((group, index) => <div key={group.key} data-status={group.key} className={'min-w-0 rounded-2xl p-3.5 ' + (counts[group.key] ? 'bg-mint-100' : 'bg-canvas')}><span className="block text-[11px] font-bold text-ink-400 tabular-nums" aria-hidden>{index + 1}</span><div className="flex flex-col-reverse"><dt className="text-[12.5px] text-ink-600 leading-snug wrap-anywhere">{group.label}</dt><dd className="m-0 font-serif text-[28px] font-semibold tabular-nums leading-tight">{counts[group.key].toLocaleString('en-GB')}</dd></div></div>)}</dl>
 </Card>;
}
