import { Suspense } from "react";
import { getIndex } from "@/lib/agent";
import FileFinderClient from "@/components/FileFinderClient";
import { LensMark } from "@/components/lens/icons";

async function FileLensApp() {
  const index = await getIndex();
  const stats = index.stats();
  const files = index.all().map((file) => ({
    id: file.id,
    filename: file.filename,
    bytes: file.bytes,
    preview: file.lines.find((line) => line.trim().length > 0) ?? "",
  }));

  return (
    <FileFinderClient
      files={files}
      indexedFileCount={stats.fileCount}
      totalBytes={stats.totalBytes}
    />
  );
}

function ArchiveLoading() {
  return (
    <div className="app-shell" aria-busy="true">
      <main className="canvas">
        <div className="canvas-top">
          <p className="top-meta">Personal file-finder · Opening the reading room</p>
        </div>
        <div className="archive-loading" role="status" aria-live="polite">
          <span className="archive-loading-mark" aria-hidden="true">
            <LensMark size={72} />
          </span>
          <p className="archive-loading-title">Pulling the index from the archive…</p>
          <p className="archive-loading-sub">Reading local .txt documents</p>
        </div>
      </main>
      <aside className="rail rail-loading" aria-hidden="true" />
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<ArchiveLoading />}>
      <FileLensApp />
    </Suspense>
  );
}
