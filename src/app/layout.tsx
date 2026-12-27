import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Personal File-Finder",
  description:
    "A read-only file-finder: ask a question, and the agent searches indexed sample documents and cites matching filenames with quoted evidence.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr)",
            justifyItems: "stretch",
          }}
        >
          {children}
        </div>
      </body>
    </html>
  );
}
