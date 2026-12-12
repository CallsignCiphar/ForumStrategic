import type {PolicyBlock,PolicySection} from './policies';

/**
 * Public projection of a policy document. The saved CMS text is never changed.
 * Corrections are not shown to the public at all. Research text is hidden while the research module is off.
 */
const RESEARCH=/research|peer[ -]?review|double[ -]blind|osint|policy briefs?|academic reviewer|reviewer|manuscript|ethics letter|orcid/i;
const CORRECTIONS=/corrections? (?:polic|note|notice|form|request)|correction request|dated (?:[“"])?correction|corrections and updates|right of reply|(?:correct|fix)(?:ed)? (?:errors|mistakes|something we got wrong)|errors are handled|report an error|\]\(\/corrections|published correction|accepted correction|substantive corrections|dated notes?\b/i;
const SWAPS:[RegExp,string][]=[
 [/articles, research papers, policy briefs, OSINT reports, reviews/g,'articles, reviews'],
 [/articles, research, maps and data/g,'articles, maps and data'],
 [/Opinion pieces, commentary and research/g,'Opinion pieces and commentary'],
 [/Opinion pieces and research reflect/g,'Opinion pieces reflect'],
 [/journalism, research, assessments/g,'journalism, assessments'],
 [/websites, PSF Research and the PSF Portal/g,'websites and the PSF Portal'],
 [/an article, paper, review or other work to PSF or PSF Research/g,'an article, review or other work to PSF'],
 [/article, paper, review or other work/g,'article, review or other work'],
 [/, research\.forumstrategic\.com/g,''],[/research\.forumstrategic\.com(?:,| and) /g,''],
 [/search engines, research indexes and archives/g,'search engines, indexes and archives'],
 [/news, analysis, explainer, opinion, research, policy brief or OSINT report/g,'news, analysis, explainer or opinion'],
 [/Editorial decisions, corrections and withdrawal/g,'Editorial decisions and withdrawal'],
 [/Corrections and right of reply/g,'Fair response'],
 [/Handling reports, corrections and legal complaints/g,'Handling reports and legal complaints'],
 [/Contact, correction, advertising and copyright forms/g,'Contact, advertising and copyright forms'],
 [/Optional correction attachments/g,'Optional error report attachments'],
];
const sentences=(text:string)=>text.split(/(?<=[.!?]["”)]?) +(?=[A-Z“"*(])/);
const swap=(text:string)=>SWAPS.reduce((value,[from,to])=>value.replace(from,to),text);
function keep(text:string,research:boolean){return !CORRECTIONS.test(text)&&(research||!RESEARCH.test(text));}
function cleanText(text:string,research:boolean){
 const value=swap(text),lead=/^\*\*([^*]+)\*\*/.exec(value);
 if(lead&&!keep(lead[1],research))return '';
 return sentences(value).filter(s=>keep(s,research)).join(' ').trim();
}
function cleanBlock(block:PolicyBlock,research:boolean):PolicyBlock|null{
 if(typeof block==='string')return cleanText(block,research)||null;
 if('list' in block){const list=block.list.map(v=>cleanText(v,research)).filter(Boolean);return list.length?{list}:null;}
 if('note' in block){const note=cleanText(block.note,research);return note?{note}:null;}
 const rows=block.table.rows.map(row=>row.map(swap)).filter(row=>row.every(cell=>keep(cell,research)));
 return rows.length?{table:{head:block.table.head,rows}}:null;
}
export function publicPolicySections(sections:PolicySection[],research:boolean):PolicySection[]{
 return sections.map(section=>({...section,title:swap(section.title)}))
  .filter(section=>!/correction|right of reply/i.test(section.id+' '+section.title)&&(research||!/research|peer[ -]?review/i.test(section.title)))
  .map(section=>({...section,body:section.body.map(block=>cleanBlock(block,research)).filter((block):block is PolicyBlock=>block!==null)}))
  .filter(section=>section.body.length>0);
}
export function publicPolicyText(text:string,research:boolean){return cleanText(text,research);}
