import type {FieldValue} from './index';
/** Native About sections retain existing content keys, media references and live data. */
export const ABOUT_SECTIONS=[
 {value:'hero',label:'Introduction',type:'Hero'},
 {value:'coverage',label:'Who we are',type:'Image and text'},
 {value:'work',label:'What we do',type:'Cards'},
 {value:'desks',label:'Our desks',type:'Live topics'},
 {value:'numbers',label:'By the numbers',type:'Live statistics'},
 {value:'timeline',label:'Our journey',type:'Timeline'},
 {value:'standards',label:'How we work',type:'Cards'},
 {value:'values',label:'Our motto',type:'Rich text'},
 {value:'funding',label:'Independence and funding',type:'Rich text'},
 {value:'participate',label:'Work with us',type:'Cards'},
] as const;
export type AboutSection=typeof ABOUT_SECTIONS[number]['value'];
const id=(n:number)=>'30000000-0000-4000-8000-'+String(n).padStart(12,'0');
const native=(section:AboutSection,n:number)=>({id:id(n),kind:'ABOUT_SECTION',section});
export function defaultAboutLayout():Record<string,FieldValue>[]{return [
 native('hero',1),native('coverage',2),native('work',3),native('desks',4),native('timeline',5),native('standards',6),native('values',7),
 {id:id(8),kind:'COLLABORATORS',title:'Our collaborators'},
 {id:id(9),kind:'FAQS',title:'Frequently asked',items:[
  {question:'Who writes for Pakistan Strategic Forum?',answer:'Scholars, practitioners, students and journalists. Contributors apply and are approved by PSF before submitting through their workspace.'},
  {question:'How do you decide what to publish?',answer:'Editors look for evidence, originality and relevance to Pakistan’s security. Opinion is labelled as opinion.'},
  {question:'Is Pakistan Strategic Forum political?',answer:'PSF is apolitical. Domestic party politics has no place in our work.'},
  {question:'How do I report a mistake?',answer:'Use the [error report form](/corrections) and tell us which page has the mistake and what is wrong.'},
  {question:'Can I republish your work?',answer:'Read the [Copyright Policy](/copyright) and contact the editorial team before full republication.'},
 ]},native('funding',10),native('participate',11),
];}
/** A read-time additive layout; never mutates an old CMS document or its revisions. */
export function legacyAboutLayout(){const blocks=defaultAboutLayout();blocks.splice(4,0,native('numbers',12));return blocks;}
export function aboutBlockLabel(block:Record<string,FieldValue>){return block.kind==='ABOUT_SECTION'?ABOUT_SECTIONS.find(section=>section.value===block.section)?.label||'About section':String(block.title||'Untitled block');}
export function researchDestination(href:string){
 let path=href;
 if(/^https?:\/\//i.test(href)){try{const url=new URL(href),host=url.hostname.toLowerCase();if(['research.forumstrategic.com','research.localhost'].includes(host))return true;if(!['forumstrategic.com','www.forumstrategic.com','staging.forumstrategic.com','localhost','www.localhost'].includes(host))return false;path=url.pathname+url.search+url.hash;}catch{return false;}}
 return /^\/(?:research(?:[/?#]|$)|join\/research(?:[/?#]|$)|portal\/research(?:[/?#]|$)|policies\/peer-review(?:[/?#]|$))/.test(path);
}
/** Public module projection only; the saved editorial document remains unchanged. */
export function withoutResearchSentences(text:string){return text.split(/\n\s*\n/).map(paragraph=>paragraph.split(/(?<=[.!?]) +/).filter(sentence=>!/(?:research|peer[ -]review|double[ -]blind)/i.test(sentence)).join(' ')).filter(Boolean).join('\n\n');}
