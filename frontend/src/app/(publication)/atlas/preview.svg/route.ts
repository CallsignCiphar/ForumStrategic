import {api} from "@/lib/api";
import {coveragePreviewSvg} from "@/lib/coverage-preview";

// Public coverage is runtime data; a build must not depend on a reachable API or freeze its current pins.
export const dynamic='force-dynamic';
export async function GET(){
 const svg=coveragePreviewSvg(await api.coverage());
 return new Response(svg,{headers:{"Content-Type":"image/svg+xml; charset=utf-8","Cache-Control":"public, max-age=300","X-Content-Type-Options":"nosniff"}});
}
