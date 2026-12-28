"use client";

import type { FormEvent, RefObject } from "react";
import { motion } from "motion/react";
import { SAMPLE_QUESTIONS, type SearchStatus } from "./types";
import { ArrowRightIcon, SearchIcon } from "./icons";

export default function SearchComposer({
  query,
  onQueryChange,
  status,
  onSubmit,
  onSample,
  inputRef,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  status: SearchStatus;
  onSubmit: () => void;
  onSample: (question: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const searching = status === "searching";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <section className="composer-block" aria-labelledby="composer-label">
      <form className="composer" onSubmit={handleSubmit} aria-busy={searching}>
        <div className="composer-head">
          <label id="composer-label" className="composer-label" htmlFor="search-input">
            Ask a question about your documents
          </label>
          <span className="composer-hint" aria-hidden="true">
            Press Enter <span className="composer-enter">↵</span>
          </span>
        </div>
        <div className="composer-row">
          <span className="composer-icon" aria-hidden="true">
            <SearchIcon size={22} />
          </span>
          <input
            ref={inputRef}
            id="search-input"
            className="composer-input"
            type="text"
            name="query"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="e.g. What is the security deposit for the apartment?"
            autoComplete="off"
            autoCapitalize="sentences"
            spellCheck={false}
            enterKeyHint="search"
            maxLength={240}
          />
          <motion.button
            type="submit"
            className="ask-button"
            disabled={searching}
            whileHover={searching ? undefined : { y: -1 }}
            whileTap={searching ? undefined : { scale: 0.97 }}
            transition={{ type: "spring", stiffness: 520, damping: 28 }}
          >
            <span>{searching ? "Asking" : "Ask"}</span>
            {searching ? (
              <span className="ask-spinner" aria-hidden="true" />
            ) : (
              <ArrowRightIcon size={18} />
            )}
          </motion.button>
        </div>
      </form>

      <div className="chips-block">
        <p className="chips-title" id="sample-questions-title">
          Or try a question from the archive
        </p>
        <ul className="chips" aria-labelledby="sample-questions-title">
          {SAMPLE_QUESTIONS.map((question, index) => (
            <li key={question} className="chip-item">
              <motion.button
                type="button"
                className="chip"
                onClick={() => onSample(question)}
                disabled={searching}
                whileHover={searching ? undefined : { y: -2 }}
                whileTap={searching ? undefined : { scale: 0.985 }}
                transition={{ type: "spring", stiffness: 480, damping: 30 }}
              >
                <span className="chip-num" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="chip-text">{question}</span>
              </motion.button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
