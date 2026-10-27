import {z} from "zod";import {api} from "@/server/route";import {ok} from "@/server/http";import {liveAdvertising} from "@/server/ads";
export const GET=api(async req=>ok(await liveAdvertising(z.string().max(80).parse(new URL(req.url).searchParams.get("slotKey")),req)));
