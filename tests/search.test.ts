import { describe, expect, it } from "vitest";
import { ReadOnlyFileIndex, slugifyFilename } from "@/lib/file-index";
import { searchFiles, tokenize } from "@/lib/search";
import path from "node:path";

const indexPromise = ReadOnlyFileIndex.build(
  path.join(process.cwd(), "content"),
);

describe("ReadOnlyFileIndex", () => {
  it("indexes only .txt files in the content folder", async () => {
    const index = await indexPromise;
    expect(index.stats().fileCount).toBeGreaterThanOrEqual(5);
    for (const file of index.all()) {
      expect(file.filename).toMatch(/\.txt$/);
    }
  });

  it("derives stable slug ids", () => {
    expect(slugifyFilename("q3-review.txt")).toBe("q3-review");
    expect(slugifyFilename("My Notes.TXT")).toBe("my-notes");
  });

  it("looks files up by slug id and rejects unknown ids", async () => {
    const index = await indexPromise;
    expect(index.get("lease-apartment")?.filename).toBe("lease-apartment.txt");
    expect(index.get("does-not-exist")).toBeUndefined();
  });
});

describe("searchFiles", () => {
  it("finds a document for a specific question and quotes real evidence", async () => {
    const index = await indexPromise;
    const result = searchFiles(
      index.all(),
      "What is the security deposit for the apartment?",
    );

    expect(result.matches.length).toBeGreaterThan(0);
    expect(result.matches[0].filename).toBe("lease-apartment.txt");

    const lease = index.get("lease-apartment");
    expect(lease).toBeDefined();
    // The quote must appear verbatim in the source file — grounding check.
    expect(lease!.text).toContain(result.matches[0].quote);
    expect(lease!.lines[result.matches[0].lineNumber - 1].trim()).toBe(
      result.matches[0].quote,
    );
  });

  it("does not claim information absent from the files", async () => {
    const index = await indexPromise;
    const result = searchFiles(index.all(), "What is the airspeed velocity of an unladen swallow?");

    expect(result.matches).toHaveLength(0);
  });

  it("ranks a more relevant file above a weaker match", async () => {
    const index = await indexPromise;
    const result = searchFiles(index.all(), "Is flood damage covered by home insurance?");

    expect(result.matches[0].filename).toBe("insurance-policy.txt");
    expect(result.matches[0].score).toBeGreaterThanOrEqual(result.matches[1]?.score ?? 0);
  });

  it("cites content evidence rather than a bare title line", async () => {
    const index = await indexPromise;
    const result = searchFiles(index.all(), "How long does pesto keep?");

    expect(result.matches[0].filename).toBe("pesto-recipe.txt");
    expect(result.matches[0].quote).toContain("Keeps for one week");
  });

  it("drops stopwords when tokenizing", () => {
    expect(tokenize("What is the capital of Portugal?")).toEqual(["capital", "portugal"]);
  });
});
