/* eslint-disable @next/next/no-img-element */
type Img = { url: string; alt: string; caption?: string; width: number; height: number };
type Block =
  | { type: "paragraph" | "quote"; html: string; text: string }
  | { type: "heading"; level: 2 | 3 | 4; text: string }
  | { type: "list"; ordered: boolean; items: { html: string }[] }
  | { type: "image"; image: Img }
  | { type: "gallery"; images: Img[]; caption?: string }
  | { type: "table"; rows: { text: string; header: boolean; colspan?: number; rowspan?: number }[][] }
  | { type: "embed"; kind: string; url: string; title: string }
  | { type: "divider" };

/** Preview renderer: the same blocks the public site receives (HTML already sanitised by the API). */
export function BlockView({ blocks }: { blocks: Block[] }) {
  return (
    <div className="preview-prose">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "paragraph": return <p key={i} dangerouslySetInnerHTML={{ __html: b.html }} />;
          case "quote": return <blockquote key={i} dangerouslySetInnerHTML={{ __html: b.html }} />;
          case "heading": { const H = `h${b.level}` as "h2"; return <H key={i}>{b.text}</H>; }
          case "list": { const L = b.ordered ? "ol" : "ul"; return <L key={i}>{b.items.map((it, j) => <li key={j} dangerouslySetInnerHTML={{ __html: it.html }} />)}</L>; }
          case "image": return <figure key={i}><img src={b.image.url} alt={b.image.alt} />{b.image.caption && <figcaption>{b.image.caption}</figcaption>}</figure>;
          case "gallery": return <figure key={i} className="gal">{b.images.map((g, j) => <img key={j} src={g.url} alt={g.alt} />)}{b.caption && <figcaption>{b.caption}</figcaption>}</figure>;
          case "table": return <table key={i}><tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => (c.header ? <th key={k} colSpan={c.colspan} rowSpan={c.rowspan}>{c.text}</th> : <td key={k} colSpan={c.colspan} rowSpan={c.rowspan}>{c.text}</td>))}</tr>)}</tbody></table>;
          case "embed": return <p key={i}><em>Embedded media: {b.url}</em></p>;
          case "divider": return <hr key={i} />;
          default: return null;
        }
      })}
    </div>
  );
}
