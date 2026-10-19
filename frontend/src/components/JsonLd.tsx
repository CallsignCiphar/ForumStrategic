import {headers} from "next/headers";
/** Renders structured data. `<` is escaped so content can never close the script tag. */
export async function JsonLd({ data }: { data: object }) {
  const nonce=(await headers()).get("x-nonce")||undefined;
  return (
    <script nonce={nonce}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
