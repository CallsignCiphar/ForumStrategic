import "server-only";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { publicPlatformConfig } from "./platform-config";
export async function requireResearchModule() {
  const configuration = await publicPlatformConfig(await headers());
  if (configuration.modules?.research.enabled !== true) notFound();
}
