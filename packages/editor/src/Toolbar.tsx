"use client";
import {useEffect,useRef,useState,type ReactNode} from 'react';
import type {Editor} from '@tiptap/react';
import {
 AlignCenter,AlignJustify,AlignLeft,AlignRight,BarChart3,Bold,BookMarked,Code,ExternalLink,Highlighter,Image as ImageIcon,Images,Info,Italic,
 Link2,Link2Off,List,ListIndentDecrease,ListIndentIncrease,ListOrdered,Maximize2,MessageSquareQuote,Minimize2,Minus,Pilcrow,Quote,Redo2,RemoveFormatting,
 SquarePlay,Strikethrough,Subscript,Superscript,Table2,Underline,Undo2,Heading2,Heading3,
} from 'lucide-react';

import {leaveContainer} from './nodes';
export type ToolbarActions={onLink:()=>void;onImage:()=>void;onImageDetails:()=>void;onBlock:(kind:'pullQuote'|'callout'|'embed')=>void;onInfographic:()=>void;onFootnote:()=>void;onGallery:()=>void};
type Icon=typeof Bold;
export function Tool({icon:I,label,on,run,disabled}:{icon:Icon;label:string;on?:boolean;run:()=>void;disabled?:boolean}){
 return <button type="button" className="rt-btn" aria-label={label} title={label} aria-pressed={on} disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={run}><I size={18} aria-hidden/></button>;
}
export const Group=({children,label}:{children:ReactNode;label:string})=><div className="rt-group" role="group" aria-label={label}>{children}</div>;
/** Alignment is kept only for top-level paragraphs and headings, so the buttons follow that rule. */
function canAlign(editor:Editor){const {$from}=editor.state.selection;return $from.depth===1&&['paragraph','heading'].includes($from.parent.type.name);}
function setAlign(editor:Editor,value:string|null){const name=editor.state.selection.$from.parent.type.name;editor.chain().focus().updateAttributes(name,{textAlign:value}).run();}

