"use client";
import {Children,cloneElement,isValidElement,useEffect,useRef,type ReactElement,type ReactNode} from "react";
import {createPortal} from "react-dom";
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  // A fixed action row must not cover fields when the viewport or keyboard is short.
  const form=isValidElement<{children?:ReactNode;className?:string}>(children)&&children.type==="form"?children:null;
  const parts=form?Children.toArray(form.props.children):[];
  const actionIndex=parts.findIndex(child=>isValidElement<{className?:string}>(child)&&child.props.className?.split(/\s+/).includes("modal-actions"));
  const contained=!!form&&actionIndex>=0;
  const content=contained?cloneElement(form as ReactElement<{children?:ReactNode;className?:string}>,{className:(form!.props.className||"")+" editor-modal-form"},<><div className="editor-modal-body">{parts.filter((_,i)=>i!==actionIndex)}</div>{parts[actionIndex]}</>):children;
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog=ref.current;
    const trap=(event:KeyboardEvent)=>{
      if(event.key!=="Tab"||event.altKey||event.ctrlKey||event.metaKey||!dialog)return;
      const items=[...dialog.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,[tabindex],[contenteditable="true"]')].filter(el=>el.tabIndex>=0&&!el.matches(':disabled')&&!el.closest('[inert]')&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=="hidden");
      const first=items[0],last=items.at(-1);if(!first){event.preventDefault();dialog.focus();return;}
      if(event.shiftKey&&(document.activeElement===first||!dialog.contains(document.activeElement))){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&(document.activeElement===last||!dialog.contains(document.activeElement))){event.preventDefault();first.focus();}
    };
    dialog?.addEventListener('keydown',trap);dialog?.showModal();
    // React autoFocus runs before a portal dialog is opened; focus a usable field after showModal.
    const field=dialog?.querySelector<HTMLElement>('[data-editor-autofocus],input:not([type="hidden"]):not([type="file"]):not([disabled]),textarea:not([disabled]),select:not([disabled])');
    field?.focus({preventScroll:true});
    return () => { dialog?.removeEventListener('keydown',trap);dialog?.close(); document.body.style.overflow = overflow; if(previous?.isConnected)previous.focus(); };
  }, []);
  return createPortal(<dialog ref={ref} className={`editor-modal ${wide ? "editor-modal-wide" : ""} ${contained ? "editor-modal-contained" : ""}`} aria-label={title}
    // React events cross portals: a dialog's own form must never submit the editor's form behind it.
    onSubmit={e => e.stopPropagation()}
    onCancel={e => { e.preventDefault(); close.current(); }} onClick={e => { const rect=e.currentTarget.getBoundingClientRect();if(e.target===e.currentTarget&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))close.current(); }}>
    <div className="editor-modal-content"><div className="editor-modal-heading"><h2>{title}</h2><button type="button" aria-label="Close dialog" onClick={onClose}>×</button></div>{content}</div>
  </dialog>, document.body);
}
