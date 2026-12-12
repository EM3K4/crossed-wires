import type { Brief } from "./types.ts";

function bullets(items: string[]): string[] {
  return items.length ? items.map((i) => `- ${i}`) : ["- None listed"];
}

/** Turns the structured brief into Markdown. Pure and deterministic. */
export function briefToMarkdown(b: Brief): string {
  const out: string[] = [];
  out.push(`# ${b.title}`, "", b.summary, "");

  out.push("## Objectives", "", ...bullets(b.objectives), "");
  out.push("## In scope", "", ...bullets(b.inScope), "");
  out.push("## Out of scope", "", ...bullets(b.outOfScope), "");

  out.push("## Decisions the team agreed", "");
  if (b.decisions.length === 0) {
    out.push("The team's answers were aligned, so no disagreements needed resolving.", "");
  } else {
    for (const d of b.decisions) {
      out.push(`### ${d.topic}`, "", `**Decision:** ${d.decision}`, "");
      if (d.rationale) out.push(`*Why:* ${d.rationale}`, "");
    }
  }

  out.push("## Risks", "");
  if (b.risks.length === 0) out.push("- None listed");
  for (const r of b.risks) out.push(`- ${r.risk} Mitigation: ${r.mitigation}`);
  out.push("");

  out.push("## Next steps", "", ...bullets(b.nextSteps), "");
  return out.join("\n");
}

export function briefFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return `${slug || "work-brief"}.md`;
}
