import {Extension, Mark, Node, mergeAttributes} from '@tiptap/react';
import type {Editor} from '@tiptap/react';
import ImageExt from '@tiptap/extension-image';
import Blockquote from '@tiptap/extension-blockquote';
import {ListItem} from '@tiptap/extension-list';
import {TableCell,TableHeader} from '@tiptap/extension-table';
export const EditorialDocument=Node.create({name:'doc',topNode:true,content:'block+',addAttributes:()=>({references:{default:[],rendered:false}})});
export const LibraryImage=ImageExt.extend({addAttributes(){return{...this.parent?.(),displaySize:{default:'column',parseHTML:e=>e.getAttribute('data-image-size')||'column',renderHTML:a=>({'data-image-size':a.displaySize})},kind:{default:'body',renderHTML:a=>({'data-image-kind':a.kind})},download:{default:false,rendered:false},credit:{default:'',renderHTML:a=>({'data-credit':a.credit})},mediaVersion:{default:null,rendered:false},mediaId:{default:null,renderHTML:a=>({'data-media-id':a.mediaId})},caption:{default:'',renderHTML:a=>({'data-caption':a.caption})}};}}).configure({inline:false,allowBase64:false});
export const PullQuote=Node.create({name:'pullQuote',group:'block',content:'inline*',defining:true,addAttributes:()=>({attribution:{default:'',rendered:false}}),parseHTML:()=>[{tag:'blockquote[data-pull-quote]'}],renderHTML:({node,HTMLAttributes})=>['blockquote',mergeAttributes(HTMLAttributes,{'data-pull-quote':'true','data-attribution':node.attrs.attribution}),0]});
export const Callout=Node.create({name:'callout',group:'block',content:'paragraph+',defining:true,addAttributes:()=>({variant:{default:'info',rendered:false},title:{default:'',rendered:false}}),parseHTML:()=>[{tag:'aside[data-callout]'}],renderHTML:({node})=>['aside',{'data-callout':node.attrs.variant,'data-title':node.attrs.title|| (node.attrs.variant==='note'?'Note':'Information')},0]});
export const Gallery=Node.create({name:'gallery',group:'block',content:'image{2,8}',isolating:true,defining:true,addAttributes:()=>({caption:{default:'',rendered:false}}),parseHTML:()=>[{tag:'figure[data-gallery]'}],renderHTML:({node})=>['figure',{'data-gallery':'true'},['div',{'class':'rt-gallery-images'},0],['figcaption',{},node.attrs.caption]]});
export const Embed=Node.create({name:'embed',group:'block',atom:true,addAttributes:()=>({provider:{default:'youtube',rendered:false},url:{default:'',rendered:false},title:{default:'',rendered:false}}),parseHTML:()=>[{tag:'div[data-editor-embed]'}],renderHTML:({node})=>['div',{'data-editor-embed':node.attrs.provider},['strong',{},node.attrs.title|| (node.attrs.provider==='youtube'?'YouTube video':'X post')],['span',{},node.attrs.url],['small',{},'Readers choose whether to load external media.']]});
export const Footnote=Node.create({name:'footnote',group:'inline',inline:true,atom:true,addAttributes:()=>({referenceId:{default:null,rendered:false},number:{default:0,rendered:false}}),parseHTML:()=>[{tag:'sup[data-footnote]'}],renderHTML:({node})=>['sup',{'data-footnote':node.attrs.referenceId,'aria-label':node.attrs.number?'Reference '+node.attrs.number:'Missing reference',class:node.attrs.number?'':'rt-missing-footnote'},String(node.attrs.number||'?')]});
export const Highlight=Mark.create({name:'highlight',parseHTML:()=>[{tag:'mark'}],renderHTML:()=>['mark',0],addKeyboardShortcuts(){return{'Mod-Shift-h':()=>this.editor.commands.toggleMark(this.name)};}});
/** Alignment for body paragraphs and headings; anything else keeps the reading default. */
export const TextAlign=Extension.create({name:'textAlign',addGlobalAttributes:()=>[{types:['paragraph','heading'],attributes:{textAlign:{default:null,parseHTML:(element:HTMLElement)=>['center','right','justify'].includes(element.style.textAlign)?element.style.textAlign:null,renderHTML:(attributes:Record<string,unknown>)=>attributes.textAlign?{style:'text-align:'+attributes.textAlign}:{}}}}]});

// Containers hold only what the server accepts, so the editor can never build a draft that fails to save.
export const EditorialQuote=Blockquote.extend({content:'paragraph+'});
export const EditorialListItem=ListItem.extend({content:'paragraph (paragraph|bulletList|orderedList)*'});
export const EditorialCell=TableCell.extend({content:'paragraph+'});
export const EditorialHeader=TableHeader.extend({content:'paragraph+'});
/** Where a new block belongs: in place at the top level, otherwise after the quote, list, table or callout around the cursor. */
export function blockSlot(editor:Editor,range:{from:number;to:number}){
 const at=editor.state.doc.resolve(range.from);
 if(!at.depth||at.depth===1&&['paragraph','heading'].includes(at.parent.type.name))return range;
 const after=at.after(1);return {from:after,to:after};
}
/** Moves the cursor to a fresh top-level line before inserting a table or divider from inside a container. */
export function leaveContainer(editor:Editor){
 const {from,to}=editor.state.selection,slot=blockSlot(editor,{from,to});
 if(slot.from!==from)editor.chain().insertContentAt(slot.from,{type:'paragraph'}).setTextSelection(slot.from+1).run();
}
