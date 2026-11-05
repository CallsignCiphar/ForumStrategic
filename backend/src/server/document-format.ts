import {REPORT_FILE_MAX_MB} from '../../../shared/authoring-rules';
import {INBOX_ATTACHMENT_MAX_MB} from '../../../shared/enquiry-rules';
import path from "node:path";
import { PDFDocument, PDFDict, PDFName, PDFRef, PDFArray, PDFStream, PDFObject } from "pdf-lib";
import { unzipSync, zipSync, strToU8, strFromU8 } from "fflate";
import sharp from "sharp";
import { bad, HttpError } from "./http";

export const FILE_RULES = {
  publication_update: { label: "Update request attachment", maxMB: 5, extensions: ["pdf", "jpg", "jpeg", "png"] },
  inbox_attachment: { label: "Supporting document", maxMB: INBOX_ATTACHMENT_MAX_MB, extensions: ["pdf", "jpg", "jpeg", "png"] },
  application_response: {label:"Application reply attachment",maxMB:5,extensions:["pdf","jpg","jpeg","png"]},
  application_id: { label: "Application identity document", maxMB: 5, extensions: ["pdf", "jpg", "jpeg", "png"] },
  application_writing_sample: { label: "Application writing sample", maxMB: 5, extensions: ["pdf", "docx"] },
  report: { label: "Full report", maxMB: REPORT_FILE_MAX_MB, extensions: ["pdf"] },
  research_ethics: {label:"Ethics approval letter",maxMB:10,extensions:["pdf","jpg","jpeg","png"]},
  research_manuscript: { label: "Research manuscript", maxMB: 10, extensions: ["pdf", "docx"] },
  research_response: { label: "Response to reviewers", maxMB: 10, extensions: ["pdf"] },
  research_title_page: { label: "Title page", maxMB: 10, extensions: ["pdf"] },
  research_supplement: { label: "Supplementary file", maxMB: 10, extensions: ["pdf", "jpg", "jpeg", "png", "csv", "xlsx", "docx"] },
  review_annotation: { label: "Annotated review", maxMB: 10, extensions: ["pdf"] },
} as const;
export type FilePurpose = keyof typeof FILE_RULES;
export const FILE_PURPOSES = Object.keys(FILE_RULES) as [FilePurpose, ...FilePurpose[]];
export const MIME: Record<string, string> = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", csv: "text/csv", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
export function checkFileHeader(name: string, purpose: FilePurpose, bytes: Buffer) {
  const extension = path.extname(name).slice(1).toLowerCase(), rule = FILE_RULES[purpose];
  if (!(rule.extensions as readonly string[]).includes(extension)) throw bad(`Choose a ${rule.extensions.join(", ").toUpperCase()} file.`, "file");
  if (!bytes.length || bytes.length > rule.maxMB * 1024 * 1024) throw bad(`This file must be between 1 byte and ${rule.maxMB} MB.`, "file");
  const signature = extension === "pdf" ? bytes.subarray(0, 5).toString() === "%PDF-" : extension === "png" ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : ["jpg","jpeg"].includes(extension) ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 : ["docx","xlsx"].includes(extension) ? bytes.subarray(0,4).equals(Buffer.from([80,75,3,4])) : true;
  if (!signature) throw bad("The file contents do not match its extension. Export a new copy and try again.", "file");
  return { extension, mime: MIME[extension] };
}

/** Visit direct and indirect dictionaries, including arrays and stream dictionaries. */
function walkPdf(pdf: PDFDocument, visit: (dict: PDFDict) => void) {
  const seen = new Set<PDFObject>();
  function walk(object: PDFObject | undefined): void {
    if (!object || seen.has(object)) return;
    seen.add(object);
    if (object instanceof PDFRef) { walk(pdf.context.lookup(object)); return; }
    if (object instanceof PDFStream) { walk(object.dict); return; }
    if (object instanceof PDFArray) { for (const item of object.asArray()) walk(item); return; }
    if (object instanceof PDFDict) { visit(object); for (const [, value] of object.entries()) walk(value); }
  }
  for (const [, object] of pdf.context.enumerateIndirectObjects()) walk(object);
}

function xmlAttribute(value: string) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, entity: string) => {
    const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '\"', apos: "'" };
    if (entity.startsWith("#")) return String.fromCodePoint(parseInt(entity.slice(entity[1].toLowerCase() === "x" ? 2 : 1), entity[1].toLowerCase() === "x" ? 16 : 10));
    return named[entity.toLowerCase()];
  });
}

