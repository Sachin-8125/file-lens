"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { FileMeta } from "./types";
import { AlertIcon, CheckIcon, CloseIcon, LensMark, UploadIcon } from "./icons";
import { formatBytes } from "./format";

const MAX_UPLOAD_BYTES = 1024 * 1024;
const MIN_UPLOAD_VISIBLE_MS = 260;
const DONE_VISIBLE_MS = 4200;

type QueueStatus = "queued" | "uploading" | "done" | "error";

interface QueueItem {
  key: string;
  name: string;
  size: number;
  status: QueueStatus;
  progress: number;
  storedName?: string;
  message?: string;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function validateFile(file: File): string | null {
  if (!/\.txt$/i.test(file.name)) return "Only .txt files can be added.";
  if (file.size === 0) return "This file is empty. Add some text and try again.";
  if (file.size > MAX_UPLOAD_BYTES) return "Too large — files must be 1 MB or smaller.";
  return null;
}

function uploadWithProgress(file: File, onProgress: (percent: number) => void): Promise<FileMeta> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/files/upload");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      let payload: unknown = null;
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        payload = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && payload && typeof payload === "object") {
        const record = payload as Record<string, unknown>;
        const candidate =
          record.file && typeof record.file === "object"
            ? (record.file as Record<string, unknown>)
            : record;
        if (
          typeof candidate.id === "string" &&
          typeof candidate.filename === "string" &&
          typeof candidate.bytes === "number"
        ) {
          onProgress(100);
          resolve({
            id: candidate.id,
            filename: candidate.filename,
            bytes: candidate.bytes,
            preview: typeof candidate.preview === "string" ? candidate.preview : "",
          });
          return;
        }
      }

      const message =
        payload &&
        typeof payload === "object" &&
        "error" in payload &&
        typeof (payload as { error: unknown }).error === "string"
          ? (payload as { error: string }).error
          : "Upload failed. Please try again.";
      reject(new Error(message));
    };

    xhr.onerror = () => reject(new Error("Could not reach the upload endpoint."));
    xhr.ontimeout = () => reject(new Error("The upload timed out. Please try again."));
    xhr.onabort = () => reject(new Error("The upload was cancelled."));

    const form = new FormData();
    form.append("file", file, file.name);
    xhr.send(form);
  });
}

function QueueStatusIcon({ status, reduce }: { status: QueueStatus; reduce: boolean | null }) {
  if (status === "done") {
    return (
      <motion.span
        className="queue-icon is-done"
        aria-hidden="true"
        initial={reduce ? false : { scale: 0.4, rotate: -25, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 520, damping: 18, mass: 0.6 }}
      >
        <CheckIcon size={14} />
      </motion.span>
    );
  }
  if (status === "error") {
    return (
      <span className="queue-icon is-error" aria-hidden="true">
        <AlertIcon size={14} />
      </span>
    );
  }
  if (status === "uploading") {
    return <span className="queue-spinner" aria-hidden="true" />;
  }
  return <span className="queue-ring" aria-hidden="true" />;
}

function queueMessage(item: QueueItem): string {
  switch (item.status) {
    case "queued":
      return "Waiting its turn";
    case "uploading":
      return item.progress > 0 && item.progress < 100
        ? `Uploading · ${item.progress}%`
        : "Uploading…";
    case "done":
      return item.storedName && item.storedName !== item.name
        ? `Saved as ${item.storedName}`
        : `Added as ${item.storedName ?? item.name}`;
    case "error":
      return item.message ?? "Upload failed. Please try again.";
  }
}

