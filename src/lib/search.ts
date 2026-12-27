import type { IndexedFile } from "./file-index";

export interface SearchMatch {
  filename: string;
  id: string;
  lineNumber: number;
  quote: string;
  score: number;
}

export interface SearchResult {
  query: string;
  matches: SearchMatch[];
  indexedFileCount: number;
}

const STOPWORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
  "do", "does", "did", "doing", "of", "in", "on", "at", "to", "for", "from",
  "by", "with", "about", "as", "into", "and", "or", "not", "no", "nor",
  "my", "your", "his", "her", "its", "our", "their", "this", "that",
  "these", "those", "it", "he", "she", "they", "them", "we", "you", "i",
  "what", "which", "who", "whom", "when", "where", "why", "how",
  "will", "would", "shall", "should", "can", "could", "may", "might",
  "have", "has", "had", "having", "there", "here", "if", "then", "so",
  "than", "too", "very", "just", "also", "many", "much", "some", "any",
  "up", "out", "over", "under", "again", "more", "most", "such", "own",
  "me", "am", "until", "while", "because",
]);

export function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
}

function scoreDocument(file: IndexedFile, terms: string[]): number {
  const haystack = file.text.toLowerCase();
  const filename = file.filename.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (haystack.includes(term)) score += 1;
    if (filename.includes(term)) score += 0.5;
  }
  return score;
}

interface EvidenceCandidate {
  lineNumber: number;
  quote: string;
  totalMatches: number;
  filenameMatches: number;
}

function bestEvidenceLine(
  file: IndexedFile,
  terms: string[],
): { lineNumber: number; quote: string } | null {
  const filename = file.filename.toLowerCase();
  let best: EvidenceCandidate | null = null;

  for (let i = 0; i < file.lines.length; i++) {
    const line = file.lines[i].trim();
    if (line.length === 0) continue;
    const lower = line.toLowerCase();

    let totalMatches = 0;
    let filenameMatches = 0;
    for (const term of terms) {
      if (lower.includes(term)) {
        totalMatches += 1;
        if (filename.includes(term)) filenameMatches += 1;
      }
    }
    if (totalMatches === 0) continue;

    const candidate: EvidenceCandidate = {
      lineNumber: i + 1,
      quote: line,
      totalMatches,
      filenameMatches,
    };

    const better =
      best === null ||
      candidate.totalMatches > best.totalMatches ||
      (candidate.totalMatches === best.totalMatches &&
        candidate.filenameMatches < best.filenameMatches);

    if (better) best = candidate;
  }

  return best ? { lineNumber: best.lineNumber, quote: best.quote } : null;
}

export function searchFiles(files: IndexedFile[], query: string): SearchResult {
  const terms = tokenize(query);

  const matches: SearchMatch[] = [];
  for (const file of files) {
    const score = scoreDocument(file, terms);
    if (score <= 0) continue;
    const evidence = bestEvidenceLine(file, terms);
    if (!evidence) continue;
    matches.push({
      filename: file.filename,
      id: file.id,
      lineNumber: evidence.lineNumber,
      quote: evidence.quote,
      score,
    });
  }

  matches.sort((a, b) => b.score - a.score || a.filename.localeCompare(b.filename));
  return { query, matches, indexedFileCount: files.length };
}