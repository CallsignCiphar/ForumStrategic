/* eslint-disable @next/next/no-img-element */
import type {Block} from "../../../../backend/contracts/src/index";
/** Preview renderer: the same blocks the public site receives (HTML already sanitised by the API). */
export function BlockView({ blocks }: { blocks: Block[] }) {
  return (
    <div className="preview-prose">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "paragraph": return <p key={i} dangerouslySetInnerHTML={{ __html: b.html }} />;
          case "pullquote": return <figure key={i} className="article-pullquote"><blockquote dangerouslySetInnerHTML={{__html:b.html}}/>{b.attribution&&<figcaption>{b.attribution}</figcaption>}</figure>;
          case "callout": return <aside key={i} className={"article-callout callout-"+b.variant}><h3>{b.title||(b.variant==="note"?"Note":"Information")}</h3><div dangerouslySetInnerHTML={{__html:b.html}}/></aside>;
          case "references": return <section key={i}><h2>Sources and references</h2><ol>{b.items.map((r,j)=><li id={"source-"+(r.id||j+1)} key={j}>{r.text}{r.url&&<> <a href={r.url} target="_blank" rel="noopener noreferrer">View source</a></>}{r.cited&&<a href={"#citation-"+r.id}>Back to citation</a>}</li>)}</ol></section>;
          case "quote": return <blockquote key={i} dangerouslySetInnerHTML={{ __html: b.html }} />;
          case "heading": { const H = `h${b.level}` as "h2"; return b.html ? <H key={i} dangerouslySetInnerHTML={{__html:b.html}}/> : <H key={i}>{b.text}</H>; }
          case "list": { const L = b.ordered ? "ol" : "ul"; return <L key={i}>{b.items.map((it, j) => <li key={j} dangerouslySetInnerHTML={{ __html: it.html }} />)}</L>; }
          case "image": return <figure key={i}><img src={b.image.url} alt={b.image.alt} />{(b.image.caption||b.image.credit)&&<figcaption>{b.image.caption} {b.image.credit}</figcaption>}{b.image.download&&<a href={b.image.url+(b.image.url.includes("?")?"&":"?")+"download=1"}>Download infographic</a>}</figure>;
          case "gallery": return <figure key={i} className="gal">{b.images.map((g, j) => <figure key={j}><img src={g.url} alt={g.alt}/>{(g.caption||g.credit)&&<figcaption>{g.caption} {g.credit}</figcaption>}</figure>)}{b.caption && <figcaption>{b.caption}</figcaption>}</figure>;
          case "table": return <table key={i}><tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => (c.header ? <th key={k} colSpan={c.colspan} rowSpan={c.rowspan}>{c.html?<span dangerouslySetInnerHTML={{__html:c.html}}/>:c.text}</th> : <td key={k} colSpan={c.colspan} rowSpan={c.rowspan}>{c.html?<span dangerouslySetInnerHTML={{__html:c.html}}/>:c.text}</td>))}</tr>)}</tbody></table>;
          case "embed": return <p key={i}><em>Embedded media: {b.url}</em></p>;
          case "divider": return <hr key={i} />;
          default: return null;
        }
      })}
    </div>
  );
}
