import { json, preflight } from "@/lib/http";
import { TOPICS } from "@/lib/taxonomy";

export function OPTIONS(req: Request) {
  return preflight(req);
}

export function GET(req: Request) {
  return json(req, { items: TOPICS }, { maxAge: 3600 });
}
