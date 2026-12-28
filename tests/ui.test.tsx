import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import FileFinderClient from "@/components/FileFinderClient";

const files = [
  {
    id: "lease-apartment",
    filename: "lease-apartment.txt",
    bytes: 460,
    preview: "Apartment Lease — Unit 4B, 118 Maple Street",
  },
  {
    id: "pesto-recipe",
    filename: "pesto-recipe.txt",
    bytes: 427,
    preview: "Basil Pesto Recipe",
  },
];

afterEach(() => {
  cleanup();
});

describe("FileFinderClient", () => {
  it("renders the indexed document list and search form", () => {
    render(<FileFinderClient files={files} indexedFileCount={2} />);

    expect(
      screen.getByRole("heading", { level: 1, name: /Ask your files anything/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "Ask a question about your documents" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ask" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add .txt files" })).toBeInTheDocument();

    const section = screen
      .getByRole("heading", { name: "Indexed documents" })
      .closest("section")!;
    expect(within(section).getByText("lease-apartment.txt")).toBeInTheDocument();
    expect(within(section).getByText("pesto-recipe.txt")).toBeInTheDocument();
  });

  it("offers sample questions as quick-ask chips", () => {
    render(<FileFinderClient files={files} indexedFileCount={2} />);

    expect(
      screen.getByRole("button", { name: "Is flood damage covered by my home insurance?" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "What is the security deposit for the apartment?" }),
    ).toBeInTheDocument();
  });
});
