import { allSummaries, articleLine, llmsHeader } from "@/lib/llms";
import { siteUrl } from "@/lib/site";

export const revalidate = 3600;

export async function GET() {
  const items = await allSummaries().catch(() => []);
  const byTopic = new Map<string, typeof items>();
  for (const a of items) byTopic.set(a.topic.name, [...(byTopic.get(a.topic.name) ?? []), a]);
  const lines = [
    ...llmsHeader(),
    "## Sections",
    "",
    `- [Front page](${siteUrl("/")}): curated lead stories, latest analysis and in-depth reports`,
    `- [Full text for language models](${siteUrl("/llms-full.txt")}): complete text of migrated articles`,
    `- [RSS feed](${siteUrl("/feed.xml")})`,
    "",
    ...[...byTopic].flatMap(([topic, list]) => [`## ${topic}`, "", ...list.map(articleLine), ""]),
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
