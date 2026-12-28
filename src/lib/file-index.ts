import type { Dirent } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

export interface IndexedFile {
  id: string;
  filename: string;
  bytes: number;
  text: string;
  lines: string[];
}

export interface IndexStats {
  fileCount: number;
  totalBytes: number;
}

export class ReadOnlyFileIndex {
  private files = new Map<string, IndexedFile>();

  private constructor(
    private readonly contentDir: string,
    files: IndexedFile[],
  ) {
    for (const file of files) this.files.set(file.id, file);
  }

  static async build(contentDir: string): Promise<ReadOnlyFileIndex> {
    let entries: Dirent[] = [];
    try {
      entries = await readdir(contentDir, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    const files: IndexedFile[] = [];

    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(".txt")) continue;
      const fullPath = path.join(contentDir, entry.name);
      const info = await stat(fullPath);
      const text = await readFile(fullPath, "utf8");
      files.push({
        id: slugifyFilename(entry.name),
        filename: entry.name,
        bytes: info.size,
        text,
        lines: text.split(/\r?\n/),
      });
    }

    files.sort((a, b) => a.filename.localeCompare(b.filename));
    return new ReadOnlyFileIndex(contentDir, files);
  }

  all(): IndexedFile[] {
    return [...this.files.values()];
  }

  get(id: string): IndexedFile | undefined {
    return this.files.get(id);
  }

  stats(): IndexStats {
    return {
      fileCount: this.files.size,
      totalBytes: this.all().reduce((sum, file) => sum + file.bytes, 0),
    };
  }
}

export function slugifyFilename(filename: string): string {
  const base = filename.replace(/\.txt$/i, "");
  return base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}