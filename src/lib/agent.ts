import path from "node:path";
import { ReadOnlyFileIndex, type IndexedFile } from "@/lib/file-index";
import { searchFiles, type SearchResult } from "@/lib/search";

export interface AgentToolCall {
  name: string;
  args: unknown;
}

export type AgentToolName = "search_files";

export type AgentToolOutcome =
  | { ok: true; tool: "search_files"; result: SearchResult }
  | { ok: false; error: string };

export const AGENT_TOOL_REGISTRY: readonly {
  name: AgentToolName;
  description: string;
  whenToUse: string;
}[] = [
  {
    name: "search_files",
    description:
      "Search the personal document index for a natural-language question. Returns matching filenames with short verbatim quotes from the documents as evidence.",
    whenToUse:
      "Use when the user asks a question that might be answered by one of the indexed documents.",
  },
] as const;

export async function runAgent(
  index: ReadOnlyFileIndex,
  query: string,
): Promise<{
  toolUsed: AgentToolName | null;
  outcome: AgentToolOutcome;
}> {
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    return {
      toolUsed: null,
      outcome: { ok: false, error: "Query must not be empty." },
    };
  }

  const tool = AGENT_TOOL_REGISTRY[0];
  return {
    toolUsed: tool.name,
    outcome: {
      ok: true,
      tool: "search_files",
      result: searchFiles(index.all(), trimmed),
    },
  };
}

let indexPromise: Promise<ReadOnlyFileIndex> | null = null;

export function getIndex(): Promise<ReadOnlyFileIndex> {
  if (!indexPromise) {
    indexPromise = ReadOnlyFileIndex.build(path.join(process.cwd(), "content"));
  }
  return indexPromise;
}

export function invalidateIndex(): void {
  indexPromise = null;
}

export async function refreshIndex(): Promise<ReadOnlyFileIndex> {
  invalidateIndex();
  return getIndex();
}

export type { IndexedFile, SearchResult };
