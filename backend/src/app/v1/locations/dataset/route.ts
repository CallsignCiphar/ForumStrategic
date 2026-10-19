import fs from "node:fs/promises";
import path from "node:path";
export async function GET(){const data=await fs.readFile(path.join(process.cwd(),"data/geography/locations.json.gz"));return new Response(new Uint8Array(data),{headers:{"Content-Type":"application/json; charset=utf-8","Content-Encoding":"gzip","Content-Disposition":'attachment; filename="psf-geography-odbl.json"',"Cache-Control":"public, max-age=86400","Link":'<https://opendatacommons.org/licenses/odbl/1-0/>; rel="license", <https://github.com/mledoze/countries>; rel="source", <https://www.geonames.org/>; rel="source"'}});}
