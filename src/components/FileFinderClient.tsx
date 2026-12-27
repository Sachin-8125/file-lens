"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "motion/react";

interface FileMeta {
  id: string;
  filename: string;
  bytes: number;
  preview: string;
}

interface SearchMatch {
  filename: string;
  id: string;
  lineNumber: number;
  quote: string;
  score: number;
}

interface AgentResponse {
  toolUsed: string | null;
  result: { query: string; indexedFileCount: number; matches: SearchMatch[] };
}

interface ErrorState {
  message: string;
  query: string;
}

type Status = "idle" | "searching" | "done" | "error";

const SAMPLE_QUESTIONS = [
  "What is the security deposit for the apartment?",
  "Is flood damage covered by my home insurance?",
  "How long does pesto keep in the fridge?",
  "What was the churn rate in Q3?",
  "How many miles is the longest training run?",
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export default function FileFinderClient({
  files,
  indexedFileCount,
}: {
  files: FileMeta[];
  indexedFileCount: number;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<AgentResponse | null>(null);
  const [error, setError] = useState<ErrorState | null>(null);
  const reducedMotion = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);

  const motionConfig = useMemo(
    () => ({
      initial: reducedMotion ? undefined : { opacity: 0, y: 14 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: reducedMotion ? 0 : 0.45, ease: [0.25, 0.1, 0.25, 1] as const },
    }),
    [reducedMotion],
  );

  async function ask(question: string) {
    const trimmed = question.trim();
    if (trimmed.length === 0 || status === "searching") return;

    setQuery(trimmed);
    setStatus("searching");
    setError(null);

    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });
      const data = await response.json();
      if (!response.ok) {
        setStatus("error");
        setError({
          message: typeof data.error === "string" ? data.error : "Search failed.",
          query: trimmed,
        });
        return;
      }
      setResult(data as AgentResponse);
      setStatus("done");
    } catch {
      setStatus("error");
      setError({ message: "Could not reach the search endpoint.", query: trimmed });
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(query);
  }

  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "64px 24px 96px" }}>
      <motion.header {...motionConfig}>
        <p
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 13,
            letterSpacing: "0.08em",
            color: "var(--accent)",
            textTransform: "uppercase",
          }}
        >
          Read-only · {indexedFileCount} documents indexed
        </p>
        <h1
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "clamp(34px, 6vw, 52px)",
            lineHeight: 1.1,
            margin: "12px 0 10px",
          }}
        >
          Personal file-finder
        </h1>
        <p style={{ color: "var(--ink-muted)", maxWidth: 540 }}>
          Ask a question and the agent picks its <code style={{ fontFamily: "var(--font-mono)", fontSize: 14 }}>search_files</code> tool,
          scans the indexed documents, and points you to the file that may answer it — with
          a verbatim quote as evidence. It never claims anything the files don&apos;t say.
        </p>
      </motion.header>

      <motion.form
        {...motionConfig}
        transition={{ ...motionConfig.transition, delay: 0.08 }}
        onSubmit={handleSubmit}
        style={{ display: "flex", gap: 10, marginTop: 28, flexWrap: "wrap" }}
      >
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="e.g. What is the security deposit for the apartment?"
          aria-label="Ask a question about your documents"
          style={{
            flex: "1 1 320px",
            minWidth: 240,
            padding: "14px 16px",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            background: "var(--surface)",
            fontSize: 16,
            color: "var(--ink)",
            outline: "none",
            boxShadow: "var(--shadow)",
          }}
        />
        <button
          type="submit"
          disabled={status === "searching"}
          style={{
            padding: "14px 24px",
            border: "none",
            borderRadius: "var(--radius)",
            background: "var(--ink)",
            color: "#fff",
            fontSize: 16,
            cursor: status === "searching" ? "wait" : "pointer",
            opacity: status === "searching" ? 0.6 : 1,
          }}
        >
          {status === "searching" ? "Searching…" : "Ask"}
        </button>
      </motion.form>

      <motion.section
        {...motionConfig}
        transition={{ ...motionConfig.transition, delay: 0.14 }}
        style={{ marginTop: 14, display: "flex", gap: 8, flexWrap: "wrap" }}
      >
        {SAMPLE_QUESTIONS.map((question) => (
          <button
            key={question}
            type="button"
            onClick={() => void ask(question)}
            style={{
              padding: "8px 14px",
              borderRadius: 999,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--ink-muted)",
              fontSize: 13.5,
              cursor: "pointer",
            }}
          >
            {question}
          </button>
        ))}
      </motion.section>

      {status === "searching" && (
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0 }}
          animate={{ opacity: 1 }}
          style={{
            marginTop: 32,
            padding: "20px 22px",
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            fontFamily: "var(--font-mono)",
            fontSize: 14,
            color: "var(--ink-muted)",
          }}
        >
          agent → tool: <strong style={{ color: "var(--accent)" }}>search_files</strong>
          <span aria-hidden style={{ display: "inline-block", marginLeft: 4 }}>
            <motion.span
              animate={reducedMotion ? undefined : { opacity: [0.3, 1, 0.3] }}
              transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut" }}
            >
              ●
            </motion.span>
          </span>
        </motion.div>
      )}

      {status === "error" && error && (
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          role="alert"
          style={{
            marginTop: 32,
            padding: "18px 20px",
            background: "#fdf2f0",
            border: "1px solid #efcecf",
            borderRadius: "var(--radius)",
            color: "#8c3a33",
          }}
        >
          {error.message}
        </motion.div>
      )}

      {status === "done" && result && (
        <motion.section
          initial={reducedMotion ? undefined : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.4, ease: [0.25, 0.1, 0.25, 1] }}
          style={{ marginTop: 36 }}
        >
          <p style={{ fontFamily: "var(--font-mono)", fontSize: 13, color: "var(--ink-muted)" }}>
            agent called <strong style={{ color: "var(--accent)" }}>{result.toolUsed}</strong> · searched{" "}
            {result.result.indexedFileCount} files
          </p>

          {result.result.matches.length === 0 ? (
            <div
              style={{
                marginTop: 14,
                padding: "20px 22px",
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius)",
                color: "var(--ink-muted)",
              }}
            >
              No indexed document appears to answer “{result.result.query}”. The agent will not
              guess — it only reports what the files actually contain.
            </div>
          ) : (
            <ul style={{ listStyle: "none", marginTop: 14, display: "grid", gap: 14 }}>
              {result.result.matches.map((match, index) => (
                <motion.li
                  key={match.id}
                  initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.35,
                    delay: reducedMotion ? 0 : 0.06 * index,
                    ease: [0.25, 0.1, 0.25, 1],
                  }}
                  style={{
                    padding: "18px 20px",
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius)",
                    boxShadow: "var(--shadow)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
                    <strong style={{ fontFamily: "var(--font-mono)", fontSize: 15 }}>
                      {match.filename}
                    </strong>
                    <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
                      line {match.lineNumber}
                    </span>
                  </div>
                  <blockquote
                    style={{
                      marginTop: 10,
                      padding: "10px 14px",
                      borderLeft: "3px solid var(--accent)",
                      background: "var(--surface-muted)",
                      borderRadius: "0 8px 8px 0",
                      fontFamily: "var(--font-serif)",
                      fontSize: 15,
                      color: "var(--ink)",
                    }}
                  >
                    “{match.quote}”
                  </blockquote>
                </motion.li>
              ))}
            </ul>
          )}
        </motion.section>
      )}

      <motion.section
        {...motionConfig}
        transition={{ ...motionConfig.transition, delay: 0.2 }}
        style={{ marginTop: 64 }}
      >
        <h2 style={{ fontFamily: "var(--font-serif)", fontSize: 24, marginBottom: 6 }}>
          Indexed documents
        </h2>
        <p style={{ color: "var(--ink-muted)", fontSize: 14, marginBottom: 16 }}>
          The index is built from reads only — the agent has no delete, move, or write capability.
        </p>
        <ul style={{ listStyle: "none", display: "grid", gap: 8 }}>
          {files.map((file) => (
            <li
              key={file.id}
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: 12,
                flexWrap: "wrap",
                padding: "12px 16px",
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius)",
              }}
            >
              <strong style={{ fontFamily: "var(--font-mono)", fontSize: 14 }}>{file.filename}</strong>
              <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>{formatBytes(file.bytes)}</span>
              <span
                style={{
                  fontSize: 13.5,
                  color: "var(--ink-muted)",
                  flex: "1 1 200px",
                  minWidth: 0,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {file.preview}
              </span>
            </li>
          ))}
        </ul>
      </motion.section>
    </main>
  );
}