export function Toolbar({footnotes=true,compact=false,editor,fullscreen,onFullscreen,...actions}:{footnotes?:boolean;compact?:boolean;editor:Editor;fullscreen:boolean;onFullscreen:()=>void}&ToolbarActions){
 const c=()=>editor.chain().focus();
 const block=editor.isActive('heading',{level:2})?'h2':editor.isActive('heading',{level:3})?'h3':editor.isActive('heading',{level:4})?'h4':'p';
 const align=canAlign(editor)?String(editor.state.selection.$from.parent.attrs.textAlign||'left'):'';
 const inList=editor.isActive('listItem');
 let protectedBlock=false;editor.state.doc.nodesBetween(editor.state.selection.from,editor.state.selection.to,node=>{if(['gallery','image','embed','table','callout'].includes(node.type.name))protectedBlock=true;});
 return <div className="rt-toolbar" role="toolbar" aria-label="Formatting">
  {!compact&&<select className="rt-select" aria-label="Text style" value={block} onChange={e=>{const value=e.target.value;if(value==='p')c().setParagraph().run();else c().setHeading({level:Number(value.slice(1)) as 2|3|4}).run();}}><option value="p">Paragraph</option><option value="h2">Heading</option><option value="h3">Subheading</option><option value="h4">Small heading</option></select>}
  <Group label="Text">
   <Tool icon={Bold} label="Bold (Ctrl+B)" on={editor.isActive('bold')} run={()=>c().toggleBold().run()}/>
   <Tool icon={Italic} label="Italic (Ctrl+I)" on={editor.isActive('italic')} run={()=>c().toggleItalic().run()}/>
   <Tool icon={Underline} label="Underline (Ctrl+U)" on={editor.isActive('underline')} run={()=>c().toggleUnderline().run()}/>
   <Tool icon={Strikethrough} label="Strikethrough" on={editor.isActive('strike')} run={()=>c().toggleStrike().run()}/>
   {!compact&&<><Tool icon={Highlighter} label="Highlight" on={editor.isActive('highlight')} run={()=>c().toggleMark('highlight').run()}/>
   <Tool icon={Code} label="Inline code" on={editor.isActive('code')} run={()=>c().toggleCode().run()}/></>}
   <Tool icon={Superscript} label="Superscript" on={editor.isActive('superscript')} run={()=>c().unsetMark('subscript').toggleMark('superscript').run()}/>
   <Tool icon={Subscript} label="Subscript" on={editor.isActive('subscript')} run={()=>c().unsetMark('superscript').toggleMark('subscript').run()}/>
  </Group>
  {!compact&&<Group label="Alignment">
   <Tool icon={AlignLeft} label="Align left" on={align==='left'} disabled={!align} run={()=>setAlign(editor,null)}/>
   <Tool icon={AlignCenter} label="Align centre" on={align==='center'} disabled={!align} run={()=>setAlign(editor,'center')}/>
   <Tool icon={AlignRight} label="Align right" on={align==='right'} disabled={!align} run={()=>setAlign(editor,'right')}/>
   <Tool icon={AlignJustify} label="Justify" on={align==='justify'} disabled={!align} run={()=>setAlign(editor,'justify')}/>
  </Group>}
  <Group label="Lists">
   {!compact&&<><Tool icon={Heading2} label="Heading" on={block==='h2'} run={()=>c().toggleHeading({level:2}).run()}/><Tool icon={Heading3} label="Subheading" on={block==='h3'} run={()=>c().toggleHeading({level:3}).run()}/></>}
   <Tool icon={List} label="Bulleted list" on={editor.isActive('bulletList')} run={()=>c().toggleBulletList().run()}/>
   <Tool icon={ListOrdered} label="Numbered list" on={editor.isActive('orderedList')} run={()=>c().toggleOrderedList().run()}/>
   <Tool icon={ListIndentDecrease} label="Decrease list indent" disabled={!inList||!editor.can().liftListItem('listItem')} run={()=>c().liftListItem('listItem').run()}/>
   <Tool icon={ListIndentIncrease} label="Increase list indent" disabled={!inList||!editor.can().sinkListItem('listItem')} run={()=>c().sinkListItem('listItem').run()}/>
  </Group>
  <Group label="Blocks">
   <Tool icon={Quote} label="Quote" on={editor.isActive('blockquote')} run={()=>c().toggleBlockquote().run()}/>
   {!compact&&<><Tool icon={MessageSquareQuote} label="Pull quote" on={editor.isActive('pullQuote')} run={()=>actions.onBlock('pullQuote')}/>
   <Tool icon={Info} label="Callout" on={editor.isActive('callout')} run={()=>actions.onBlock('callout')}/>
   {footnotes&&<Tool icon={BookMarked} label="Footnote" run={actions.onFootnote}/>}</>}
   <Tool icon={Minus} label="Divider" run={()=>{leaveContainer(editor);c().setHorizontalRule().run();}}/>
  </Group>
  <Group label="Insert">
   <Tool icon={Link2} label="Link (Ctrl+K)" on={editor.isActive('link')} run={actions.onLink}/>
   <Tool icon={Link2Off} label="Remove link" disabled={!editor.isActive('link')} run={()=>c().extendMarkRange('link').unsetLink().run()}/>
   {!compact&&<><Tool icon={ImageIcon} label="Image" run={actions.onImage}/>
   <Tool icon={BarChart3} label="Infographic" run={actions.onInfographic}/>
   <Tool icon={Images} label="Gallery" on={editor.isActive('gallery')} run={actions.onGallery}/>
   <Tool icon={SquarePlay} label="Embed a YouTube video or X post" on={editor.isActive('embed')} run={()=>actions.onBlock('embed')}/>
   <Tool icon={Table2} label="Table" disabled={editor.isActive('table')} run={()=>{leaveContainer(editor);c().insertTable({rows:3,cols:3,withHeaderRow:true}).run();}}/></>}
  </Group>
  <Group label="History">
   <Tool icon={RemoveFormatting} label="Clear formatting" run={()=>protectedBlock?c().unsetAllMarks().run():c().clearNodes().unsetAllMarks().run()}/>
   <Tool icon={Undo2} label="Undo (Ctrl+Z)" disabled={!editor.can().undo()} run={()=>c().undo().run()}/>
   <Tool icon={Redo2} label="Redo (Ctrl+Shift+Z)" disabled={!editor.can().redo()} run={()=>c().redo().run()}/>
   {!compact&&<Tool icon={fullscreen?Minimize2:Maximize2} label={fullscreen?'Exit full screen':'Full screen'} on={fullscreen} run={onFullscreen}/>}
  </Group>
 </div>;
}

