import {Fragment,type ReactNode} from 'react';
import {safeEditorialLink} from '../../../shared/editor-content';
type Node={type?:string;text?:string;content?:Node[];marks?:{type?:string;attrs?:Record<string,unknown>}[]};
function render(node:Node,key:number):ReactNode{
 const children=node.content?.map(render);
 if(node.type==='text'){let value:ReactNode=node.text||'';for(const mark of node.marks||[]){if(mark.type==='bold')value=<strong>{value}</strong>;else if(mark.type==='italic')value=<em>{value}</em>;else if(mark.type==='link'&&typeof mark.attrs?.href==='string'){const href=safeEditorialLink(mark.attrs.href);if(href)value=<a href={href} rel="noopener noreferrer">{value}</a>;}}return <Fragment key={key}>{value}</Fragment>;}
 switch(node.type){case 'doc':return <Fragment key={key}>{children}</Fragment>;case 'paragraph':return <p key={key}>{children}</p>;case 'bulletList':return <ul key={key}>{children}</ul>;case 'orderedList':return <ol key={key}>{children}</ol>;case 'listItem':return <li key={key}>{children}</li>;case 'hardBreak':return <br key={key}/>;default:return null;}
}
export function ExecutiveSummary({doc,text}:{doc?:Record<string,unknown>|null;text:string}){return doc?<div className="executive-summary-content">{render(doc as Node,0)}</div>:<p className="preserve-lines">{text}</p>;}
