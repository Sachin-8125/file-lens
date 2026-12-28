"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { AgentResponse, FileMeta, PreviewTarget, SearchStatus } from "./lens/types";
import { LensField, LensMark } from "./lens/icons";
import { formatBytes, padCount, pluralize } from "./lens/format";
import SearchComposer from "./lens/SearchComposer";
import EvidencePanel from "./lens/EvidencePanel";
import UploadZone from "./lens/UploadZone";
import DocumentPreview from "./lens/DocumentPreview";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const SEARCH_MIN_VISIBLE_MS = 880;
const ERROR_MIN_VISIBLE_MS = 320;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function errorMessageFrom(payload: unknown, fallback: string): string {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof (payload as { error: unknown }).error === "string"
  ) {
    return (payload as { error: string }).error;
  }
  return fallback;
}

function isAgentResponse(payload: unknown): payload is AgentResponse {
  if (!payload || typeof payload !== "object") return false;
  const result = (payload as { result?: unknown }).result;
  if (!result || typeof result !== "object") return false;
  const record = result as Record<string, unknown>;
  return (
    typeof record.query === "string" &&
    typeof record.indexedFileCount === "number" &&
    Array.isArray(record.matches)
  );
}

function sortFiles(files: FileMeta[]): FileMeta[] {
  return [...files].sort((a, b) => a.filename.localeCompare(b.filename));
}

