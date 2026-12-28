"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { AgentResponse, PreviewTarget, SearchMatch, SearchStatus } from "./types";
import { formatScore, highlightQuote, pluralize } from "./format";
import {
  AlertIcon,
  ArrowUpRightIcon,
  FileIcon,
  LensMark,
  RetryIcon,
} from "./icons";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

interface EvidencePanelProps {
  status: SearchStatus;
  result: AgentResponse | null;
  error: string | null;
  token: number;
  indexedCount: number;
  onRetry: () => void;
  onOpen: (target: PreviewTarget) => void;
}

export default function EvidencePanel({
  status,
  result,
  error,
  token,
  indexedCount,
  onRetry,
  onOpen,
}: EvidencePanelProps) {
  const reduce = useReducedMotion();
  const matches = result?.result.matches ?? [];
  const searchedCount = result?.result.indexedFileCount ?? indexedCount;

  const listVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: reduce ? 0 : 0.075,
        delayChildren: reduce ? 0 : 0.04,
      },
    },
    exit: {
      opacity: 0,
      y: reduce ? 0 : -6,
      transition: { duration: reduce ? 0.01 : 0.15, ease: "easeIn" as const },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: reduce ? 0 : 18 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: reduce ? 0.01 : 0.42, ease: EASE_OUT },
    },
  };

  function openMatch(match: SearchMatch) {
    onOpen({ id: match.id, filename: match.filename, bytes: 0, lineNumber: match.lineNumber });
  }

  return (
    <section className="evidence" aria-labelledby="evidence-heading" aria-busy={status === "searching"}>
      <div className="evidence-head">
        <div className="evidence-title-wrap">
          <p className="section-kicker">Receipts</p>
          <h2 id="evidence-heading" className="section-title">
            Evidence
          </h2>
        </div>
        {status === "done" && result ? (
          <p className="evidence-meta">
            <span className="evidence-meta-tool">
              agent called <strong>{result.toolUsed ?? "search_files"}</strong>
            </span>
            <span className="meta-sep" aria-hidden="true">
              ·
            </span>
            <span>
              searched {result.result.indexedFileCount}{" "}
              {pluralize(result.result.indexedFileCount, "file")}
            </span>
            {matches.length > 0 ? (
              <>
                <span className="meta-sep" aria-hidden="true">
                  ·
                </span>
                <span>
                  {matches.length} {pluralize(matches.length, "receipt")}
                </span>
              </>
            ) : null}
          </p>
        ) : null}
      </div>

      <div className="evidence-stage">
        <AnimatePresence mode="wait" initial={false}>
          {status === "idle" ? (
            <motion.div
              key="idle"
              className="idle-guide"
              initial={{ opacity: 0, y: reduce ? 0 : 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : -8, transition: { duration: reduce ? 0.01 : 0.16 } }}
              transition={{ duration: reduce ? 0.01 : 0.34, ease: EASE_OUT }}
            >
              <p className="idle-lead">
                Every answer comes back as a receipt you can check yourself.
              </p>
              <ol className="idle-steps">
                <li className="idle-step">
                  <span className="idle-num">01</span>
                  <h3 className="idle-title">You ask</h3>
                  <p className="idle-text">
                    Type a question the way you&apos;d ask a person. There is no query syntax to
                    learn.
                  </p>
                </li>
                <li className="idle-step">
                  <span className="idle-num">02</span>
                  <h3 className="idle-title">The agent searches</h3>
                  <p className="idle-text">
                    It calls its one read-only tool, search_files, across all {indexedCount}{" "}
                    {pluralize(indexedCount, "document")} in your index.
                  </p>
                </li>
                <li className="idle-step">
                  <span className="idle-num">03</span>
                  <h3 className="idle-title">You get receipts</h3>
                  <p className="idle-text">
                    A verbatim line, its filename, and the line number. If the files don&apos;t
                    answer, it says so.
                  </p>
                </li>
              </ol>
            </motion.div>
          ) : null}

          {status === "searching" ? (
            <motion.div
              key="scanning"
              className="scan-panel"
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: reduce ? 0 : 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : -8 }}
              transition={{ duration: reduce ? 0.01 : 0.28, ease: EASE_OUT }}
            >
              <div className="scan-reticle" aria-hidden="true">
                <span className="scan-ring" />
                <motion.span
                  className="scan-sweep"
                  animate={reduce ? undefined : { rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 1.15, ease: "linear" }}
                />
                <span className="scan-dot" />
              </div>
              <div className="scan-copy">
                <p className="scan-tool">
                  agent <span aria-hidden="true">→</span> <strong>search_files</strong>
                </p>
                <p className="scan-text">
                  Sweeping {searchedCount > 0 ? searchedCount : "the"} indexed{" "}
                  {pluralize(Math.max(searchedCount, 1), "document")} for evidence…
                </p>
              </div>
              <div className="scan-lines" aria-hidden="true">
                <motion.span
                  className="scan-line"
                  style={{ width: "100%" }}
                  animate={reduce ? undefined : { opacity: [0.35, 0.9, 0.35] }}
                  transition={{ repeat: Infinity, duration: 1.3, ease: "easeInOut" }}
                />
                <motion.span
                  className="scan-line"
                  style={{ width: "82%" }}
                  animate={reduce ? undefined : { opacity: [0.2, 0.7, 0.2] }}
                  transition={{ repeat: Infinity, duration: 1.3, ease: "easeInOut", delay: 0.16 }}
                />
                <motion.span
                  className="scan-line"
                  style={{ width: "56%" }}
                  animate={reduce ? undefined : { opacity: [0.14, 0.5, 0.14] }}
                  transition={{ repeat: Infinity, duration: 1.3, ease: "easeInOut", delay: 0.32 }}
                />
              </div>
            </motion.div>
          ) : null}

          {status === "error" ? (
            <motion.div
              key="error"
              className="error-panel"
              role="alert"
              initial={{ opacity: 0, y: reduce ? 0 : 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : -8 }}
              transition={{ duration: reduce ? 0.01 : 0.28, ease: EASE_OUT }}
            >
              <span className="error-icon" aria-hidden="true">
                <AlertIcon size={20} />
              </span>
              <div className="error-copy">
                <h3 className="error-title">The search didn&apos;t go through.</h3>
                <p className="error-text">{error ?? "Something went wrong while searching."}</p>
              </div>
              <button type="button" className="retry-button" onClick={onRetry}>
                <RetryIcon size={16} />
                <span>Try again</span>
              </button>
            </motion.div>
          ) : null}

          {status === "done" && result && matches.length === 0 ? (
            <motion.div
              key={`empty-${token}`}
              className="empty-panel"
              initial={{ opacity: 0, y: reduce ? 0 : 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : -8 }}
              transition={{ duration: reduce ? 0.01 : 0.36, ease: EASE_OUT }}
            >
              <div className="empty-mark" aria-hidden="true">
                <LensMark size={72} sweep={false} />
                <span className="empty-slash" />
              </div>
              <div className="empty-copy">
                <p className="empty-kicker">No receipt found</p>
                <h3 className="empty-title">
                  No indexed document appears to answer{" "}
                  <em>&ldquo;{result.result.query}&rdquo;</em>
                </h3>
                <p className="empty-text">
                  The agent won&apos;t guess. It only reports what your files actually contain —
                  and nothing in the {result.result.indexedFileCount}{" "}
                  {pluralize(result.result.indexedFileCount, "document")} matched this question.
                </p>
                <p className="empty-hint">
                  Try fewer words, a figure you remember, or the kind of document it might live in.
                </p>
              </div>
            </motion.div>
          ) : null}

          {status === "done" && result && matches.length > 0 ? (
            <motion.ol
              key={`results-${token}`}
              className="slips"
              aria-label={`Evidence for: ${result.result.query}`}
              variants={listVariants}
              initial="hidden"
              animate="show"
              exit="exit"
            >
              {matches.map((match, index) => (
                <motion.li key={match.id} className="slip" variants={itemVariants} layout="position">
                  <div className="slip-index" aria-hidden="true">
                    <span className="slip-num">{String(index + 1).padStart(2, "0")}</span>
                    <span className="slip-rule" />
                  </div>
                  <div className="slip-body">
                    <div className="slip-top">
                      <button
                        type="button"
                        className="slip-file"
                        onClick={() => openMatch(match)}
                        title={`Open ${match.filename}`}
                      >
                        <FileIcon size={16} />
                        <span>{match.filename}</span>
                      </button>
                      <span className="slip-line">line {match.lineNumber}</span>
                      <span
                        className="slip-score"
                        title={`Keyword match score: ${formatScore(match.score)}`}
                      >
                        score {formatScore(match.score)}
                      </span>
                    </div>

                    <blockquote className="slip-quote">
                      <span className="slip-quote-mark" aria-hidden="true">
                        &ldquo;
                      </span>
                      <p className="slip-quote-text">
                        &ldquo;{highlightQuote(match.quote, result.result.query)}&rdquo;
                      </p>
                    </blockquote>

                    <div className="slip-foot">
                      <button
                        type="button"
                        className="slip-open"
                        onClick={() => openMatch(match)}
                      >
                        <span>Read in context</span>
                        <ArrowUpRightIcon size={16} />
                      </button>
                      <span className="slip-verbatim">
                        <span className="slip-verbatim-dot" aria-hidden="true" />
                        Verbatim from {match.filename}, line {match.lineNumber}
                      </span>
                    </div>
                  </div>
                </motion.li>
              ))}
            </motion.ol>
          ) : null}
        </AnimatePresence>
      </div>
    </section>
  );
}
