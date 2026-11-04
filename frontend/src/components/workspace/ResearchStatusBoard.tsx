import Link from 'next/link';
import {RESEARCH_BOARD_GROUPS,type ResearchBoardCounts} from '../../../../shared/research-dashboard';
export function ResearchStatusBoard({counts,reviewer=false}:{counts:ResearchBoardCounts;reviewer?:boolean}){
 return <section className="workspace-panel research-dashboard-board"><div className="workspace-panel-header"><h2>Research status board</h2><Link href={reviewer?'/portal/reviews':'/portal/research'}>{reviewer?'View reviews':'View My Research'} →</Link></div><p>{reviewer?'Assigned papers only. Author details follow each paper’s review model.':'Your research submissions. Reports are excluded.'}</p><dl>{RESEARCH_BOARD_GROUPS.map(group=><div key={group.key} data-status={group.key}><dt>{group.label}</dt><dd>{counts[group.key].toLocaleString('en-GB')}</dd></div>)}</dl></section>;
}
