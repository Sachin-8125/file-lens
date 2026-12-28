import { afterEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/agent/route";
import { GET as listFiles } from "@/app/api/files/route";
import { GET as getFile } from "@/app/api/files/[id]/route";

function jsonRequest(body: unknown): Request {
  return new Request("http://localhost/api/agent", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

const originalCwd = process.cwd();

afterEach(() => {
  process.chdir(originalCwd);
});

describe("POST /api/agent", () => {
  it("returns grounded matches with the tool that was used", async () => {
    const response = await POST(jsonRequest({ query: "What was the churn rate in Q3?" }));
    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.toolUsed).toBe("search_files");
    expect(data.result.matches[0].filename).toBe("q3-review.txt");
    expect(data.result.matches[0].quote).toContain("2.1%");
    expect(data.result.indexedFileCount).toBeGreaterThanOrEqual(5);
  });

  it("rejects an invalid JSON body with 400", async () => {
    const response = await POST(jsonRequest("{not json"));
    expect(response.status).toBe(400);
  });

  it("rejects a missing query with 400", async () => {
    const response = await POST(jsonRequest({}));
    expect(response.status).toBe(400);
  });
});

describe("GET /api/files", () => {
  it("lists indexed files with metadata", async () => {
    const response = await listFiles();
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.files.length).toBeGreaterThanOrEqual(5);
    expect(data.files[0]).toHaveProperty("bytes");
  });
});

describe("GET /api/files/[id]", () => {
  it("returns a single document by slug id", async () => {
    const response = await getFile(new Request("http://localhost"), {
      params: Promise.resolve({ id: "marathon-training" }),
    });
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.filename).toBe("marathon-training.txt");
    expect(data.text).toContain("20 miles");
  });

  it("rejects path-like ids (no filesystem traversal)", async () => {
    const response = await getFile(new Request("http://localhost"), {
      params: Promise.resolve({ id: "../content/lease-apartment" }),
    });
    expect(response.status).toBe(400);
  });

  it("404s for an unknown id", async () => {
    const response = await getFile(new Request("http://localhost"), {
      params: Promise.resolve({ id: "no-such-doc" }),
    });
    expect(response.status).toBe(404);
  });
});
