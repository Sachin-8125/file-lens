import { NextResponse } from "next/server";
import { getIndex, runAgent } from "@/lib/agent";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const query =
    typeof body === "object" && body !== null && "query" in body
      ? String((body as { query: unknown }).query)
      : "";

  if (query.trim().length === 0) {
    return NextResponse.json({ error: "Field `query` is required." }, { status: 400 });
  }

  const index = await getIndex();
  const { toolUsed, outcome } = await runAgent(index, query);

  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: 400 });
  }

  return NextResponse.json({
    toolUsed,
    result: {
      query: outcome.result.query,
      indexedFileCount: outcome.result.indexedFileCount,
      matches: outcome.result.matches,
    },
  });
}
