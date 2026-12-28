import path from "node:path";
import { NextResponse } from "next/server";
import { getIndex, refreshIndex } from "@/lib/agent";
import {
  MAX_UPLOAD_BYTES,
  UploadError,
  normalizeUploadName,
  storeUploadedText,
} from "@/lib/upload";

export async function POST(request: Request) {
  try {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Send the file as multipart/form-data with a `file` field." },
        { status: 400 },
      );
    }

    const entry = form.get("file");
    if (!(entry instanceof File)) {
      return NextResponse.json(
        { error: "Attach a .txt file in the `file` field." },
        { status: 400 },
      );
    }

    try {
      normalizeUploadName(entry.name);
    } catch (error) {
      if (error instanceof UploadError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      throw error;
    }

    if (entry.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Files must be 1 MB (1,048,576 bytes) or smaller." },
        { status: 413 },
      );
    }

    const bytes = new Uint8Array(await entry.arrayBuffer());
    const stored = await storeUploadedText(
      path.join(process.cwd(), "content"),
      entry.name,
      bytes,
    );

    const index = await refreshIndex();
    const file = index.get(stored.id) ?? (await getIndex()).get(stored.id);
    if (!file) {
      return NextResponse.json(
        { error: "The file was saved but could not be indexed. Try again." },
        { status: 500 },
      );
    }

    const meta = {
      id: file.id,
      filename: file.filename,
      bytes: file.bytes,
      preview: file.lines.find((line) => line.trim().length > 0) ?? "",
    };

    return NextResponse.json(
      { ...meta, file: meta, stats: index.stats() },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("File upload failed:", error);
    return NextResponse.json(
      { error: "The file could not be saved. Please try again." },
      { status: 500 },
    );
  }
}
