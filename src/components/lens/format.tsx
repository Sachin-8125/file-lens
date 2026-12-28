import type { ReactNode } from "react";
import { tokenize } from "@/lib/search";

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function padCount(value: number): string {
  return String(Math.max(0, value)).padStart(2, "0");
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return count === 1 ? singular : plural;
}

export function formatScore(score: number): string {
  return score.toFixed(1);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function highlightQuote(quote: string, query: string): ReactNode {
  const terms = Array.from(new Set(tokenize(query))).sort((a, b) => b.length - a.length);
  if (terms.length === 0) return quote;

  const pattern = new RegExp(`(${terms.map(escapeRegExp).join("|")})`, "gi");
  const parts = quote.split(pattern);

  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <mark key={`${index}-${part}`} className="hl">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}
