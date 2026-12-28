import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { slugifyFilename } from "@/lib/file-index";

export const MAX_UPLOAD_BYTES = 1024 * 1024;
const MAX_NAME_ATTEMPTS = 1000;

export class UploadError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "UploadError";
    this.status = status;
  }
}

export interface StoredUpload {
  id: string;
  filename: string;
  bytes: number;
}

function baseNameOf(originalName: string): string {
  return path.basename(originalName.replace(/\\/g, "/"));
}

export function normalizeUploadName(originalName: string): { basename: string; slug: string } {
  const basename = baseNameOf(originalName);
  if (!/\.txt$/i.test(basename)) {
    throw new UploadError(400, "Only .txt files can be added to the lens.");
  }

  const slug = slugifyFilename(basename);
  if (!slug) {
    throw new UploadError(
      400,
      "The filename needs at least one letter or number (a–z, 0–9) before .txt.",
    );
  }

  return { basename, slug };
}

export function decodeTextUpload(bytes: Uint8Array): string {
  if (bytes.byteLength === 0) {
    throw new UploadError(400, "That file is empty. Add some text and try again.");
  }
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new UploadError(413, "Files must be 1 MB (1,048,576 bytes) or smaller.");
  }

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new UploadError(400, "Only UTF-8 plain text files can be added.");
  }

  if (text.includes("\u0000")) {
    throw new UploadError(400, "That file looks like binary content, not plain text.");
  }

  let controlChars = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 32 && code !== 9 && code !== 10 && code !== 12 && code !== 13) {
      controlChars += 1;
    }
  }
  if (controlChars > 0 && controlChars / text.length > 0.01) {
    throw new UploadError(400, "That file looks like binary content, not plain text.");
  }

  if (text.trim().length === 0) {
    throw new UploadError(400, "That file is empty. Add some text and try again.");
  }

  return text;
}

export async function storeUploadedText(
  contentDir: string,
  originalName: string,
  bytes: Uint8Array,
): Promise<StoredUpload> {
  const { slug } = normalizeUploadName(originalName);
  const text = decodeTextUpload(bytes);
  const payload = Buffer.from(text, "utf8");

  await mkdir(contentDir, { recursive: true });

  for (let attempt = 1; attempt <= MAX_NAME_ATTEMPTS; attempt++) {
    const filename = attempt === 1 ? `${slug}.txt` : `${slug}-${attempt}.txt`;
    const target = path.join(contentDir, filename);
    try {
      await writeFile(target, payload, { encoding: "utf8", flag: "wx" });
      return {
        id: slugifyFilename(filename),
        filename,
        bytes: payload.byteLength,
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") continue;
      throw error;
    }
  }

  throw new UploadError(
    409,
    "Too many documents already share that name. Rename the file and try again.",
  );
}
