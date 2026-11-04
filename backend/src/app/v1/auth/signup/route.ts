import { api } from "@/server/route";
import { HttpError } from "@/server/http";
/** Legacy reader signup is retired; existing accounts continue to sign in. */
export const POST = api(async () => { throw new HttpError(410, "signup_moved", "Choose a writer, researcher or photographer application at /join."); });
