"use client";

import { useEffect, useId, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { PreviewData, PreviewTarget } from "./types";
import { AlertIcon, CloseIcon, FileIcon, LensMark, RetryIcon } from "./icons";
import { formatBytes, pluralize } from "./format";

type LoadState =
  | { status: "loading" }
  | { status: "done"; data: PreviewData }
  | { status: "error"; message: string };

const FOCUSABLE_SELECTOR = [
  "button:not([disabled])",
  "[href]",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

function splitLines(text: string): string[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

export default function DocumentPreview({
  target,
  onClose,
}: {
  target: PreviewTarget;
  onClose: () => void;
}) {
  const reduce = useReducedMotion();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [entryAxis] = useState<"x" | "y">(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 720px)").matches
      ? "y"
      : "x",
  );

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    fetch(`/api/files/${encodeURIComponent(target.id)}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const message =
            payload &&
            typeof payload === "object" &&
            "error" in payload &&
            typeof (payload as { error: unknown }).error === "string"
              ? (payload as { error: string }).error
              : "This document could not be opened.";
          throw new Error(message);
        }
        if (
          !payload ||
          typeof payload !== "object" ||
          typeof (payload as PreviewData).text !== "string"
        ) {
          throw new Error("The preview response was unreadable.");
        }
        return payload as PreviewData;
      })
      .then((data) => {
        if (!controller.signal.aborted) setState({ status: "done", data });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: "error",
          message:
            error instanceof Error && error.message
              ? error.message
              : "This document could not be opened.",
        });
      });

    return () => controller.abort();
  }, [target.id, attempt]);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    const previousPadding = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`;
    closeRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPadding;
      if (previousFocus && document.contains(previousFocus)) previousFocus.focus();
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const panel = panelRef.current;
      if (!panel) return;
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !panel.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const lines = state.status === "done" ? splitLines(state.data.text) : [];
  const displayName = state.status === "done" ? state.data.filename : target.filename;
  const displayBytes = state.status === "done" ? state.data.bytes : target.bytes;

  const panelMotion = reduce
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.01 },
      }
    : {
        initial: entryAxis === "x" ? { x: "102%" } : { y: "102%" },
        animate: { x: 0, y: 0 },
        exit: entryAxis === "x" ? { x: "102%" } : { y: "102%" },
        transition: { type: "spring" as const, stiffness: 340, damping: 36, mass: 0.9 },
      };

  return (
    <>
      <motion.div
        className="sheet-backdrop"
        aria-hidden="true"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduce ? 0.01 : 0.22, ease: "easeOut" }}
      />
      <motion.div
        ref={panelRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        {...panelMotion}
      >
        <header className="sheet-head">
          <div className="sheet-toprow">
            <p className="sheet-kicker">
              <LensMark size={16} />
              <span>Document preview</span>
            </p>
            <button
              ref={closeRef}
              type="button"
              className="sheet-close"
              onClick={onClose}
              aria-label="Close document preview"
            >
              <CloseIcon size={20} />
            </button>
          </div>
          <h2 id={titleId} className="sheet-title">
            <FileIcon size={22} />
            <span>{displayName}</span>
          </h2>
          <p className="sheet-meta">
            <span>{formatBytes(displayBytes)}</span>
            {state.status === "done" ? (
              <>
                <span className="meta-dot" aria-hidden="true" />
                <span>
                  {lines.length} {pluralize(lines.length, "line")}
                </span>
              </>
            ) : null}
            <span className="meta-dot" aria-hidden="true" />
            <span>Read-only copy</span>
            {target.lineNumber ? (
              <span className="sheet-cited">Cited at line {target.lineNumber}</span>
            ) : null}
          </p>
        </header>

        <div className="sheet-body">
          {state.status === "loading" ? (
            <div className="sheet-loading" role="status" aria-live="polite">
              <span className="sr-only">Opening {displayName}…</span>
              {[96, 74, 88, 58, 82, 68, 44].map((width, index) => (
                <span
                  key={index}
                  className="sheet-skeleton-line"
                  style={{ width: `${width}%` }}
                  aria-hidden="true"
                />
              ))}
            </div>
          ) : null}

          {state.status === "error" ? (
            <div className="sheet-error" role="alert">
              <AlertIcon size={22} />
              <p className="sheet-error-title">We couldn&apos;t open this document.</p>
              <p className="sheet-error-text">{state.message}</p>
              <button
                type="button"
                className="retry-button"
                onClick={() => setAttempt((value) => value + 1)}
              >
                <RetryIcon size={16} />
                <span>Try again</span>
              </button>
            </div>
          ) : null}

          {state.status === "done" ? (
            <ol className="doc-lines" aria-label={`${displayName}, full text`}>
              {lines.map((line, index) => {
                const lineNumber = index + 1;
                const cited = target.lineNumber === lineNumber;
                return (
                  <li
                    key={lineNumber}
                    className={`doc-line${cited ? " is-cited" : ""}`}
                    aria-current={cited ? "true" : undefined}
                  >
                    <span className="doc-line-num" aria-hidden="true">
                      {lineNumber}
                    </span>
                    <span className="doc-line-text">{line.length > 0 ? line : "\u00a0"}</span>
                  </li>
                );
              })}
            </ol>
          ) : null}
        </div>

        <footer className="sheet-foot">
          <span className="sheet-foot-note">
            <span className="sheet-foot-dot" aria-hidden="true" />
            Stored locally · the agent never edits or deletes
          </span>
          <span className="sheet-foot-esc" aria-hidden="true">
            Esc to close
          </span>
        </footer>
      </motion.div>
    </>
  );
}
