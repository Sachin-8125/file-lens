export interface FileMeta {
  id: string;
  filename: string;
  bytes: number;
  preview: string;
}

export interface SearchMatch {
  filename: string;
  id: string;
  lineNumber: number;
  quote: string;
  score: number;
}

export interface AgentResponse {
  toolUsed: string | null;
  result: {
    query: string;
    indexedFileCount: number;
    matches: SearchMatch[];
  };
}

export interface PreviewData {
  id: string;
  filename: string;
  bytes: number;
  text: string;
}

export interface PreviewTarget {
  id: string;
  filename: string;
  bytes: number;
  lineNumber?: number;
}

export type SearchStatus = "idle" | "searching" | "done" | "error";

export const SAMPLE_QUESTIONS = [
  "What is the security deposit for the apartment?",
  "Is flood damage covered by my home insurance?",
  "How long does pesto keep in the fridge?",
  "What was the churn rate in Q3?",
  "How many miles is the longest training run?",
] as const;
