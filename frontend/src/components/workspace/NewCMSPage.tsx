"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, FileText, LayoutTemplate, Save, Type, Upload } from "lucide-react";
import { emptyBlock, type FieldValue, type PageSnapshot } from "@psf/site-content";
import { CMSBlocks, CMSField } from "./PageCMS";
import { Field, TextArea, TextInput, inputCls } from "@/components/form";
import { btn } from "@/components/ui";
import { accountApi } from "@/lib/auth-client";
import { CMSPageNavigation } from "./CMSPageNavigation";
import { SettingsLeaveGuard } from "./SettingsLeaveGuard";
import { Card, PageHead, Status, Tag } from "./WorkspaceKit";

const templates = [
  { key: "POLICY", icon: FileText, label: "Policy page", description: "Like the Editorial Policy or Privacy Policy: one long formatted text with a table of contents and a last-updated date." },
  { key: "SECTIONS", icon: LayoutTemplate, label: "Section page", description: "Build the page from blocks: hero, text, image and text, cards, timeline, FAQs, collaborators and calls to action." },
] as const;

type DraftBlock = Record<string, FieldValue>;
type Template = (typeof templates)[number]["key"];

export function NewCMSPage({ canUpload, canPublish }: { canUpload: boolean; canPublish: boolean }) {
  const router = useRouter();
  const formId = useId();
  const [template, setTemplate] = useState<Template | null>(null);
  const [blocks, setBlocks] = useState<DraftBlock[]>([]);
  const [body, setBody] = useState("");
  const [policyPanel, setPolicyPanel] = useState<"hero" | "body">("hero");
  const [media, setMedia] = useState<PageSnapshot["media"]>({});
  const starters = useRef(new Map<string, string>());
  function chooseTemplate(value: Template) {
    if (value === "SECTIONS" && starters.current.size === 0) {
      const defaults = (["HERO", "RICH_TEXT"] as const).map(kind => emptyBlock(kind, crypto.randomUUID()));
      starters.current = new Map(defaults.map(block => [block.id, JSON.stringify(block)]));
      setBlocks(defaults);
    }
    setTemplate(value);
  }
  function blankStarter(block: DraftBlock) {
    return starters.current.get(String(block.id)) === JSON.stringify(block);
  }
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [reason, setReason] = useState("");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [navigation, setNavigation] = useState({ showInHeader: false, showInFooter: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const feedback = useRef<HTMLParagraphElement>(null);
  const dirty = Boolean(template || title || slug || reason || metaTitle || metaDescription || navigation.showInHeader || navigation.showInFooter);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!template || busy) return;
    setBusy(true);
    setError("");
    try {
      const edited = blocks.filter(block => !blankStarter(block));
      const initialContent = template === "SECTIONS" ? (edited.length ? { blocks: edited } : undefined) : body.trim() ? { body } : undefined;
      const result = await accountApi<{ key: string }>("/admin/cms/pages", "POST", {
        template, title, slug, reason, initialContent,
        initialSettings: { ...navigation, metaTitle: metaTitle.trim() || undefined, metaDescription: metaDescription.trim() || undefined },
      });
      setTitle("");
      setSlug("");
      setReason("");
      setTemplate(null);
      setMetaTitle("");
      setMetaDescription("");
      setNavigation({ showInHeader: false, showInFooter: false });
      setBlocks([]);
      setBody("");
      starters.current.clear();
      router.push("/admin/cms/pages/" + result.key);
    } catch (e) {
      setError((e as Error).message);
      requestAnimationFrame(() => feedback.current?.focus());
    } finally {
      setBusy(false);
    }
  }

  return <>
    <SettingsLeaveGuard dirty={dirty}/>
    <PageHead
      crumbs={[{ label: "Pages", href: "/admin/cms/pages" }, { label: "New page" }]}
      title="New page"
      badge={<><Status s="Draft"/>{dirty && <Tag tone="violet">Unsaved changes</Tag>}</>}
      desc="Choose a policy page or a section page, then add your content"
      actions={<>
        <button type="button" className={btn("secondary", "md", "rounded-full")} disabled title="Save a draft to preview this page.">
          <Eye className="size-4" aria-hidden/>Preview
        </button>
        <button type="submit" form={formId} disabled={!template || busy} className={btn("secondary", "md", "rounded-full")}>
          <Save className="size-4" aria-hidden/>{busy ? "Creating…" : "Save draft"}
        </button>
        {canPublish && <button type="button" className={btn("primary", "md", "rounded-full")} disabled title="Save the draft before publishing this page.">
          <Upload className="size-4" aria-hidden/>Publish changes
        </button>}
      </>}
    />
    {error && <p ref={feedback} tabIndex={-1} role="alert" className="auth-error mb-5">{error}</p>}
    <form id={formId} onSubmit={create} className="grid 2xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
      {!template ? <section className="bg-white rounded-[22px] shadow-soft p-5 sm:p-7" aria-labelledby={formId + "-template"}>
        <h2 id={formId + "-template"} className="font-semibold text-[17px]">What kind of page is this?</h2>
        <p className="text-[14px] text-ink-500 mt-1">You can add the page to the header or footer from CMS settings after you publish it.</p>
        <div className="mt-5 grid md:grid-cols-2 gap-4">
          {templates.map(({ key, icon: Icon, label, description }) =>
            <button key={key} type="button" onClick={() => chooseTemplate(key)} aria-pressed={template === key} disabled={busy}
              className="text-left rounded-2xl ring-1 ring-line p-5 hover:ring-2 hover:ring-brand-500 hover:bg-brand-50 transition aria-pressed:ring-2 aria-pressed:ring-brand-500 aria-pressed:bg-brand-50">
              <span className="size-11 rounded-2xl bg-mint-100 text-brand-800 grid place-items-center"><Icon className="size-5" aria-hidden/></span>
              <span className="block mt-4 font-semibold text-[16px]">{label}</span>
              <span className="block mt-1 text-[14px] text-ink-600">{description}</span>
            </button>)}
        </div>
      </section> : template === "SECTIONS" ?
        <fieldset disabled={busy} className="cms-new-blocks min-w-0">
          <legend className="sr-only">Page blocks</legend>
          <CMSBlocks value={blocks} onChange={setBlocks} blankStarter={blankStarter} canUpload={canUpload} media={media}
            onAsset={asset => { if (asset.width && asset.height) setMedia(current => ({ ...current, [asset.id]: { url: asset.url, width: asset.width!, height: asset.height! } })); }}/>
        </fieldset> :
        <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-5 items-start">
          <section className="bg-white rounded-[22px] shadow-soft p-4">
            <h2 className="px-2 pb-3 font-semibold">Policy page</h2>
            {([{ key: "hero", icon: LayoutTemplate, label: "Hero", description: "Policy title and last updated date" }, { key: "body", icon: Type, label: "Rich text", description: "Policy body (sections build the table of contents)" }] as const).map(({ key, icon: Icon, label, description }) =>
              <button key={key} type="button" disabled={busy} aria-pressed={policyPanel === key} onClick={() => setPolicyPanel(key)}
                className="mb-1.5 flex items-center gap-3 rounded-2xl p-2.5 text-left w-full hover:bg-canvas aria-pressed:bg-brand-800 aria-pressed:text-white">
                <span className="size-9 rounded-xl grid place-items-center"><Icon className="size-[18px]" aria-hidden/></span>
                <span className="min-w-0"><strong className="block text-[14px]">{label}</strong><span className="block text-[12.5px] truncate">{description}</span></span>
              </button>)}
          </section>
          <Card title={policyPanel === "hero" ? "Hero block" : "Rich text block"}>
            {policyPanel === "hero" ? <Field label="Heading" required htmlFor={formId + "-policy-heading"}>
              <TextInput id={formId + "-policy-heading"} value={title} onChange={e => setTitle(e.target.value)} maxLength={160} required disabled={busy}/>
            </Field> : <fieldset disabled={busy} className="auth-form cms-fields"><legend className="sr-only">Policy content</legend>
              <CMSField field={{key:"body", label:"Policy body", kind:"richtext", min:0, max:30000}} value={body} onChange={value=>setBody(String(value))}/>
            </fieldset>}
          </Card>
        </div>}
      <aside className="min-w-0 grid md:grid-cols-2 2xl:grid-cols-1 gap-5">
        <Card title="Page">
          <fieldset className="space-y-4" disabled={busy}>
            <legend className="sr-only">Page details</legend>
            <CMSPageNavigation header={navigation.showInHeader} footer={navigation.showInFooter}
              onChange={(key, checked) => setNavigation(current => ({ ...current, [key]: checked }))}/>
            <Field label="Title" required htmlFor={formId + "-title"}>
              <TextInput id={formId + "-title"} required maxLength={160} value={title} onChange={e => setTitle(e.target.value)}/>
            </Field>
            <Field label="URL" required htmlFor={formId + "-slug"} hint="Enter lowercase letters, numbers and hyphens. The page address is reserved when you save the draft.">
              <TextInput id={formId + "-slug"} required pattern="[a-z][a-z0-9]*(-[a-z0-9]+)*" maxLength={55} placeholder="our-initiative" value={slug} onChange={e => setSlug(e.target.value)}/>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Template" htmlFor={formId + "-type"}>
                <select id={formId + "-type"} className={inputCls} value={template || ""} onChange={e => chooseTemplate(e.target.value as Template)}>
                  <option value="" disabled>Choose a template</option>
                  {templates.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
                </select>
              </Field>
              <Field label="Status" htmlFor={formId + "-status"}>
                <TextInput id={formId + "-status"} readOnly value="Draft"/>
              </Field>
            </div>
            <Field label="Reason for this draft" required htmlFor={formId + "-reason"} hint="Enter at least 20 characters.">
              <TextArea id={formId + "-reason"} required minLength={20} maxLength={1000} value={reason} onChange={e => setReason(e.target.value)}/>
            </Field>
          </fieldset>
        </Card>
        <Card title="SEO">
          <fieldset className="space-y-4" disabled={busy}>
            <legend className="sr-only">Search and sharing</legend>
            <Field label="Meta title" htmlFor={formId + "-meta-title"} hint="Optional. Defaults to the page title.">
              <TextInput id={formId + "-meta-title"} maxLength={160} value={metaTitle} onChange={e => setMetaTitle(e.target.value)}/>
            </Field>
            <Field label="Meta description" htmlFor={formId + "-meta-description"} counter={metaDescription.length + " / 500"} hint="Enter at least 10 characters when adding a description.">
              <TextArea id={formId + "-meta-description"} rows={3} minLength={10} maxLength={500} value={metaDescription} onChange={e => setMetaDescription(e.target.value)}/>
            </Field>
          </fieldset>
        </Card>
      </aside>
    </form>
  </>;
}