function checkOfficeRelationships(xml: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("External entities");
  for (const tag of xml.matchAll(/<(?:[\w.-]+:)?Relationship\b[^>]*>/g)) {
    const attributes = new Map<string, string>();
    for (const match of tag[0].matchAll(/([\w:.-]+)\s*=\s*(["'])(.*?)\2/gs)) attributes.set(match[1], xmlAttribute(match[3]));
    if (attributes.get("TargetMode") === "External") {
      const type = attributes.get("Type") || "", target = attributes.get("Target") || "";
      if (!type.endsWith("/relationships/hyperlink") || !/^(https?:|mailto:)/i.test(target)) throw new Error("External resources");
    }
  }
}

/** Rebuild a viewing copy: the original stays private and is never sent to reviewers. */
export async function prepareDocument(bytes: Buffer, extension: string, purpose: FilePurpose, ownerName: string) {
  let output = bytes, pageCount: number | null = null, authorMetadataWarning = false;
  if (extension === "pdf") {
    let pdf: PDFDocument;
    try { pdf = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true }); }
    catch { throw bad("This PDF cannot be read. Export an unencrypted PDF and try again."); }
    pageCount = pdf.getPageCount();
    if (!pageCount || pageCount > 1500) throw bad("Use a PDF containing between 1 and 1,500 pages.");
    const author = (pdf.getAuthor() || "").trim().toLowerCase();
    const names = ownerName.toLowerCase().split(/\s+/).filter(n => n.length > 2);
    authorMetadataWarning = !!author && (author.includes(ownerName.toLowerCase()) || names.some(n => author.includes(n)));
    const prohibited = new Set(["/JavaScript", "/JS", "/Launch", "/EmbeddedFiles", "/RichMedia", "/XFA", "/OpenAction", "/AA"]);
    walkPdf(pdf, object => {
      if (object.keys().some(key => prohibited.has(key.toString()))) throw bad("Interactive PDFs and embedded files are not supported. Export a flat PDF and try again.");
      const action = object.get(PDFName.of("S"));
      if (action instanceof PDFName && ["/JavaScript", "/Launch", "/SubmitForm", "/ImportData", "/GoToR"].includes(action.toString())) throw bad("This PDF contains an unsupported action. Export a flat PDF and try again.");
    });
    const clean = await PDFDocument.create({ updateMetadata: false });
    for (const page of await clean.copyPages(pdf, pdf.getPageIndices())) clean.addPage(page);
    // Copying pages excludes the source document's author/creator and catalogue XMP metadata.
    // Remove page-level metadata and annotation author fields as well.
    walkPdf(clean, object => {
      const metadata = object.get(PDFName.of("Metadata"));
      object.delete(PDFName.of("Metadata"));
      if (metadata instanceof PDFRef) clean.context.delete(metadata);
      if (object.has(PDFName.of("Subtype")) && object.has(PDFName.of("Rect"))) {
        object.delete(PDFName.of("T")); object.delete(PDFName.of("NM"));
      }
    });
    output = Buffer.from(await clean.save());
  } else if (["png", "jpg", "jpeg"].includes(extension)) {
    try {
      const image = sharp(bytes, { limitInputPixels: 50_000_000 }).rotate();
      if (purpose === "application_id") { const metadata = await image.metadata(); if (Math.min(metadata.width || 0, metadata.height || 0) < 600) throw bad("Use an ID image with at least 600 pixels on its shorter side."); }
      output = await (extension === "png" ? image.png() : image.jpeg({ quality: 92 })).toBuffer();
    } catch (error) { if (error instanceof HttpError) throw error; throw bad("This image cannot be read. Export a new PNG or JPEG and try again."); }
  } else if (["xlsx", "docx"].includes(extension)) {
    let total = 0, count = 0;
    try {
      const entries = unzipSync(bytes, { filter: entry => {
        total += entry.originalSize; count++;
        if (total > 80 * 1024 * 1024 || count > 5000 || entry.originalSize > 30 * 1024 * 1024 || entry.name.includes("..") || entry.name.startsWith("/")) throw new Error("Archive exceeds limits");
        if (/vbaProject|activeX|embeddings\//i.test(entry.name)) throw new Error("Active content");
        return true;
      }});
      if (!entries["[Content_Types].xml"] || !entries[extension === "docx" ? "word/document.xml" : "xl/workbook.xml"]) throw new Error("Incorrect Office format");
      for (const [name, data] of Object.entries(entries)) {
        if (name.endsWith(".rels")) checkOfficeRelationships(strFromU8(data));
        if (name === "docProps/custom.xml") entries[name] = strToU8('<?xml version="1.0" encoding="UTF-8"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties"/>');
        if (name === "docProps/app.xml") entries[name] = strToU8('<?xml version="1.0" encoding="UTF-8"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>PSF</Application></Properties>');
        if (/^docProps\/thumbnail\./.test(name)) delete entries[name];
        if (name.endsWith(".rels")) entries[name] = strToU8(strFromU8(entries[name]).replace(/<Relationship\b[^>]*Type=["'][^"']*thumbnail["'][^>]*\/?>/gi,""));
        if (name === "[Content_Types].xml") entries[name] = strToU8(strFromU8(entries[name]).replace(/<Override\b[^>]*PartName=["']\/docProps\/thumbnail\.[^"']+["'][^>]*\/?>/gi,""));
        if (/comments.*\.xml$/.test(name) || (name.startsWith("word/") && name.endsWith(".xml"))) entries[name] = strToU8(strFromU8(data).replace(/w:author="[^"]*"/g, 'w:author="Contributor"').replace(/w:initials="[^"]*"/g, 'w:initials=""').replace(/<author>[^<]*<\/author>/g, "<author>Contributor</author>"));
      }
      entries["docProps/core.xml"] = strToU8('<?xml version="1.0" encoding="UTF-8"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>Contributor</dc:creator></cp:coreProperties>');
      output = Buffer.from(zipSync(entries, { level: 6 }));
    } catch { throw bad("This Office file is invalid, too complex or contains active content. Export a plain DOCX, XLSX or PDF and try again."); }
  } else {
    try { const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); if (/[\u0000-\u0008\u000e-\u001f]/.test(text)) throw new Error(); }
    catch { throw bad("CSV files must contain plain UTF-8 text."); }
  }
  return { bytes: output, pageCount, authorMetadataWarning: purpose.startsWith("research_") && authorMetadataWarning };
}
