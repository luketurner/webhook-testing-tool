/** A file to upload and its path relative to the target folder. */
export interface UploadItem {
  file: File;
  path: string;
}

function readEntries(reader: FileSystemDirectoryReader) {
  return new Promise<FileSystemEntry[]>((resolve, reject) =>
    reader.readEntries(resolve, reject),
  );
}

function entryFile(entry: FileSystemFileEntry) {
  return new Promise<File>((resolve, reject) => entry.file(resolve, reject));
}

async function collectEntry(
  entry: FileSystemEntry,
  prefix: string,
  items: UploadItem[],
): Promise<void> {
  const path = prefix ? `${prefix}/${entry.name}` : entry.name;
  if (entry.isFile) {
    items.push({ file: await entryFile(entry as FileSystemFileEntry), path });
    return;
  }
  if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    // readEntries returns at most ~100 entries per call.
    for (
      let batch = await readEntries(reader);
      batch.length > 0;
      batch = await readEntries(reader)
    ) {
      for (const child of batch) await collectEntry(child, path, items);
    }
  }
}

/**
 * The files in a drop, including everything inside dropped folders, with
 * their paths relative to the drop. Must be called during the drop event:
 * the browser empties the DataTransfer once the event handler returns.
 */
export function collectDroppedFiles(data: DataTransfer): Promise<UploadItem[]> {
  const entries = Array.from(data.items)
    .filter((item) => item.kind === "file")
    .map((item) => item.webkitGetAsEntry());
  const fallback = Array.from(data.files);
  return (async () => {
    if (entries.some((entry) => entry === null)) {
      return fallback.map((file) => ({ file, path: file.name }));
    }
    const items: UploadItem[] = [];
    for (const entry of entries) await collectEntry(entry!, "", items);
    return items;
  })();
}

/** Upload items for files chosen in a file or folder picker. */
export function pickedFiles(files: File[]): UploadItem[] {
  return files.map((file) => ({
    file,
    path: file.webkitRelativePath || file.name,
  }));
}
