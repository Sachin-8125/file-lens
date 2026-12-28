import { NextResponse } from "next/server";
import { getIndex } from "@/lib/agent";

export async function GET() {
  const index = await getIndex();
  const stats = index.stats();
  return NextResponse.json({
    stats,
    files: index.all().map((file) => ({
      id: file.id,
      filename: file.filename,
      bytes: file.bytes,
      preview: file.lines.find((line) => line.trim().length > 0) ?? "",
    })),
  });
}