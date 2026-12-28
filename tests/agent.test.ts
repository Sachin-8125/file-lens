import { describe, expect, it } from "vitest";
import { AGENT_TOOL_REGISTRY, runAgent } from "@/lib/agent";
import { ReadOnlyFileIndex } from "@/lib/file-index";
import path from "node:path";

const indexPromise = ReadOnlyFileIndex.build(
  path.join(process.cwd(), "content"),
);

describe("agent tool registry", () => {
  it("exposes exactly one read-only search tool — never write/delete/move", () => {
    expect(AGENT_TOOL_REGISTRY.map((tool) => tool.name)).toEqual([
      "search_files",
    ]);
  });
});

describe("runAgent", () => {
  it("selects and calls the search_files tool for a document question", async () => {
    const index = await indexPromise;
    const { toolUsed, outcome } = await runAgent(index, "How long does pesto keep?");

    expect(toolUsed).toBe("search_files");
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.result.matches[0]?.filename).toBe("pesto-recipe.txt");
    expect(outcome.result.matches[0]?.quote).toContain("Keeps for one week");
  });

  it("refuses empty queries without calling the tool", async () => {
    const index = await indexPromise;
    const { toolUsed, outcome } = await runAgent(index, "   ");

    expect(toolUsed).toBeNull();
    expect(outcome.ok).toBe(false);
  });

  it("returns zero matches (not fabricated ones) for questions the files can't answer", async () => {
    const index = await indexPromise;
    const { outcome } = await runAgent(index, "airspeed velocity unladen swallow");

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.result.matches).toHaveLength(0);
  });
});
