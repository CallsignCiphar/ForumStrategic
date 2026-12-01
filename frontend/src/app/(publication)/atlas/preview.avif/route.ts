import {coveragePosterResponse} from "@/lib/coverage-poster";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
 return coveragePosterResponse(request, "avif");
}
