import { getIndex } from "@/lib/agent";
import FileFinderClient from "@/components/FileFinderClient";

export default async function Home() {
  const index = await getIndex();
  const stats = index.stats();
  const files = index.all().map((file) => ({
    id: file.id,
    filename: file.filename,
    bytes: file.bytes,
    preview: file.lines.find((line) => line.trim().length > 0) ?? "",
  }));

  return (
    <FileFinderClient files={files} indexedFileCount={stats.fileCount} />
  );
}