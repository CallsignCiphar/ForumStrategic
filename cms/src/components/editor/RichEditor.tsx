"use client";

import { EditorContent, useEditor, type Editor, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import ImageExt from "@tiptap/extension-image";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { useEffect, useState } from "react";
import type { Media } from "@/lib/api";

/**
 * Images come only from the media library (metadata-stripped on upload). The node stores the
 * library id; the API resolves it to the public URL. Must stay in step with backend/src/lib/richtext.ts.
 */
const LibraryImage = ImageExt.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      mediaId: { default: null, parseHTML: (el) => el.getAttribute("data-media-id"), renderHTML: (a) => ({ "data-media-id": a.mediaId }) },
      caption: { default: "", parseHTML: (el) => el.getAttribute("data-caption") ?? "", renderHTML: (a) => ({ "data-caption": a.caption }) },
    };
  },
}).configure({ inline: false, allowBase64: false });

const SAFE_HREF = /^(https?:\/\/|mailto:|\/(?!\/)|#)/i;

type Props = { content: JSONContent; onChange: (doc: JSONContent) => void; pickImage: () => Promise<Media | null>; readOnly?: boolean };

export function RichEditor({ content, onChange, pickImage, readOnly = false }: Props) {
  const [link, setLink] = useState<string | null>(null);
  const [imgEdit, setImgEdit] = useState<{ alt: string; caption: string } | null>(null);
  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, codeBlock: false, link: { openOnClick: false, autolink: true, defaultProtocol: "https" } }),
      LibraryImage, Table.configure({ resizable: false }), TableRow, TableHeader, TableCell, Subscript, Superscript,
      Placeholder.configure({ placeholder: "Write the article… Use the toolbar for headings, lists, quotes, links, tables and images." }),
      CharacterCount,
    ],
    content,
    editorProps: {
      attributes: { class: "rt-doc prose-like", "aria-label": "Article body" },
      // Images must come through the media library: drop pasted/dropped <img> tags and files.
      transformPastedHTML: (html) => html.replace(/<img[^>]*>/gi, ""),
      handleDrop: (_v, e) => !!(e as DragEvent).dataTransfer?.files?.length,
      handlePaste: (_v, e) => !!e.clipboardData?.files?.length,
    },
    onUpdate: ({ editor }) => onChange(editor.getJSON()),
  });
  useEffect(() => { editor?.setEditable(!readOnly); }, [editor, readOnly]);

  if (!editor) return <div className="rt-shell"><div className="rt-loading">Loading editor…</div></div>;
  const words = editor.storage.characterCount.words() as number;

  const insertImage = async () => {
    const m = await pickImage();
    if (m) editor.chain().focus().insertContent({ type: "image", attrs: { src: m.url, alt: m.alt, mediaId: m.id, caption: m.caption } }).run();
  };

  return (
    <div className="rt-shell">
      {!readOnly && <Toolbar editor={editor} onLink={() => setLink(editor.getAttributes("link").href ?? "")} onImage={insertImage}
        onImageDetails={() => { const a = editor.getAttributes("image"); setImgEdit({ alt: a.alt ?? "", caption: a.caption ?? "" }); }} />}
      <EditorContent editor={editor} />
      <div className="rt-foot"><span>{words.toLocaleString()} words · about {Math.max(1, Math.round(words / 230))} min read</span><span className="muted">Saved automatically</span></div>

      {link !== null && (
        <Modal title="Link" onClose={() => setLink(null)}>
          <form className="form" onSubmit={(e) => {
            e.preventDefault();
            const href = String(new FormData(e.currentTarget).get("href") ?? "").trim();
            if (!href) editor.chain().focus().extendMarkRange("link").unsetLink().run();
            else if (SAFE_HREF.test(href)) editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
            else return alert("Links must start with https://, http://, mailto: or /");
            setLink(null);
          }}>
            <label>Address<input name="href" defaultValue={link} placeholder="https://… or /articles/…" autoFocus /></label>
            <p className="small muted">Leave empty to remove the link.</p>
            <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={() => setLink(null)}>Cancel</button><button className="btn btn-primary">Apply</button></div>
          </form>
        </Modal>
      )}
      {imgEdit && (
        <Modal title="Image details" onClose={() => setImgEdit(null)}>
          <form className="form" onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            editor.chain().focus().updateAttributes("image", { alt: String(f.get("alt") ?? ""), caption: String(f.get("caption") ?? "") }).run();
            setImgEdit(null);
          }}>
            <label>Alt text <span className="small muted">— describe the image for readers who can’t see it (required to publish)</span><input name="alt" defaultValue={imgEdit.alt} maxLength={300} autoFocus /></label>
            <label>Caption<input name="caption" defaultValue={imgEdit.caption} maxLength={500} /></label>
            <p className="small muted">Leave these empty to use the defaults saved in the media library.</p>
            <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={() => setImgEdit(null)}>Cancel</button><button className="btn btn-primary">Apply</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function Toolbar({ editor, onLink, onImage, onImageDetails }: { editor: Editor; onLink: () => void; onImage: () => void; onImageDetails: () => void }) {
  const btn = (label: string, title: string, on: boolean, run: () => void, disabled = false) => (
    <button type="button" className="rt-btn" aria-pressed={on} title={title} aria-label={title} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={run}>{label}</button>
  );
  const c = () => editor.chain().focus();
  const block = editor.isActive("heading", { level: 2 }) ? "h2" : editor.isActive("heading", { level: 3 }) ? "h3" : editor.isActive("heading", { level: 4 }) ? "h4" : "p";
  const inTable = editor.isActive("table");
  return (
    <div className="rt-toolbar" role="toolbar" aria-label="Formatting">
      <select className="rt-select" aria-label="Text style" value={block} onChange={(e) => {
        const v = e.target.value;
        if (v === "p") c().setParagraph().run(); else c().setHeading({ level: Number(v.slice(1)) as 2 | 3 | 4 }).run();
      }}>
        <option value="p">Paragraph</option><option value="h2">Heading</option><option value="h3">Subheading</option><option value="h4">Small heading</option>
      </select>
      <span className="rt-sep" />
      {btn("B", "Bold (⌘B)", editor.isActive("bold"), () => c().toggleBold().run())}
      {btn("I", "Italic (⌘I)", editor.isActive("italic"), () => c().toggleItalic().run())}
      {btn("U", "Underline (⌘U)", editor.isActive("underline"), () => c().toggleUnderline().run())}
      {btn("S", "Strikethrough", editor.isActive("strike"), () => c().toggleStrike().run())}
      {btn("x²", "Superscript", editor.isActive("superscript"), () => c().toggleSuperscript().run())}
      {btn("x₂", "Subscript", editor.isActive("subscript"), () => c().toggleSubscript().run())}
      {btn("🔗", "Link (⌘K)", editor.isActive("link"), onLink)}
      <span className="rt-sep" />
      {btn("• List", "Bulleted list", editor.isActive("bulletList"), () => c().toggleBulletList().run())}
      {btn("1. List", "Numbered list", editor.isActive("orderedList"), () => c().toggleOrderedList().run())}
      {btn("❝ Quote", "Quote", editor.isActive("blockquote"), () => c().toggleBlockquote().run())}
      {btn("—", "Divider", false, () => c().setHorizontalRule().run())}
      <span className="rt-sep" />
      {btn("🖼 Image", "Insert image from the media library", false, onImage)}
      {editor.isActive("image") && btn("Alt & caption", "Edit this image's alt text and caption", false, onImageDetails)}
      {btn("▦ Table", "Insert table", false, () => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(), inTable)}
      {inTable && <>
        {btn("+ Row", "Add row below", false, () => c().addRowAfter().run())}
        {btn("+ Col", "Add column right", false, () => c().addColumnAfter().run())}
        {btn("− Row", "Delete row", false, () => c().deleteRow().run())}
        {btn("− Col", "Delete column", false, () => c().deleteColumn().run())}
        {btn("✕ Table", "Delete table", false, () => c().deleteTable().run())}
      </>}
      <span className="rt-sep" />
      {btn("↶", "Undo (⌘Z)", false, () => c().undo().run(), !editor.can().undo())}
      {btn("↷", "Redo (⇧⌘Z)", false, () => c().redo().run(), !editor.can().redo())}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="modal-back" role="presentation" onClick={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}