/** Controls that only make sense for what is selected: a link, an image or a table. */
export function ContextBar({editor,compact,onLink,onImageDetails,onReplaceImage}:{editor:Editor;compact:boolean;onLink:()=>void;onImageDetails:()=>void;onReplaceImage:()=>void}){
 const c=()=>editor.chain().focus();
 const action=(label:string,run:()=>void,disabled=false,on?:boolean)=><button key={label} type="button" className="rt-chip" aria-pressed={on} disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={run}>{label}</button>;
 if(!compact&&editor.isActive('image')){
  const attrs=editor.getAttributes('image'),sized=attrs.kind!=='infographic';
  return <div className="rt-context" role="group" aria-label="Image options"><strong>Image</strong>
   {sized&&(['column','wide','full'] as const).map(size=>action(size==='column'?'Column width':size==='wide'?'Wide':'Full width',()=>c().updateAttributes('image',{displaySize:size}).run(),false,(attrs.displaySize||'column')===size))}
   {action('Alt text and caption',onImageDetails)}{action('Replace',onReplaceImage)}{action('Remove image',()=>c().deleteSelection().run())}
  </div>;
 }
 if(!compact&&editor.isActive('table'))return <div className="rt-context" role="group" aria-label="Table options"><strong>Table</strong>
  {action('Row above',()=>c().addRowBefore().run())}{action('Row below',()=>c().addRowAfter().run())}{action('Column left',()=>c().addColumnBefore().run())}{action('Column right',()=>c().addColumnAfter().run())}
  {action('Delete row',()=>c().deleteRow().run())}{action('Delete column',()=>c().deleteColumn().run())}{action('Merge cells',()=>c().mergeCells().run(),!editor.can().mergeCells())}{action('Split cell',()=>c().splitCell().run(),!editor.can().splitCell())}
  {action('Header row',()=>c().toggleHeaderRow().run())}{action('Delete table',()=>c().deleteTable().run())}
 </div>;
 if(editor.isActive('link')){
  const href=String(editor.getAttributes('link').href||'');
  return <div className="rt-context" role="group" aria-label="Link options"><strong>Link</strong><span className="rt-context-url">{href}</span>
   {/^(https?:\/\/|\/(?!\/))/i.test(href)&&<a className="rt-chip" href={href} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} aria-hidden/>Open</a>}
   {action('Edit link',onLink)}{action('Remove link',()=>c().extendMarkRange('link').unsetLink().run())}
  </div>;
 }
 return null;
}

export type SlashItem={label:string;icon:Icon;run:()=>void};
export function slashItems(editor:Editor,actions:ToolbarActions):SlashItem[]{
 const c=()=>editor.chain().focus();
 return [
  {label:'Paragraph',icon:Pilcrow,run:()=>c().setParagraph().run()},
  {label:'Heading',icon:Heading2,run:()=>c().setHeading({level:2}).run()},
  {label:'Subheading',icon:Heading3,run:()=>c().setHeading({level:3}).run()},
  {label:'Bulleted list',icon:List,run:()=>c().toggleBulletList().run()},
  {label:'Numbered list',icon:ListOrdered,run:()=>c().toggleOrderedList().run()},
  {label:'Quote',icon:Quote,run:()=>c().toggleBlockquote().run()},
  {label:'Image',icon:ImageIcon,run:actions.onImage},
  {label:'Gallery',icon:Images,run:actions.onGallery},
  {label:'Table',icon:Table2,run:()=>{leaveContainer(editor);c().insertTable({rows:3,cols:3,withHeaderRow:true}).run();}},
  {label:'Pull quote',icon:MessageSquareQuote,run:()=>actions.onBlock('pullQuote')},
  {label:'Callout',icon:Info,run:()=>actions.onBlock('callout')},
  {label:'Video or X post',icon:SquarePlay,run:()=>actions.onBlock('embed')},
  {label:'Divider',icon:Minus,run:()=>{leaveContainer(editor);c().setHorizontalRule().run();}},
 ];
}
export function SlashMenu({items,onClose,onSlash}:{items:SlashItem[];onClose:()=>void;onSlash:()=>void}){
 const [query,setQuery]=useState(''),[index,setIndex]=useState(0),input=useRef<HTMLInputElement>(null),ref=useRef<HTMLDivElement>(null);
 const found=items.filter(item=>item.label.toLowerCase().includes(query.toLowerCase())),active=Math.min(index,Math.max(0,found.length-1));
 useEffect(()=>{input.current?.focus({preventScroll:true});ref.current?.scrollIntoView({block:'nearest'});const outside=(e:PointerEvent)=>{if(!ref.current?.contains(e.target as Node))onClose();};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);},[]);
 const choose=(item?:SlashItem)=>{if(!item)return;onClose();item.run();};
 return <div className="rt-slash" ref={ref}>
  <input ref={input} aria-label="Find a block" placeholder="Find a block" value={query} onChange={e=>{setQuery(e.target.value);setIndex(0);}} onKeyDown={e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();}
   else if(e.key==='ArrowDown'){e.preventDefault();setIndex((active+1)%Math.max(1,found.length));}
   else if(e.key==='ArrowUp'){e.preventDefault();setIndex((active+found.length-1)%Math.max(1,found.length));}
   else if(e.key==='Enter'){e.preventDefault();choose(found[active]);}
   else if(e.key==='/'&&!query){e.preventDefault();onSlash();}
  }}/>
  <ul>{found.map((item,i)=><li key={item.label}><button type="button" aria-current={i===active||undefined} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(item)}><item.icon size={17} aria-hidden/>{item.label}</button></li>)}</ul>
  {!found.length&&<p>No matching block.</p>}
 </div>;
}
