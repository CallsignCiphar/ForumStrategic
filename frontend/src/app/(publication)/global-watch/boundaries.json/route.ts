import {globeBoundaries} from "@/lib/world-map";
export const revalidate=86400;
export function GET(){return Response.json(globeBoundaries(),{headers:{"Cache-Control":"public, max-age=86400","X-Content-Type-Options":"nosniff","Link":'<https://www.pedokp.gov.pk/wp-content/uploads/2024/04/politicalmapPakistan.pdf>; rel="source", <https://www.naturalearthdata.com/>; rel="source", <https://github.com/mledoze/countries>; rel="source", <https://opendatacommons.org/licenses/odbl/1-0/>; rel="license"'}});}