export default function FileFinderClient({
  files,
  indexedFileCount,
  totalBytes,
}: {
  files: FileMeta[];
  indexedFileCount: number;
  totalBytes?: number;
}) {
  const reduce = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const searchingRef = useRef(false);
  const requestRef = useRef(0);

  const [fileList, setFileList] = useState<FileMeta[]>(() => sortFiles(files));
  const [query, setQuery] = useState("");
  const [asked, setAsked] = useState("");
  const [status, setStatus] = useState<SearchStatus>("idle");
  const [result, setResult] = useState<AgentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState(0);
  const [preview, setPreview] = useState<PreviewTarget | null>(null);

  const bytesTotal = useMemo(
    () => fileList.reduce((sum, file) => sum + file.bytes, 0),
    [fileList],
  );
  const docsCount = fileList.length > 0 ? fileList.length : indexedFileCount;
  const docsBytes = fileList.length > 0 ? bytesTotal : (totalBytes ?? 0);

  const searchLiveMessage =
    status === "searching"
      ? `Searching ${docsCount} indexed ${pluralize(docsCount, "document")} for evidence…`
      : status === "done" && result
        ? result.result.matches.length === 0
          ? "No indexed document appears to answer that question."
          : `Found ${result.result.matches.length} ${pluralize(
              result.result.matches.length,
              "receipt",
            )} across ${result.result.indexedFileCount} ${pluralize(
              result.result.indexedFileCount,
              "document",
            )}.`
        : status === "error"
          ? `Search failed. ${error ?? "Please try again."}`
          : "";

  const ask = useCallback(async (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      inputRef.current?.focus();
      return;
    }
    if (searchingRef.current) return;

    searchingRef.current = true;
    const requestId = ++requestRef.current;
    const startedAt = performance.now();

    setQuery(trimmed);
    setAsked(trimmed);
    setStatus("searching");
    setError(null);

    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });

      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (requestId !== requestRef.current) return;

      if (!response.ok) {
        const remaining = ERROR_MIN_VISIBLE_MS - (performance.now() - startedAt);
        if (remaining > 0) await delay(remaining);
        if (requestId !== requestRef.current) return;
        setError(errorMessageFrom(payload, "Search failed. Please try again."));
        setStatus("error");
        return;
      }

      if (!isAgentResponse(payload)) {
        setError("The search returned an unexpected response. Please try again.");
        setStatus("error");
        return;
      }

      const remaining = SEARCH_MIN_VISIBLE_MS - (performance.now() - startedAt);
      if (remaining > 0) await delay(remaining);
      if (requestId !== requestRef.current) return;

      setResult(payload);
      setToken((value) => value + 1);
      setStatus("done");
    } catch {
      if (requestId !== requestRef.current) return;
      setError("Could not reach the search endpoint. Check your connection and try again.");
      setStatus("error");
    } finally {
      if (requestId === requestRef.current) searchingRef.current = false;
    }
  }, []);

  const retrySearch = useCallback(() => {
    void ask(asked.length > 0 ? asked : query);
  }, [ask, asked, query]);

  const handleSample = useCallback(
    (question: string) => {
      void ask(question);
    },
    [ask],
  );

  const refreshFiles = useCallback(async () => {
    try {
      const response = await fetch("/api/files", { cache: "no-store" });
      if (!response.ok) return;
      const payload: unknown = await response.json();
      if (
        payload &&
        typeof payload === "object" &&
        Array.isArray((payload as { files?: unknown }).files)
      ) {
        setFileList(sortFiles((payload as { files: FileMeta[] }).files));
      }
    } catch {
      return;
    }
  }, []);

  const handleUploaded = useCallback(
    (meta: FileMeta) => {
      setFileList((previous) => {
        const exists = previous.some((file) => file.id === meta.id);
        const next = exists
          ? previous.map((file) => (file.id === meta.id ? meta : file))
          : [...previous, meta];
        return sortFiles(next);
      });
      void refreshFiles();
    },
    [refreshFiles],
  );

  const openPreview = useCallback((target: PreviewTarget) => {
    setPreview(target);
  }, []);

  const closePreview = useCallback(() => {
    setPreview(null);
  }, []);

  return (
    <div className="app-shell">
      <main className="canvas" id="main-content" tabIndex={-1}>
        <motion.div
          className="canvas-top"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduce ? 0 : 0.4, ease: "easeOut" }}
        >
          <p className="top-brand">
            <LensMark size={22} />
            <span>
              File <em>Lens</em>
            </span>
          </p>
          <p className="top-meta top-meta-left">
            <span className="top-dot" aria-hidden="true" />
            Personal file-finder <span className="meta-sep" aria-hidden="true">·</span> Reading
            room
          </p>
          <p className="top-meta top-meta-right">
            <span className="meta-long">
              Read-only agent <span className="meta-sep" aria-hidden="true">·</span> searches
              &amp; cites only
            </span>
            <span className="meta-short">Read-only agent</span>
          </p>
        </motion.div>

        <header className="masthead">
          <LensField className="lens-field" />
          <motion.div
            className="masthead-inner"
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0 : 0.6, ease: EASE_OUT, delay: reduce ? 0 : 0.04 }}
          >
            <div className="masthead-head">
              <p className="kicker">
                <span className="kicker-rule" aria-hidden="true" />
                The archive desk <span className="kicker-sep" aria-hidden="true">/</span> Est.
                local
              </p>
              <aside className="masthead-note" aria-label="How the agent works">
                <p>
                  One read-only tool, <code>search_files</code>. Every answer is a verbatim quote
                  with a filename and line number — or an honest &ldquo;not in your files.&rdquo;
                </p>
              </aside>
            </div>

            <h1 className="masthead-title">
              Ask your files anything.
              <br />
              <em>
                Get receipts<span className="title-dot">.</span>
              </em>
            </h1>

            <div className="masthead-foot">
              <p className="masthead-sub">
                No fabricated summaries. No edits. Just the lines that answer your question, ready
                to verify against the source.
              </p>
              <p className="stamp" aria-hidden="true">
                Ask · Cite · Verify
              </p>
            </div>
          </motion.div>
        </header>

        <motion.div
          className="reveal"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.55, ease: EASE_OUT, delay: reduce ? 0 : 0.14 }}
        >
          <SearchComposer
            query={query}
            onQueryChange={setQuery}
            status={status}
            onSubmit={() => void ask(query)}
            onSample={handleSample}
            inputRef={inputRef}
          />
        </motion.div>

        <motion.div
          className="reveal"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.55, ease: EASE_OUT, delay: reduce ? 0 : 0.2 }}
        >
          <EvidencePanel
            status={status}
            result={result}
            error={error}
            token={token}
            indexedCount={docsCount}
            onRetry={retrySearch}
            onOpen={openPreview}
          />
        </motion.div>

        <p className="sr-only" role="status" aria-live="polite">
          {searchLiveMessage}
        </p>

        <footer className="canvas-foot">
          <p className="foot-note">
            <span className="foot-mark" aria-hidden="true">
              <LensMark size={18} sweep={false} />
            </span>
            Grounded in your files — never invented
          </p>
          <p className="foot-meta">
            Local &amp; private <span aria-hidden="true">·</span> {docsCount}{" "}
            {pluralize(docsCount, "document")} on this machine
          </p>
        </footer>
      </main>

      <motion.aside
        className="rail"
        aria-label="Upload and indexed documents"
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reduce ? 0 : 0.5, ease: "easeOut", delay: reduce ? 0 : 0.1 }}
      >
        <div className="rail-brand">
          <div className="brand-lockup">
            <span className="brand-mark" aria-hidden="true">
              <LensMark size={46} />
            </span>
            <div>
              <p className="brand-word">
                File <em>Lens</em>
              </p>
              <p className="brand-tag">Personal file-finder</p>
            </div>
          </div>
          <p className="readonly-pill">
            <span className="pill-dot" aria-hidden="true" />
            Read-only agent · searches &amp; cites only
          </p>
        </div>

        <div className="rail-stats" role="group" aria-label="Index at a glance">
          <div className="stat">
            <span className="stat-value-wrap">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={docsCount}
                  className="stat-value"
                  initial={reduce ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
                  transition={{ duration: reduce ? 0 : 0.28, ease: EASE_OUT }}
                >
                  {padCount(docsCount)}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="stat-label">Documents indexed</span>
          </div>
          <span className="stat-divider" aria-hidden="true" />
          <div className="stat">
            <span className="stat-value-wrap">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={formatBytes(docsBytes)}
                  className="stat-value stat-value-size"
                  initial={reduce ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
                  transition={{ duration: reduce ? 0 : 0.28, ease: EASE_OUT }}
                >
                  {formatBytes(docsBytes)}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="stat-label">Total text stored</span>
          </div>
        </div>

        <UploadZone onUploaded={handleUploaded} />

        <section className="rail-section index-section" aria-labelledby="indexed-documents-heading">
          <div className="rail-heading-row">
            <h2 id="indexed-documents-heading" className="rail-title">
              Indexed documents
            </h2>
            <span className="rail-kicker rail-kicker-count" aria-hidden="true">
              {padCount(docsCount)}
            </span>
          </div>
          <p className="index-note">
            Agent is read-only — it searches and cites, never edits. You choose what enters the
            lens.
          </p>

          {fileList.length === 0 ? (
            <div className="index-empty">
              <span className="index-empty-mark" aria-hidden="true">
                <LensMark size={30} />
              </span>
              <p className="index-empty-title">The lens is empty.</p>
              <p className="index-empty-text">
                Add a .txt file above and it will appear here, ready to search.
              </p>
            </div>
          ) : (
            <ul className="doc-list">
              <AnimatePresence initial={false}>
                {fileList.map((file, index) => (
                  <motion.li
                    key={file.id}
                    className="doc-item"
                    layout={reduce ? false : "position"}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduce ? 0.01 : 0.26, ease: EASE_OUT }}
                  >
                    <button
                      type="button"
                      className={`doc-button${preview?.id === file.id ? " is-active" : ""}`}
                      onClick={() =>
                        openPreview({
                          id: file.id,
                          filename: file.filename,
                          bytes: file.bytes,
                        })
                      }
                      aria-haspopup="dialog"
                    >
                      <span className="doc-num" aria-hidden="true">
                        {padCount(index + 1)}
                      </span>
                      <span className="doc-main">
                        <span className="doc-row">
                          <span className="doc-name">{file.filename}</span>
                          <span className="doc-size">{formatBytes(file.bytes)}</span>
                        </span>
                        <span className="doc-preview">{file.preview || "No preview text"}</span>
                      </span>
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>

        <p className="rail-foot">
          <span>Local index</span>
          <span aria-hidden="true">·</span>
          <span>content/ folder</span>
          <span aria-hidden="true">·</span>
          <span>Read-only agent</span>
        </p>
        <p className="rail-legal">
          Grounded in your files, never invented. Local &amp; private — documents stay on this
          machine.
        </p>
      </motion.aside>

      <AnimatePresence>
        {preview ? (
          <DocumentPreview key="document-preview" target={preview} onClose={closePreview} />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
