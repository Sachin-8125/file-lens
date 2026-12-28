import { NextResponse } from "next/server";
import { getIndex } from "@/lib/agent";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[a-z0-9-]+$/.test(id)) {
    return NextResponse.json({ error: "Invalid file id." }, { status: 400 });
  }

  const index = await getIndex();
  const file = index.get(id);
  if (!file) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  return NextResponse.json({
    id: file.id,
    filename: file.filename,
    bytes: file.bytes,
    text: file.text,
  });
}