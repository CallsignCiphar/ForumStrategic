import { notFound } from "next/navigation";
import { SHOW_PREVIEW } from "./site";

/** Call first in pages that still render preview content: they 404 unless previews are enabled. */
export function previewOnly() {
  if (!SHOW_PREVIEW) notFound();
}
export { SHOW_PREVIEW };
