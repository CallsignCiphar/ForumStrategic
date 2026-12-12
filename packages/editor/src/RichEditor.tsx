"use client";
import {EditorContent,useEditor,type JSONContent} from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {Table,TableRow} from '@tiptap/extension-table';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import {CharacterCount,Placeholder} from '@tiptap/extensions';
import {useEffect,useRef,useState} from 'react';
import {Toolbar,ContextBar,SlashMenu,slashItems} from './Toolbar';
import {EditorialDocument,LibraryImage,PullQuote,Callout,Gallery,Embed,Footnote,Highlight,TextAlign,EditorialCell,EditorialHeader,EditorialQuote,EditorialListItem,blockSlot} from './nodes';
import {Modal} from './Modal';
import {cleanPastedHTML} from './paste';
import {LinkDialog,BlockDialog,FootnoteDialog,GalleryDialog,imageNode} from './EditorDialogs';
import {safeEditorialLink,missingFootnotes,type EditorReference} from '../../../shared/editor-content';
export {Modal} from './Modal';
export type {JSONContent} from '@tiptap/react';
export type {EditorReference} from '../../../shared/editor-content';
export type EditorMedia={id:string;url:string;alt:string;caption?:string|null;credit?:string|null;version?:number};
export type ImagePicker=(options?:{kind?:'body'|'gallery'|'infographic';file?:File})=>Promise<EditorMedia|null>;
export type PassageSelection={block:number;start:number;end:number;quote:string};
type Props={footnotes?:boolean;placeholder?:string;maxReferences?:number;compact?:boolean;onPassageSelect?:(selection:PassageSelection|null)=>void;highlightPassage?:(PassageSelection&{key:string})|null;content:JSONContent;onChange:(doc:JSONContent)=>void;pickImage:ImagePicker;readOnly?:boolean;label?:string;savedLabel?:string;references?:EditorReference[];onReferencesChange?:(refs:EditorReference[])=>void};
type Dialog={kind:'link'|'pullQuote'|'callout'|'gallery'|'embed'|'footnote'|'image';initial?:JSONContent;from:number;to:number};
export function RichEditor({footnotes=true,placeholder,compact=false,onPassageSelect,highlightPassage,content,onChange,pickImage,readOnly=false,label='Article body',savedLabel,references,onReferencesChange,maxReferences=200}:Props){
 const selectionCallback=useRef(onPassageSelect);selectionCallback.current=onPassageSelect;
 const changeCallback=useRef(onChange);changeCallback.current=onChange;
 const pickerCallback=useRef(pickImage);pickerCallback.current=pickImage;
 const [dialog,setDialog]=useState<Dialog|null>(null),[error,setError]=useState(''),[fullscreen,setFullscreen]=useState(false),[slash,setSlash]=useState(false);
 const shell=useRef<HTMLDivElement>(null);const fullscreenRef=useRef(fullscreen);fullscreenRef.current=fullscreen;const compactRef=useRef(compact);compactRef.current=compact;
 const openCallback=useRef<()=>void>(()=>{}),dropCallback=useRef<(file:File,at?:number)=>void>(()=>{}),applied=useRef(false),imagePending=useRef(false);
 const editor=useEditor({immediatelyRender:false,shouldRerenderOnTransaction:true,extensions:[
  StarterKit.configure({document:false,heading:{levels:[2,3,4]},codeBlock:false,blockquote:false,listItem:false,link:{openOnClick:false,autolink:true,defaultProtocol:'https',isAllowedUri:url=>!!safeEditorialLink(url),HTMLAttributes:{target:null,rel:'noopener noreferrer'}}}),
  EditorialDocument,LibraryImage,PullQuote,Callout,Gallery,Embed,Footnote,Highlight,TextAlign,Table.configure({resizable:false}),TableRow,EditorialHeader,EditorialCell,EditorialQuote,EditorialListItem,Subscript,Superscript,
  Placeholder.configure({placeholder:placeholder??(compact?'Write clear, constructive feedback for the author…':'Start writing, or type / for blocks')}),CharacterCount
 ],content,editable:!readOnly,editorProps:{attributes:{class:'rt-doc prose-like','aria-label':label,role:'textbox','aria-multiline':'true','aria-readonly':String(readOnly),...(readOnly?{tabindex:'0'}:{})},
  transformPastedHTML:cleanPastedHTML,
  handleKeyDown:(view,event)=>{if(event.key==='Escape'&&fullscreenRef.current){event.preventDefault();setFullscreen(false);return true;}if(!readOnly&&!compactRef.current&&event.key==='/'&&!event.metaKey&&!event.ctrlKey&&!event.altKey){const {empty,$from}=view.state.selection;if(empty&&$from.depth===1&&$from.parent.type.name==='paragraph'&&!$from.parent.content.size){event.preventDefault();setSlash(true);return true;}}if(!readOnly&&(event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();openCallback.current();return true;}return false;},
  handleDrop:(view,event)=>{const files=event.dataTransfer?.files;if(!files?.length)return false;event.preventDefault();if(readOnly||compact)return true;if(files.length!==1){setError('Drop one image at a time. Use a gallery to group several images.');return true;}dropCallback.current(files[0],view.posAtCoords({left:event.clientX,top:event.clientY})?.pos);return true;},
  handlePaste:(_view,event)=>{const files=event.clipboardData?.files;if(!files?.length)return false;if(!readOnly&&!compact&&files.length===1)dropCallback.current(files[0]);else if(!readOnly&&!compact)setError('Paste one image at a time.');return true;}
 },onSelectionUpdate:({editor})=>{const {empty,$from,$to}=editor.state.selection;if(empty||$from.parent!==$to.parent||!$from.parent.isTextblock){selectionCallback.current?.(null);return;}let block=-1,index=0;editor.state.doc.descendants((node,pos)=>{if(node.isTextblock){if(pos===$from.before())block=index;index++;}});const quote=$from.parent.textBetween($from.parentOffset,$to.parentOffset,'\n','\n');selectionCallback.current?.(block>=0&&quote.trim()&&quote.length<=2000?{block,start:$from.parentOffset,end:$to.parentOffset,quote}:null);},onUpdate:({editor})=>changeCallback.current(editor.getJSON())});
 useEffect(()=>{editor?.setEditable(!readOnly,false);},[editor,readOnly]);
 // A page with its own sticky action bar keeps the toolbar just below it, whatever height that bar wraps to.
 useEffect(()=>{const bar=document.querySelector<HTMLElement>('[data-sticky-bar]'),host=shell.current;if(!bar||!host)return;const place=()=>{const style=getComputedStyle(bar);if(style.position==='sticky')host.style.setProperty('--rt-head-offset',(parseFloat(style.top)||0)+bar.offsetHeight+'px');else host.style.removeProperty('--rt-head-offset');};place();const watch=new ResizeObserver(place);watch.observe(bar);return()=>watch.disconnect();},[editor]);
 const sources=references??(editor?.state.doc.attrs.references as EditorReference[]|undefined)??[];
 useEffect(()=>{if(!editor||readOnly)return;const tr=editor.state.tr;editor.state.doc.descendants((n,pos)=>{if(n.type.name!=='footnote')return;const number=sources.findIndex(r=>r.id===n.attrs.referenceId&&r.text.trim())+1;if(n.attrs.number!==number)tr.setNodeMarkup(pos,undefined,{...n.attrs,number});});if(tr.docChanged)editor.view.dispatch(tr.setMeta('addToHistory',false));},[editor,readOnly,JSON.stringify(sources)]);
 useEffect(()=>{if(!dialog&&applied.current){applied.current=false;const frame=requestAnimationFrame(()=>editor?.commands.focus());return()=>cancelAnimationFrame(frame);}},[dialog,editor]);
 function setSources(refs:EditorReference[]){if(onReferencesChange)onReferencesChange(refs);else if(editor)editor.view.dispatch(editor.state.tr.setDocAttribute('references',refs));}
 function open(kind:Dialog['kind']){if(!editor||readOnly)return;setError('');const sel=editor.state.selection;let from=sel.from,to=sel.to,initial:JSONContent|undefined;if(!['link','footnote'].includes(kind)){const selected='node' in sel?sel.node:null;if(selected&&typeof selected==='object'&&'type' in selected&&(selected as any).type.name===kind){initial=(selected as any).toJSON();to=from+(selected as any).nodeSize;}else for(let depth=sel.$from.depth;depth>0;depth--){const node=sel.$from.node(depth);if(node.type.name===kind){from=sel.$from.before(depth);to=from+node.nodeSize;initial=node.toJSON();break;}}}if(!initial&&'node' in sel&&sel.node&&typeof sel.node==='object'&&'type' in sel.node&&(sel.node as any).type.name!==kind){from=sel.to;to=sel.to;}setDialog({kind,initial,from,to});}
 openCallback.current=()=>open('link');
 async function insertImage(kind:'body'|'infographic'='body',file?:File,at?:number){if(!editor||!editor.isEditable||imagePending.current)return;imagePending.current=true;setError('');const selection=editor.state.selection,range={from:at??('node' in selection?selection.to:selection.from),to:at??selection.to};try{const media=await pickerCallback.current({kind,file});if(media&&!editor.isDestroyed&&editor.isEditable)editor.chain().focus().insertContentAt(blockSlot(editor,range),imageNode(media,kind)).run();}catch{setError('The image could not be selected. Your manuscript is unchanged.');}finally{imagePending.current=false;}}
 dropCallback.current=(file,at)=>void insertImage('body',file,at);
 function apply(node:JSONContent){if(!editor||!dialog||!editor.isEditable)return;const range={from:dialog.from,to:dialog.to},ok=editor.chain().focus().insertContentAt(!dialog.initial&&node.type!=='footnote'?blockSlot(editor,range):range,node).run();if(!ok){setError('This block cannot be inserted here. Place the cursor in a paragraph and try again.');return;}applied.current=true;setDialog(null);}
  useEffect(() => {
    if (!editor || !highlightPassage) return;
    let index = 0, position: number | null = null;
    editor.state.doc.descendants((node, pos) => {
      if (node.isTextblock && index++ === highlightPassage.block) position = pos + 1;
    });
    if (position === null) return;
    const from = position + highlightPassage.start, to = position + highlightPassage.end;
    editor.commands.setTextSelection({ from, to });
    // ProseMirror deliberately does not focus non-editable views. Set the native
    // range as well so read-only manuscripts can reveal an anchored comment.
    const view = editor.view, start = view.domAtPos(from), end = view.domAtPos(to);
    view.dom.focus({ preventScroll: true });
    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    const selection = window.getSelection();
    selection?.removeAllRanges(); selection?.addRange(range);
    const rect = range.getClientRects()[0];
    if (rect) window.scrollBy({ top: rect.top - window.innerHeight / 3, behavior: "instant" });
  }, [editor, highlightPassage]);

 useEffect(()=>{if(!fullscreen)return;const overflow=document.body.style.overflow;document.body.style.overflow='hidden';const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented&&![...document.querySelectorAll('dialog[open]')].some(d=>!d.contains(shell.current))){e.preventDefault();setFullscreen(false);}};window.addEventListener('keydown',key);return()=>{document.body.style.overflow=overflow;window.removeEventListener('keydown',key);};},[fullscreen]);
 if(!editor)return <div className="rt-shell"><div className="rt-loading" role="status">Loading editor…</div></div>;
 const words=editor.storage.characterCount.words() as number,missing=missingFootnotes(editor.getJSON(),sources);
 const actions={onLink:()=>open('link'),onImage:()=>void insertImage(),onImageDetails:()=>open('image'),onInfographic:()=>void insertImage('infographic'),onBlock:(kind:'pullQuote'|'callout'|'embed')=>open(kind),onFootnote:()=>open('footnote'),onGallery:()=>open('gallery')};
 async function replaceImage(){if(!editor)return;const selection=editor.state.selection,range={from:selection.from,to:selection.to},previous=editor.getAttributes('image');if(imagePending.current)return;imagePending.current=true;setError('');try{const kind=(previous.kind==='infographic'?'infographic':previous.kind==='gallery'?'gallery':'body') as 'body'|'infographic'|'gallery',media=await pickerCallback.current({kind});if(media&&!editor.isDestroyed&&editor.isEditable){const next=imageNode(media,kind);editor.chain().focus().insertContentAt(range,{...next,attrs:{...next.attrs,displaySize:previous.displaySize||next.attrs?.displaySize}}).run();}}catch{setError('The image could not be selected. Your text is unchanged.');}finally{imagePending.current=false;}}
 return <div ref={shell} className={'rt-shell'+(fullscreen?' rt-fullscreen':'')}>
 {!readOnly&&<div className="rt-head"><Toolbar footnotes={footnotes} compact={compact} editor={editor} fullscreen={fullscreen} onFullscreen={()=>setFullscreen(v=>!v)} {...actions}/><ContextBar editor={editor} compact={compact} onLink={actions.onLink} onImageDetails={actions.onImageDetails} onReplaceImage={()=>void replaceImage()}/></div>}
 {slash&&!readOnly&&<SlashMenu items={slashItems(editor,actions).filter(item=>footnotes||item.label!=='Footnote')} onClose={()=>{setSlash(false);editor.commands.focus();}} onSlash={()=>{setSlash(false);editor.chain().focus().insertContent('/').run();}}/>}
 {error&&<p className="rt-notice auth-error" role="alert">{error}</p>}
 <EditorContent editor={editor}/>
 {missing.length>0&&<p className="rt-notice auth-error" role="status">{missing.length} footnote {missing.length===1?'source is':'sources are'} missing. Restore the source or replace the citation before submitting.</p>}
 <div className="rt-foot"><span>{words.toLocaleString()} words{words>0&&<> · about {Math.max(1,Math.round(words/230))} min read</>}</span>{savedLabel&&<span className="muted">{savedLabel}</span>}</div>
 {!compact&&footnotes&&references===undefined&&(sources.length>0||!readOnly)&&<section className="rt-sources"><h3>Sources and references</h3><ol>{sources.map((r,i)=><li key={r.id||i}>{readOnly?<p>{r.text}</p>:<><label>Reference {i+1}<textarea value={r.text} maxLength={2000} onChange={e=>setSources(sources.map((v,n)=>n===i?{...v,text:e.target.value}:v))}/></label><label>Source URL (optional)<input value={r.url||''} maxLength={1000} onChange={e=>setSources(sources.map((v,n)=>n===i?{...v,url:e.target.value}:v))}/></label><button type="button" className="btn btn-ghost" onClick={()=>setSources(sources.filter((_,n)=>n!==i))}>Remove reference {i+1}</button></>}</li>)}</ol>{!readOnly&&<button type="button" className="btn btn-outline" disabled={sources.length>=maxReferences} onClick={()=>setSources([...sources,{id:crypto.randomUUID(),text:''}])}>Add source</button>}</section>}
 {dialog?.kind==='link'&&<LinkDialog initial={{href:editor.getAttributes('link').href||'',blank:editor.getAttributes('link').target==='_blank',text:editor.state.doc.textBetween(dialog.from,dialog.to,' ')}} onClose={()=>setDialog(null)} onApply={({href,blank,text})=>{const range={from:dialog.from,to:dialog.to},selected=editor.state.doc.textBetween(dialog.from,dialog.to,' '),chain=editor.chain().focus().setTextSelection(range);if(href&&(!editor.getAttributes('link').href&&range.from===range.to||selected&&text!==selected))chain.insertContentAt(range,{type:'text',text,marks:[{type:'link',attrs:{href,target:blank?'_blank':null}}]}).run();else if(href)chain.extendMarkRange('link').setLink({href,target:blank?'_blank':null}).run();else chain.extendMarkRange('link').unsetLink().run();applied.current=true;setDialog(null);}}/>}
 {dialog&&['pullQuote','callout','embed'].includes(dialog.kind)&&<BlockDialog kind={dialog.kind as 'pullQuote'|'callout'|'embed'} initial={dialog.initial} onClose={()=>setDialog(null)} onApply={apply}/>}
 {dialog?.kind==='gallery'&&<GalleryDialog initial={dialog.initial} pickImage={pickImage} onClose={()=>setDialog(null)} onApply={apply}/>}
 {dialog?.kind==='footnote'&&<FootnoteDialog max={maxReferences} references={sources} onClose={()=>setDialog(null)} onApply={(refs,id,number)=>{setSources(refs);apply({type:'footnote',attrs:{referenceId:id,number}});}}/>}
 {dialog?.kind==='image'&&<Modal title={dialog.initial?.attrs?.kind==='infographic'?'Infographic details':'Image details'} onClose={()=>setDialog(null)}><form className="form" onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget),attrs={...dialog.initial?.attrs,alt:String(form.get('alt')||''),caption:String(form.get('caption')||''),credit:String(form.get('credit')||''),displaySize:dialog.initial?.attrs?.kind==='infographic'?'full':String(form.get('displaySize')||'column'),download:form.get('download')==='on'};apply({type:'image',attrs});}}>{(['alt','caption','credit'] as const).map(key=><label key={key}>{key==='alt'?'Alt text':key==='caption'?'Caption':'Credit'}<input name={key} defaultValue={String(dialog.initial?.attrs?.[key]||'')} maxLength={key==='alt'?300:key==='caption'?500:200} required={key!=='caption'} autoFocus={key==='alt'}/></label>)}{dialog.initial?.attrs?.kind==='infographic'?<label className="rt-checkbox"><input type="checkbox" name="download" defaultChecked={!!dialog.initial.attrs.download}/>Offer an image download</label>:<label>Image width<select name="displaySize" defaultValue={String(dialog.initial?.attrs?.displaySize||'column')}><option value="column">Column · reading width</option><option value="wide">Wide · expanded reading area</option><option value="full">Full · article width</option></select></label>}<div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={()=>setDialog(null)}>Cancel</button><button className="btn btn-primary">Apply</button></div></form></Modal>}
 </div>;
}
export {SummaryEditor} from "./SummaryEditor";
export {Tool,Group} from "./Toolbar";
