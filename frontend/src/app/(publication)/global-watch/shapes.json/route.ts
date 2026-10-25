import {globeShapes} from '@/lib/world-map';
export const revalidate=86400;
export function GET(){return Response.json(globeShapes(),{headers:{'Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff','Link':'<https://www.naturalearthdata.com/>; rel="source"'}});}
