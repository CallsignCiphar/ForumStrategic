"use client";
import {useId,useRef,useState,type ReactNode} from 'react';
import Link from 'next/link';
import {WorkspaceTabs} from './WorkspaceTabs';
import {ArrowDown,ArrowUp,Search,Trash2} from 'lucide-react';
import {CollaboratorLogo} from '../CollaboratorLogo';
import {FULL_LOGO,LOGO_ZOOM,type LogoFrame,CMS_SECTION_IMAGES,emptyField,pageImageKey,type ContentField,type FieldValue,type ImageValue,type PageDocument,type PageSnapshot,type PageTemplate} from '@psf/site-content';
import './cms-settings-fields.css';
const TABS=[['navigation','Header navigation','/admin/cms/pages/navigation','navigation.manage'],['footer','Footer navigation','/admin/cms/pages/footer','navigation.manage'],['section-images','Section images','/admin/cms/pages/section-images','cms.edit'],['collaborators','Collaborators','/admin/cms/pages/collaborators','cms.edit'],['social','Social links','/admin/cms/social','navigation.manage'],['media','Media library','/admin/cms/settings?tab=media','media.manage'],['global','Global settings','/admin/cms/settings?tab=global','settings.manage']] as const;
export const isCMSSettingsPage=(key:string)=>['navigation','footer','section-images','collaborators'].includes(key);
export function CMSSettingsTabs({current,permissions}:{current:string;permissions:string[]}) {
 return <WorkspaceTabs label="CMS settings" active={current} className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 mb-5">
   {TABS.filter(tab=>permissions.includes(tab[3])).map(([key,label,href])=>
     <Link key={key} href={href} aria-current={current===key?'page':undefined}
       className={'shrink-0 rounded-full font-semibold inline-flex items-center gap-2 transition h-10 px-4 text-[14px] '+(current===key?'bg-brand-800 text-white shadow-lift':'bg-white text-ink-700 shadow-soft hover:text-brand-800')}>
       {label}
     </Link>)}
 </WorkspaceTabs>;
}
type Props={template:PageTemplate;fields:PageDocument['fields'];media:PageSnapshot['media'];onChange:(key:string,value:FieldValue)=>void;renderField:(field:ContentField,value:FieldValue,onChange:(value:FieldValue)=>void)=>ReactNode};
type Row=Record<string,FieldValue>;
function useRowKeys(size:number){const prefix=useId(),next=useRef(0),keys=useRef<string[]>([]);while(keys.current.length<size)keys.current.push(prefix+'-'+next.current++);return keys;}
function switchControl(checked:boolean,label:string,onChange:(value:boolean)=>void){return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="cms-link-switch" onClick={()=>onChange(!checked)}><span aria-hidden="true"/><span className="sr-only">{checked?'Shown':'Hidden'}</span></button>;}
export function CMSSettingsFields(props:Props){
 const {template,fields,onChange,renderField}=props,definitions=template.sections.flatMap(section=>section.fields),field=(key:string)=>definitions.find(field=>field.key===key)!,control=(key:string)=>renderField(field(key),fields[key],value=>onChange(key,value));
 if(template.key==='section-images')return <SectionImages {...props}/>;
 if(template.key==='collaborators')return <CollaboratorFields {...props}/>;
 if(template.key==='footer')return <>
  <section className="cms-settings-card"><h2>Footer navigation</h2><p className="cms-settings-help">The Topics column uses current taxonomy. Edit, hide or reorder links in the other columns. Changes remain a draft until published.</p>{control('topicsTitle')}<FooterColumns {...props} field={field('columns')}/></section>
  <section className="cms-settings-card"><h2>Identity and bottom bar</h2>{['mission','action','copyright','backToTop'].map(key=><div key={key}>{control(key)}</div>)}</section>
 </>;
 return <>
  <section className="cms-settings-card"><h2>Header navigation</h2><p className="cms-settings-help">Choose the main links and their order. Dropdowns use current taxonomy. Research destinations stay hidden while the module is off.</p><LinkRows field={field('mainLinks')} value={fields.mainLinks as Row[]} onChange={value=>onChange('mainLinks',value)}/></section>
  <section className="cms-settings-card"><h2>About dropdown</h2>{control('aboutTitle')}<LinkRows field={field('aboutLinks')} value={fields.aboutLinks as Row[]} onChange={value=>onChange('aboutLinks',value)}/></section>
  <section className="cms-settings-card"><h2>Top strip</h2><div className="cms-settings-two">{['utilityLeft','utilityRight'].map(key=><div key={key}><h3>{field(key).label}</h3><LinkRows field={field(key)} value={fields[key] as Row[]} onChange={value=>onChange(key,value)}/></div>)}</div></section>
  <section className="cms-settings-card"><h2>Header actions</h2><div className="cms-settings-two">{['writeLabel','writeHref','signInLabel','dashboardLabel'].map(key=><div key={key}>{control(key)}</div>)}</div></section>
 </>;
}
function LinkRows({field,value:rows,onChange}:{field:ContentField;value:Row[];onChange:(value:FieldValue)=>void}){
 const keys=useRowKeys(rows.length),host=useRef<HTMLDivElement>(null);
 const change=(index:number,key:string,value:FieldValue)=>onChange(rows.map((row,i)=>i===index?{...row,[key]:value}:row));
 function move(index:number,direction:number){const items=[...rows],to=index+direction;if(to<0||to>=items.length)return;[items[index],items[to]]=[items[to],items[index]];[keys.current[index],keys.current[to]]=[keys.current[to],keys.current[index]];onChange(items);}
 function remove(index:number){keys.current.splice(index,1);onChange(rows.filter((_,i)=>i!==index));requestAnimationFrame(()=>host.current?.querySelector<HTMLElement>('[data-add-link]')?.focus());}
 return <div ref={host} className="cms-link-list"><ol role="list" aria-label={field.label}>{rows.map((row,index)=>{const name=String(row.label||'link '+(index+1));return <li key={keys.current[index]} className={row.visible?'':'is-hidden'}><div className="cms-link-row">
  <label><span className="sr-only">Label for {name}</span><input required maxLength={80} value={String(row.label)} onChange={event=>change(index,'label',event.target.value)}/></label>
  <label><span className="sr-only">Destination for {name}</span><input required maxLength={500} spellCheck={false} value={String(row.href)} onChange={event=>change(index,'href',event.target.value)}/></label>
  <div className="cms-link-row-actions"><span className="cms-link-visibility">{row.visible?'Shown':'Hidden'}</span>{switchControl(row.visible===true,'Show '+name,indexValue=>change(index,'visible',indexValue))}<button type="button" className="cms-icon-action" aria-label={'Move '+name+' up'} disabled={index===0} onClick={()=>move(index,-1)}><ArrowUp size={18} aria-hidden/></button><button type="button" className="cms-icon-action" aria-label={'Move '+name+' down'} disabled={index===rows.length-1} onClick={()=>move(index,1)}><ArrowDown size={18} aria-hidden/></button><button type="button" className="cms-icon-action cms-remove" aria-label={'Remove '+name} disabled={rows.length<=(field.min||0)} onClick={()=>remove(index)}><Trash2 size={18} aria-hidden/></button></div>
 </div><details className="cms-link-options"><summary>Dropdown and availability</summary><div>{(field.fields||[]).filter(child=>child.kind==='select').map(child=><label key={child.key}>{child.label}<select value={String(row[child.key]||'')} onChange={event=>change(index,child.key,event.target.value)}>{child.options?.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select></label>)}</div></details></li>;})}</ol>
 <button type="button" className="btn btn-outline cms-add-row" data-add-link disabled={rows.length>=(field.max||30)} onClick={()=>{const row=Object.fromEntries((field.fields||[]).map(child=>[child.key,child.key==='visible'?true:child.key==='label'?'New link':child.key==='href'?'/':emptyField(child)]));onChange([...rows,row]);requestAnimationFrame(()=>host.current?.querySelector<HTMLElement>('li:last-child input')?.focus());}}>Add link</button><p className="cms-settings-count">{rows.length} of {field.max||30} links</p>
 </div>;
}
function FooterColumns(props:Props&{field:ContentField}){
 const {fields,onChange,renderField,field}=props,columns=fields.columns as Row[],keys=useRowKeys(columns.length),host=useRef<HTMLDivElement>(null),titleField=field.fields!.find(child=>child.key==='title')!,linksField=field.fields!.find(child=>child.key==='links')!;
 function move(index:number,direction:number){const next=[...columns],to=index+direction;if(to<0||to>=next.length)return;[next[index],next[to]]=[next[to],next[index]];[keys.current[index],keys.current[to]]=[keys.current[to],keys.current[index]];onChange('columns',next);}
 return <div className="cms-footer-columns" ref={host}>{columns.map((column,index)=><section key={keys.current[index]} aria-label={'Footer column '+(index+1)}><div className="cms-footer-column-heading">{renderField(titleField,column.title,value=>onChange('columns',columns.map((row,i)=>i===index?{...row,title:value}:row)))}<div className="cms-link-row-actions"><button type="button" className="cms-icon-action" aria-label={'Move footer column '+(index+1)+' up'} disabled={index===0} onClick={()=>move(index,-1)}><ArrowUp size={18} aria-hidden/></button><button type="button" className="cms-icon-action" aria-label={'Move footer column '+(index+1)+' down'} disabled={index===columns.length-1} onClick={()=>move(index,1)}><ArrowDown size={18} aria-hidden/></button><button type="button" className="cms-icon-action cms-remove" aria-label={'Remove footer column '+(index+1)} disabled={columns.length<=(field.min||0)} onClick={()=>{keys.current.splice(index,1);onChange('columns',columns.filter((_,i)=>i!==index));requestAnimationFrame(()=>host.current?.querySelector<HTMLElement>('[data-add-column]')?.focus());}}><Trash2 size={18} aria-hidden/></button></div></div><LinkRows field={linksField} value={column.links as Row[]} onChange={value=>onChange('columns',columns.map((row,i)=>i===index?{...row,links:value}:row))}/></section>)}<button type="button" data-add-column className="btn btn-outline" disabled={columns.length>=(field.max||5)} onClick={()=>{onChange('columns',[...columns,{title:'New column',links:[]}]);requestAnimationFrame(()=>host.current?.querySelector<HTMLElement>('section:last-of-type input')?.focus());}}>Add column</button></div>;
}
function SectionImages({template,fields,media,onChange,renderField}:Props){
 const [query,setQuery]=useState(''),input=useRef<HTMLInputElement>(null),rows=CMS_SECTION_IMAGES.filter(section=>(section.page+' '+section.section).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 return <section className="cms-settings-card"><div className="cms-settings-section-heading"><div><h2>Section images</h2><p className="cms-settings-help">Published heroes and banners. Recommended dimensions preserve the intended crop; uploads are scanned and safely processed. JPEG, PNG or WebP, up to 16 MB.</p></div><label className="cms-settings-search"><span className="sr-only">Search sections</span><Search size={18} aria-hidden/><input ref={input} value={query} maxLength={100} onChange={event=>setQuery(event.target.value)} placeholder="Search page or section"/></label></div>
 <p role="status" className="cms-settings-count">{rows.length} of {CMS_SECTION_IMAGES.length} sections</p><ul role="list" className="cms-section-image-list">{rows.map(section=>{const field=template.sections.find(item=>item.key===section.key)!.fields[0],ref=fields[section.key] as ImageValue|null,image=ref&&media[pageImageKey(ref)];return <li key={section.key} aria-label={section.page+' · '+section.section}><div className="cms-settings-image-thumb">{image?<img src={image.url} alt={ref!.alt}/>:<span>PSF green texture</span>}</div><div className="cms-section-image-copy"><p>{section.page}</p><h3>{section.section}</h3><p>Recommended {section.width} × {section.height}px</p>{image?<p>Selected image · {image.width} × {image.height}px</p>:<p>No image selected; the green texture is used.</p>}</div><div className="cms-compact-image-field">{renderField(field,fields[section.key],value=>onChange(section.key,value))}</div></li>;})}</ul>
 {!rows.length&&<div className="cms-settings-empty"><p>No sections match this search.</p><button type="button" className="btn btn-outline" onClick={()=>{setQuery('');input.current?.focus();}}>Clear search</button></div>}
 <p className="cms-settings-help">Topic and category heroes are managed in Taxonomy. Article, report and research images belong to each publication.</p></section>;
}
function LogoFraming({name, logo, asset, onChange}: {
  name:string; logo:ImageValue; asset:PageSnapshot['media'][string]; onChange:(logo:ImageValue)=>void;
}) {
  const frame = logo.frame ?? FULL_LOGO;
  function setFrame(next:LogoFrame) {
    const updated = {...logo};
    if (next.zoom === FULL_LOGO.zoom && next.x === FULL_LOGO.x && next.y === FULL_LOGO.y) delete updated.frame;
    else updated.frame = next;
    onChange(updated);
  }
  return <details className="cms-logo-framing">
    <summary>Adjust logo size and crop</summary>
    <div className="cms-logo-editor">
      <div className="cms-logo-editor-preview" aria-label={'Card preview for '+name}>
        <CollaboratorLogo width={asset.width} height={asset.height} frame={frame}>
          <img src={asset.url} alt={logo.alt} className="block size-full object-contain"/>
        </CollaboratorLogo>
      </div>
      <label>Size · {frame.zoom}%<input type="range" min={LOGO_ZOOM.min} max={LOGO_ZOOM.max} value={frame.zoom}
        onChange={e=>setFrame({...frame,zoom:e.currentTarget.valueAsNumber})}/></label>
      <label>Horizontal position · {frame.x}%<input type="range" min={0} max={100} value={frame.x}
        onChange={e=>setFrame({...frame,x:e.currentTarget.valueAsNumber})}/></label>
      <label>Vertical position · {frame.y}%<input type="range" min={0} max={100} value={frame.y}
        onChange={e=>setFrame({...frame,y:e.currentTarget.valueAsNumber})}/></label>
      <button type="button" className="btn btn-outline" onClick={()=>setFrame(FULL_LOGO)}>Fit whole logo</button>
      <small>Save the draft and publish to update the card.</small>
    </div>
  </details>;
}
function CollaboratorFields({template,fields,media,onChange,renderField}:Props){
 const definition=template.sections[0].fields,title=definition.find(field=>field.key==='title')!,list=definition.find(field=>field.key==='items')!,logo=list.fields!.find(field=>field.key==='logo')!,rows=fields.items as Row[],keys=useRowKeys(rows.length),host=useRef<HTMLDivElement>(null);
 function change(index:number,key:string,value:FieldValue){onChange('items',rows.map((row,i)=>i===index?{...row,[key]:value}:row));}
 function move(index:number,direction:number){const next=[...rows],to=index+direction;if(to<0||to>=next.length)return;[next[index],next[to]]=[next[to],next[index]];[keys.current[index],keys.current[to]]=[keys.current[to],keys.current[index]];onChange('items',next);}
 return <section className="cms-settings-card" ref={host}><h2>Our collaborators</h2><p className="cms-settings-help">Approved names and logos link to each collaborator’s website. Visible entries appear on Home, About and collaborator blocks. Use a PNG or sanitised SVG up to 2 MB. The card fits the whole logo by default. Hidden entries do not appear in the public collaborator section.</p>{renderField(title,fields.title,value=>onChange('title',value))}
 {!rows.length&&<p className="cms-settings-empty">No collaborators have been added. An empty list does not show a public section.</p>}
 <ol role="list" className="cms-collaborator-list">{rows.map((row,index)=>{const ref=row.logo as ImageValue|null,asset=ref&&media[pageImageKey(ref)],name=String(row.name||'collaborator '+(index+1));return <li key={keys.current[index]} aria-label={'Collaborator '+(index+1)}><div className="cms-collaborator-preview">{asset?<CollaboratorLogo width={asset.width} height={asset.height} frame={ref!.frame}><img src={asset.url} alt={ref!.alt} className="block size-full object-contain"/></CollaboratorLogo>:<span>No logo selected</span>}</div><div className="cms-collaborator-inputs"><label>Name<input required maxLength={160} value={String(row.name)} onChange={event=>change(index,'name',event.target.value)}/></label><label>Website link<input required maxLength={500} spellCheck={false} value={String(row.href)} onChange={event=>change(index,'href',event.target.value)}/></label><div className="cms-compact-image-field" role="group" aria-label={'Logo for '+name}>{renderField(logo,row.logo,value=>change(index,'logo',value))}{ref&&asset&&<LogoFraming name={name} logo={ref} asset={asset} onChange={next=>change(index,'logo',next)}/>}</div></div><div className="cms-link-row-actions"><span className="cms-link-visibility">{row.visible?'Shown':'Hidden'}</span>{switchControl(row.visible===true,'Show '+name,value=>change(index,'visible',value))}<button type="button" className="cms-icon-action" aria-label={'Move '+name+' up'} disabled={index===0} onClick={()=>move(index,-1)}><ArrowUp size={18} aria-hidden/></button><button type="button" className="cms-icon-action" aria-label={'Move '+name+' down'} disabled={index===rows.length-1} onClick={()=>move(index,1)}><ArrowDown size={18} aria-hidden/></button><button type="button" className="cms-icon-action cms-remove" aria-label={'Remove '+name} onClick={()=>{keys.current.splice(index,1);onChange('items',rows.filter((_,i)=>i!==index));requestAnimationFrame(()=>host.current?.querySelector<HTMLElement>('[data-add-collaborator]')?.focus());}}><Trash2 size={18} aria-hidden/></button></div></li>;})}</ol>
 <button type="button" data-add-collaborator className="btn btn-outline" disabled={rows.length>=50} onClick={()=>{onChange('items',[...rows,{name:'New collaborator',href:'',logo:null,visible:false}]);requestAnimationFrame(()=>host.current?.querySelector<HTMLElement>('li:last-child input')?.focus());}}>Add collaborator</button><p className="cms-settings-count">{rows.length} of 50 collaborators</p></section>;
}
