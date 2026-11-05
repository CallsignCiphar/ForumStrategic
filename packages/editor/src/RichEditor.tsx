"use client";
import {EditorContent,useEditor,type Editor,type JSONContent} from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {Table,TableCell,TableHeader,TableRow} from '@tiptap/extension-table';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import {CharacterCount,Placeholder} from '@tiptap/extensions';
import {useEffect,useId,useRef,useState} from 'react';
import {EditorialDocument,LibraryImage,PullQuote,Callout,Gallery,Embed,Footnote} from './nodes';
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
type Props={maxReferences?:number;compact?:boolean;onPassageSelect?:(selection:PassageSelection|null)=>void;highlightPassage?:(PassageSelection&{key:string})|null;content:JSONContent;onChange:(doc:JSONContent)=>void;pickImage:ImagePicker;readOnly?:boolean;label?:string;savedLabel?:string;references?:EditorReference[];onReferencesChange?:(refs:EditorReference[])=>void};
type Dialog={kind:'link'|'pullQuote'|'callout'|'gallery'|'embed'|'footnote'|'image';initial?:JSONContent;from:number;to:number};
export function RichEditor({compact=false,onPassageSelect,highlightPassage,content,onChange,pickImage,readOnly=false,label='Article body',savedLabel,references,onReferencesChange,maxReferences=200}:Props){
 const selectionCallback=useRef(onPassageSelect);selectionCallback.current=onPassageSelect;
 const changeCallback=useRef(onChange);changeCallback.current=onChange;
 const pickerCallback=useRef(pickImage);pickerCallback.current=pickImage;
 const [dialog,setDialog]=useState<Dialog|null>(null),[error,setError]=useState('');
 const openCallback=useRef<()=>void>(()=>{}),dropCallback=useRef<(file:File,at?:number)=>void>(()=>{}),applied=useRef(false),imagePending=useRef(false);
 const editor=useEditor({immediatelyRender:false,shouldRerenderOnTransaction:true,extensions:[
  StarterKit.configure({document:false,heading:{levels:[2,3,4]},codeBlock:false,link:{openOnClick:false,autolink:true,defaultProtocol:'https',isAllowedUri:url=>!!safeEditorialLink(url),HTMLAttributes:{target:null,rel:'noopener noreferrer'}}}),
  EditorialDocument,LibraryImage,PullQuote,Callout,Gallery,Embed,Footnote,Table.configure({resizable:false}),TableRow,TableHeader,TableCell,Subscript,Superscript,
  Placeholder.configure({placeholder:compact?'Write clear, constructive feedback for the author…':'Write your manuscript… Use the toolbar for headings, sources, images and supporting material.'}),CharacterCount
 ],content,editable:!readOnly,editorProps:{attributes:{class:'rt-doc prose-like','aria-label':label,role:'textbox','aria-multiline':'true','aria-readonly':String(readOnly),...(readOnly?{tabindex:'0'}:{})},
  transformPastedHTML:cleanPastedHTML,
  handleKeyDown:(_view,event)=>{if(!readOnly&&(event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();openCallback.current();return true;}return false;},
  handleDrop:(view,event)=>{const files=event.dataTransfer?.files;if(!files?.length)return false;event.preventDefault();if(readOnly||compact)return true;if(files.length!==1){setError('Drop one image at a time. Use a gallery to group several images.');return true;}dropCallback.current(files[0],view.posAtCoords({left:event.clientX,top:event.clientY})?.pos);return true;},
  handlePaste:(_view,event)=>{const files=event.clipboardData?.files;if(!files?.length)return false;if(!readOnly&&!compact&&files.length===1)dropCallback.current(files[0]);else if(!readOnly&&!compact)setError('Paste one image at a time.');return true;}
 },onSelectionUpdate:({editor})=>{const {empty,$from,$to}=editor.state.selection;if(empty||$from.parent!==$to.parent||!$from.parent.isTextblock){selectionCallback.current?.(null);return;}let block=-1,index=0;editor.state.doc.descendants((node,pos)=>{if(node.isTextblock){if(pos===$from.before())block=index;index++;}});const quote=$from.parent.textBetween($from.parentOffset,$to.parentOffset,'\n','\n');selectionCallback.current?.(block>=0&&quote.trim()&&quote.length<=2000?{block,start:$from.parentOffset,end:$to.parentOffset,quote}:null);},onUpdate:({editor})=>changeCallback.current(editor.getJSON())});
 useEffect(()=>{editor?.setEditable(!readOnly,false);},[editor,readOnly]);
 const sources=references??(editor?.state.doc.attrs.references as EditorReference[]|undefined)??[];
 useEffect(()=>{if(!editor||readOnly)return;const tr=editor.state.tr;editor.state.doc.descendants((n,pos)=>{if(n.type.name!=='footnote')return;const number=sources.findIndex(r=>r.id===n.attrs.referenceId&&r.text.trim())+1;if(n.attrs.number!==number)tr.setNodeMarkup(pos,undefined,{...n.attrs,number});});if(tr.docChanged)editor.view.dispatch(tr.setMeta('addToHistory',false));},[editor,readOnly,JSON.stringify(sources)]);
 useEffect(()=>{if(!dialog&&applied.current){applied.current=false;const frame=requestAnimationFrame(()=>editor?.commands.focus());return()=>cancelAnimationFrame(frame);}},[dialog,editor]);
 function setSources(refs:EditorReference[]){if(onReferencesChange)onReferencesChange(refs);else if(editor)editor.view.dispatch(editor.state.tr.setDocAttribute('references',refs));}
 function open(kind:Dialog['kind']){if(!editor||readOnly)return;setError('');const sel=editor.state.selection;let from=sel.from,to=sel.to,initial:JSONContent|undefined;if(!['link','footnote'].includes(kind)){const selected='node' in sel?sel.node:null;if(selected&&typeof selected==='object'&&'type' in selected&&(selected as any).type.name===kind){initial=(selected as any).toJSON();to=from+(selected as any).nodeSize;}else for(let depth=sel.$from.depth;depth>0;depth--){const node=sel.$from.node(depth);if(node.type.name===kind){from=sel.$from.before(depth);to=from+node.nodeSize;initial=node.toJSON();break;}}}if(!initial&&'node' in sel&&sel.node&&typeof sel.node==='object'&&'type' in sel.node&&(sel.node as any).type.name!==kind){from=sel.to;to=sel.to;}setDialog({kind,initial,from,to});}
 openCallback.current=()=>open('link');
 async function insertImage(kind:'body'|'infographic'='body',file?:File,at?:number){if(!editor||!editor.isEditable||imagePending.current)return;imagePending.current=true;setError('');const selection=editor.state.selection,range={from:at??('node' in selection?selection.to:selection.from),to:at??selection.to};try{const media=await pickerCallback.current({kind,file});if(media&&!editor.isDestroyed&&editor.isEditable)editor.chain().focus().insertContentAt(range,imageNode(media,kind)).run();}catch{setError('The image could not be selected. Your manuscript is unchanged.');}finally{imagePending.current=false;}}
 dropCallback.current=(file,at)=>void insertImage('body',file,at);
 function apply(node:JSONContent){if(!editor||!dialog||!editor.isEditable)return;const ok=editor.chain().focus().insertContentAt({from:dialog.from,to:dialog.to},node).run();if(!ok){setError('This block cannot be inserted here. Place the cursor in a paragraph and try again.');return;}applied.current=true;setDialog(null);}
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

 if(!editor)return <div className="rt-shell"><div className="rt-loading" role="status">Loading editor…</div></div>;
 const words=editor.storage.characterCount.words() as number,missing=missingFootnotes(editor.getJSON(),sources);
 return <div className="rt-shell">
 {!readOnly&&<Toolbar compact={compact} editor={editor} onLink={()=>open('link')} onImage={()=>void insertImage()} onImageDetails={()=>open('image')} onInfographic={()=>void insertImage('infographic')} onBlock={open} onFootnote={()=>open('footnote')} onGallery={()=>open('gallery')}/>}
 {error&&<p className="rt-notice auth-error" role="alert">{error}</p>}
 <EditorContent editor={editor}/>
 {missing.length>0&&<p className="rt-notice auth-error" role="status">{missing.length} footnote {missing.length===1?'source is':'sources are'} missing. Restore the source or replace the citation before submitting.</p>}
 <div className="rt-foot"><span>{words.toLocaleString()} words{words>0&&<> · about {Math.max(1,Math.round(words/230))} min read</>}</span>{savedLabel&&<span className="muted">{savedLabel}</span>}</div>
 {!compact&&references===undefined&&(sources.length>0||!readOnly)&&<section className="rt-sources"><h3>Sources and references</h3><ol>{sources.map((r,i)=><li key={r.id||i}>{readOnly?<p>{r.text}</p>:<><label>Reference {i+1}<textarea value={r.text} maxLength={2000} onChange={e=>setSources(sources.map((v,n)=>n===i?{...v,text:e.target.value}:v))}/></label><label>Source URL (optional)<input value={r.url||''} maxLength={1000} onChange={e=>setSources(sources.map((v,n)=>n===i?{...v,url:e.target.value}:v))}/></label><button type="button" className="btn btn-ghost" onClick={()=>setSources(sources.filter((_,n)=>n!==i))}>Remove reference {i+1}</button></>}</li>)}</ol>{!readOnly&&<button type="button" className="btn btn-outline" disabled={sources.length>=maxReferences} onClick={()=>setSources([...sources,{id:crypto.randomUUID(),text:''}])}>Add source</button>}</section>}
 {dialog?.kind==='link'&&<LinkDialog initial={{href:editor.getAttributes('link').href||'',blank:editor.getAttributes('link').target==='_blank',text:editor.state.doc.textBetween(dialog.from,dialog.to,' ')}} onClose={()=>setDialog(null)} onApply={({href,blank,text})=>{const range={from:dialog.from,to:dialog.to},selected=editor.state.doc.textBetween(dialog.from,dialog.to,' '),chain=editor.chain().focus().setTextSelection(range);if(href&&(!editor.getAttributes('link').href&&range.from===range.to||selected&&text!==selected))chain.insertContentAt(range,{type:'text',text,marks:[{type:'link',attrs:{href,target:blank?'_blank':null}}]}).run();else if(href)chain.extendMarkRange('link').setLink({href,target:blank?'_blank':null}).run();else chain.extendMarkRange('link').unsetLink().run();applied.current=true;setDialog(null);}}/>}
 {dialog&&['pullQuote','callout','embed'].includes(dialog.kind)&&<BlockDialog kind={dialog.kind as 'pullQuote'|'callout'|'embed'} initial={dialog.initial} onClose={()=>setDialog(null)} onApply={apply}/>}
 {dialog?.kind==='gallery'&&<GalleryDialog initial={dialog.initial} pickImage={pickImage} onClose={()=>setDialog(null)} onApply={apply}/>}
 {dialog?.kind==='footnote'&&<FootnoteDialog max={maxReferences} references={sources} onClose={()=>setDialog(null)} onApply={(refs,id,number)=>{setSources(refs);apply({type:'footnote',attrs:{referenceId:id,number}});}}/>}
 {dialog?.kind==='image'&&<Modal title={dialog.initial?.attrs?.kind==='infographic'?'Infographic details':'Image details'} onClose={()=>setDialog(null)}><form className="form" onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget),attrs={...dialog.initial?.attrs,alt:String(form.get('alt')||''),caption:String(form.get('caption')||''),credit:String(form.get('credit')||''),displaySize:dialog.initial?.attrs?.kind==='infographic'?'full':String(form.get('displaySize')||'column'),download:form.get('download')==='on'};apply({type:'image',attrs});}}>{(['alt','caption','credit'] as const).map(key=><label key={key}>{key==='alt'?'Alt text':key==='caption'?'Caption':'Credit'}<input name={key} defaultValue={String(dialog.initial?.attrs?.[key]||'')} maxLength={key==='alt'?300:key==='caption'?500:200} required={key!=='caption'} autoFocus={key==='alt'}/></label>)}{dialog.initial?.attrs?.kind==='infographic'?<label className="rt-checkbox"><input type="checkbox" name="download" defaultChecked={!!dialog.initial.attrs.download}/>Offer an image download</label>:<label>Image width<select name="displaySize" defaultValue={String(dialog.initial?.attrs?.displaySize||'column')}><option value="column">Column · reading width</option><option value="wide">Wide · expanded reading area</option><option value="full">Full · article width</option></select></label>}<div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={()=>setDialog(null)}>Cancel</button><button className="btn btn-primary">Apply</button></div></form></Modal>}
 </div>;
}
function Toolbar({ compact=false,editor, onLink, onImage, onImageDetails, onBlock, onInfographic, onFootnote, onGallery }: { compact?:boolean;editor: Editor; onLink: () => void; onImage: () => void; onImageDetails: () => void; onBlock:(kind:"pullQuote"|"callout"|"embed")=>void; onInfographic:()=>void; onFootnote:()=>void; onGallery:()=>void }) {
  const [expanded,setExpanded]=useState(false),toolsId=useId();
  const btn = (label: string, title: string, on: boolean, run: () => void, disabled = false) => (
    <button type="button" className="rt-btn" aria-pressed={on} title={title} aria-label={title} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={run}>{label}</button>
  );
  const c = () => editor.chain().focus();
  const block = editor.isActive("heading", { level: 2 }) ? "h2" : editor.isActive("heading", { level: 3 }) ? "h3" : editor.isActive("heading", { level: 4 }) ? "h4" : "p";
  const inTable = editor.isActive("table");
  let protectedBlock=false;editor.state.doc.nodesBetween(editor.state.selection.from,editor.state.selection.to,node=>{if(["gallery","image","embed","table","callout"].includes(node.type.name))protectedBlock=true;});
  return (
    <div className="rt-toolbar" role="toolbar" aria-label="Formatting">
      <div className="rt-toolbar-main"><div className="rt-toolbar-primary">
        <select className="rt-select" aria-label="Text style" value={block} onChange={e=>{const value=e.target.value;if(value==='p')c().setParagraph().run();else c().setHeading({level:Number(value.slice(1)) as 2|3|4}).run();}}><option value="p">Paragraph</option><option value="h2">Heading</option><option value="h3">Subheading</option><option value="h4">Small heading</option></select>
        {btn('B','Bold (⌘B)',editor.isActive('bold'),()=>c().toggleBold().run())}
        {btn('I','Italic (⌘I)',editor.isActive('italic'),()=>c().toggleItalic().run())}
        {btn('U','Underline (⌘U)',editor.isActive('underline'),()=>c().toggleUnderline().run())}
        {btn('S','Strikethrough',editor.isActive('strike'),()=>c().toggleStrike().run())}
        {btn('❝','Quote',editor.isActive('blockquote'),()=>c().toggleBlockquote().run())}
        {btn('Link','Link (⌘K)',editor.isActive('link'),onLink)}
      </div><button type="button" className="rt-btn rt-toolbar-toggle" aria-label="More formatting tools" title="More formatting tools" aria-expanded={expanded} aria-controls={toolsId} onMouseDown={e=>e.preventDefault()} onClick={()=>setExpanded(value=>!value)}>⋯</button></div>
      <div id={toolsId} className="rt-toolbar-more" hidden={!expanded}>
        {!compact&&([2,3,4] as const).map(level=><span key={level}>{btn('H'+level,'Heading '+level,editor.isActive('heading',{level}),()=>c().toggleHeading({level}).run())}</span>)}
        {btn('x²','Superscript',editor.isActive('superscript'),()=>c().toggleSuperscript().run())}
        {btn('x₂','Subscript',editor.isActive('subscript'),()=>c().toggleSubscript().run())}
        {btn('• List','Bulleted list',editor.isActive('bulletList'),()=>c().toggleBulletList().run())}
        {btn('1. List','Numbered list',editor.isActive('orderedList'),()=>c().toggleOrderedList().run())}
        {!compact&&<>{btn('Pull quote','Insert or edit a pull quote',editor.isActive('pullQuote'),()=>onBlock('pullQuote'))}{btn('Callout','Insert or edit a callout',editor.isActive('callout'),()=>onBlock('callout'))}{btn('Footnote','Insert a footnote linked to a source',false,onFootnote)}</>}
        {btn('—','Divider',false,()=>c().setHorizontalRule().run())}
        {!compact&&btn('Image','Insert image from the media library',false,onImage)}
        {!compact&&editor.isActive('image')&&btn('Alt & caption',"Edit this image's alt text and caption",false,onImageDetails)}
        {!compact&&<>{btn('Infographic','Insert infographic',false,onInfographic)}{btn('Gallery','Insert or edit gallery',editor.isActive('gallery'),onGallery)}{btn('Embed','Insert or edit YouTube video or X post',editor.isActive('embed'),()=>onBlock('embed'))}</>}
        {!compact&&btn('▦ Table','Insert table',false,()=>c().insertTable({rows:3,cols:3,withHeaderRow:true}).run(),inTable)}
        {!compact&&inTable&&<>{btn('+ Row','Add row below',false,()=>c().addRowAfter().run())}{btn('+ Col','Add column right',false,()=>c().addColumnAfter().run())}{btn('− Row','Delete row',false,()=>c().deleteRow().run())}{btn('− Col','Delete column',false,()=>c().deleteColumn().run())}{btn('Header row','Toggle table header row',false,()=>c().toggleHeaderRow().run())}{btn('✕ Table','Delete table',false,()=>c().deleteTable().run())}</>}
        {btn('Clear','Clear formatting',false,()=>protectedBlock?c().unsetAllMarks().run():c().clearNodes().unsetAllMarks().run())}
        {btn('↶','Undo (⌘Z)',false,()=>c().undo().run(),!editor.can().undo())}
        {btn('↷','Redo (⇧⌘Z)',false,()=>c().redo().run(),!editor.can().redo())}
      </div>
    </div>
  );
}

export {SummaryEditor} from "./SummaryEditor";
