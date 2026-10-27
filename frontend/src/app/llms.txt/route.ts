import { allSummaries, articleLine, llmsHeader } from "@/lib/llms";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await allSummaries();
  const byTopic = new Map<string, typeof items>();
  for (const a of items) byTopic.set(a.topic.name, [...(byTopic.get(a.topic.name) ?? []), a]);
  const lines = [
    ...llmsHeader(),
    "## Sections",
    "",
    `- [Front page](${siteUrl("/")}): curated lead stories, latest analysis and in-depth reports`,
    `- [Full text for language models](${siteUrl("/llms-full.txt")}): complete text of published articles, reports and research`,
    `- [RSS feed](${siteUrl("/feed.xml")})`,
    "",
    ...[...byTopic].flatMap(([topic, list]) => [`## ${topic}`, "", ...list.map(articleLine), ""]),
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
