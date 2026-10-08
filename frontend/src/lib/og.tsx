import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

const fontDir = join(process.cwd(), "src/assets/fonts");
const assets = Promise.all([
  readFile(join(fontDir, "SourceSerif4-Semibold.ttf")),
  readFile(join(fontDir, "Inter-SemiBold.otf")),
  readFile(join(process.cwd(), "public/brand/psf-emblem-300.png")),
]);

/** Branded 1200×630 share card: navy, gold rule, emblem, serif headline, optional photo. */
async function inlineImage(url?: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/jpeg";
    if (!/^image\/(jpeg|png)$/.test(type)) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

export async function renderOg({ kicker, title, meta, imageUrl: remoteImage }: { kicker: string; title: string; meta: string; imageUrl?: string | null }) {
  const [[serif, sans, emblem], imageUrl] = await Promise.all([assets, inlineImage(remoteImage)]);
  const emblemSrc = `data:image/png;base64,${emblem.toString("base64")}`;
  const size = imageUrl ? (title.length > 80 ? 40 : title.length > 50 ? 46 : 54) : title.length > 80 ? 54 : 64;
  const textWidth = imageUrl ? 700 : 1200;
  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", background: "#0f1a36", color: "#fff", fontFamily: "Inter" }}>
        <div style={{ width: 10, height: 630, background: "#f1bb3e", display: "flex" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 48px 52px 64px", width: textWidth - 10, height: 630 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ display: "flex", width: 76, height: 76, borderRadius: 76, background: "#fff", padding: 5, border: "2px solid #f1bb3e" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={emblemSrc} alt="" width={62} height={62} />
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontFamily: "Source Serif", fontSize: 30 }}>Pakistan Strategic Forum</span>
              <span style={{ fontSize: 13, letterSpacing: 3, color: "#b8c4d6", marginTop: 4 }}>DEFENCE · GEOPOLITICS · NATIONAL SECURITY</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 17, letterSpacing: 3, color: "#f1bb3e", marginBottom: 18 }}>{kicker.toUpperCase()}</span>
            <span style={{ fontFamily: "Source Serif", fontSize: size, lineHeight: 1.05, letterSpacing: -1.2 }}>{title}</span>
          </div>
          <span style={{ fontSize: 19, color: "#b8c4d6" }}>{meta}</span>
        </div>
        {imageUrl && (
          <div style={{ display: "flex", position: "relative", width: 500, height: 630 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt="" width={500} height={630} style={{ width: 500, height: 630, objectFit: "cover" }} />
            <div style={{ position: "absolute", top: 0, left: 0, width: 160, height: 630, display: "flex", backgroundImage: "linear-gradient(90deg, #0f1a36 0%, rgba(15,26,54,0) 100%)" }} />
          </div>
        )}
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Source Serif", data: serif, style: "normal", weight: 600 },
        { name: "Inter", data: sans, style: "normal", weight: 600 },
      ],
    },
  );
}