export default function UploadZone({
  onUploaded,
}: {
  onUploaded: (meta: FileMeta) => void;
}) {
  const reduce = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<QueueItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const dismissTimerRef = useRef<number | null>(null);
  const onUploadedRef = useRef(onUploaded);

  useEffect(() => {
    onUploadedRef.current = onUploaded;
  });

  const updateItem = useCallback((key: string, patch: Partial<QueueItem>) => {
    setItems((previous) =>
      previous.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }, []);

  const handleFiles = useCallback(
    (fileList: FileList | File[]) => {
      if (busyRef.current) return;
      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;

      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }

      let index = 0;
      const nextItems: QueueItem[] = [];
      const valid: { key: string; file: File }[] = [];

      for (const file of incoming) {
        const key = `upload-${Date.now()}-${index++}-${Math.random().toString(36).slice(2, 7)}`;
        const problem = validateFile(file);
        if (problem) {
          nextItems.push({
            key,
            name: file.name || "Untitled file",
            size: file.size,
            status: "error",
            progress: 0,
            message: problem,
          });
        } else {
          nextItems.push({
            key,
            name: file.name,
            size: file.size,
            status: "queued",
            progress: 0,
          });
          valid.push({ key, file });
        }
      }

      setItems(nextItems);

      if (valid.length === 0) {
        setAnnouncement(
          `No files were added. ${nextItems.length} ${
            nextItems.length === 1 ? "file was" : "files were"
          } rejected.`,
        );
        return;
      }

      busyRef.current = true;
      setBusy(true);
      setAnnouncement(
        `Adding ${valid.length} ${valid.length === 1 ? "file" : "files"} to the index…`,
      );

      void (async () => {
        let added = 0;
        let failed = nextItems.length - valid.length;

        for (const { key, file } of valid) {
          if (!mountedRef.current) break;
          updateItem(key, { status: "uploading", progress: 0 });
          try {
            let latest = 0;
            const [meta] = await Promise.all([
              uploadWithProgress(file, (percent) => {
                latest = Math.max(latest, percent);
                updateItem(key, { progress: latest });
              }),
              wait(MIN_UPLOAD_VISIBLE_MS),
            ]);
            if (!mountedRef.current) break;
            updateItem(key, { status: "done", progress: 100, storedName: meta.filename });
            added += 1;
            onUploadedRef.current(meta);
          } catch (error) {
            if (!mountedRef.current) break;
            failed += 1;
            updateItem(key, {
              status: "error",
              progress: 0,
              message:
                error instanceof Error && error.message
                  ? error.message
                  : "Upload failed. Please try again.",
            });
          }
        }

        busyRef.current = false;
        if (mountedRef.current) {
          setBusy(false);
          const summary =
            added > 0
              ? `Added ${added} ${added === 1 ? "file" : "files"} to the index${
                  failed > 0 ? `; ${failed} failed.` : "."
                }`
              : "No files were added. Check the messages in the upload queue.";
          setAnnouncement(summary);
          dismissTimerRef.current = window.setTimeout(() => {
            dismissTimerRef.current = null;
            if (mountedRef.current) {
              setItems((previous) => previous.filter((item) => item.status !== "done"));
            }
          }, DONE_VISIBLE_MS);
        }
      })();
    },
    [updateItem],
  );

  useEffect(() => {
    mountedRef.current = true;
    let depth = 0;

    const isFileDrag = (event: DragEvent) =>
      Array.from(event.dataTransfer?.types ?? []).includes("Files");

    const reset = () => {
      depth = 0;
      setDragging(false);
    };

    const onDragEnter = (event: DragEvent) => {
      if (!isFileDrag(event)) return;
      event.preventDefault();
      if (busyRef.current) return;
      depth += 1;
      setDragging(true);
    };

    const onDragOver = (event: DragEvent) => {
      if (!isFileDrag(event)) return;
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = busyRef.current ? "none" : "copy";
      }
    };

    const onDragLeave = (event: DragEvent) => {
      if (event.relatedTarget === null) {
        reset();
        return;
      }
      if (!isFileDrag(event) && depth === 0) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };

    const onDrop = (event: DragEvent) => {
      if (!isFileDrag(event)) return;
      event.preventDefault();
      reset();
      const files = event.dataTransfer?.files;
      if (files && files.length > 0) handleFiles(files);
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    window.addEventListener("dragend", reset);
    window.addEventListener("blur", reset);

    return () => {
      mountedRef.current = false;
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("dragend", reset);
      window.removeEventListener("blur", reset);
      if (dismissTimerRef.current !== null) {
        window.clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
    };
  }, [handleFiles]);

  function openPicker() {
    if (busyRef.current) return;
    inputRef.current?.click();
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files;
    if (selected && selected.length > 0) handleFiles(selected);
    event.currentTarget.value = "";
  }

  function dismissItem(key: string) {
    setItems((previous) => previous.filter((item) => item.key !== key));
  }

  return (
    <section className="rail-section upload-section" aria-labelledby="upload-heading">
      <div className="rail-heading-row">
        <h2 id="upload-heading" className="rail-title">
          Add to the lens
        </h2>
        <span className="rail-kicker">Intake</span>
      </div>

      <input
        ref={inputRef}
        className="file-input"
        type="file"
        accept=".txt,text/plain"
        multiple
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleInputChange}
      />

      <motion.button
        type="button"
        className={`dropzone${dragging ? " is-dragging" : ""}${busy ? " is-busy" : ""}`}
        onClick={openPicker}
        disabled={busy}
        aria-label={busy ? "Adding files to the index" : "Add .txt files"}
        aria-describedby="upload-hint"
        aria-busy={busy}
        whileHover={busy ? undefined : { y: -1 }}
        whileTap={busy ? undefined : { scale: 0.99 }}
        transition={{ type: "spring", stiffness: 460, damping: 30 }}
      >
        <span className="dropzone-mark" aria-hidden="true">
          <LensMark size={36} />
        </span>
        <span className="dropzone-copy">
          <span className="dropzone-title">{busy ? "Adding to the lens…" : "Add .txt files"}</span>
          <span className="dropzone-sub" id="upload-hint">
            Click to browse, or drop files here · 1 MB max each
          </span>
        </span>
        <span className="dropzone-icon" aria-hidden="true">
          <UploadIcon size={18} />
        </span>
      </motion.button>

      <p className="upload-fineprint">
        Plain text only · saved to this machine · never overwritten
      </p>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <AnimatePresence initial={false}>
        {items.length > 0 ? (
          <motion.ul
            className="upload-queue"
            aria-label="Upload queue"
            initial={false}
            layout
          >
            <AnimatePresence initial={false}>
              {items.map((item) => (
                <motion.li
                  key={item.key}
                  className={`queue-item is-${item.status}`}
                  layout={reduce ? false : "position"}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0 }}
                  transition={{ duration: reduce ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <QueueStatusIcon status={item.status} reduce={reduce} />
                  <div className="queue-main">
                    <p className="queue-name" title={item.name}>
                      {item.name}
                    </p>
                    <p className="queue-status">
                      <span>{queueMessage(item)}</span>
                      {item.status !== "error" ? (
                        <span className="queue-size">{formatBytes(item.size)}</span>
                      ) : null}
                    </p>
                    {item.status === "uploading" ? (
                      <div
                        className="queue-track"
                        role="progressbar"
                        aria-label={`Uploading ${item.name}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={item.progress}
                      >
                        <motion.span
                          className="queue-bar"
                          initial={false}
                          animate={{ scaleX: Math.max(item.progress, 4) / 100 }}
                          transition={{ duration: reduce ? 0.01 : 0.18, ease: "easeOut" }}
                        />
                      </div>
                    ) : null}
                  </div>
                  {item.status === "error" || item.status === "done" ? (
                    <button
                      type="button"
                      className="queue-dismiss"
                      aria-label={`Dismiss ${item.name}`}
                      onClick={() => dismissItem(item.key)}
                    >
                      <CloseIcon size={14} />
                    </button>
                  ) : null}
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {dragging ? (
          <motion.div
            className="drop-overlay"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0.01 : 0.16, ease: "easeOut" }}
          >
            <div className="drop-overlay-inner">
              <motion.div
                className="drop-overlay-lens"
                animate={reduce ? undefined : { rotate: 360 }}
                transition={{ repeat: Infinity, duration: 7, ease: "linear" }}
              >
                <LensMark size={118} />
              </motion.div>
              <p className="drop-overlay-title">Release to add to the lens</p>
              <p className="drop-overlay-sub">.txt files only · up to 1 MB each</p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
