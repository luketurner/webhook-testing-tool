import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "@/design-system";
import { useServerConfig } from "@/dashboard/hooks";
import { formatByteSize } from "@/util/byte-size";
import { putFile } from "./api";
import type { UploadItem } from "./collect-dropped-files";
import { joinPath } from "./path";

/** Uploads files into a folder one at a time, then reports the outcome. */
export function useUpload() {
  const queryClient = useQueryClient();
  const { data: config } = useServerConfig();
  const [uploading, setUploading] = useState(false);

  const upload = async (folder: string, items: UploadItem[]) => {
    if (items.length === 0) return;
    setUploading(true);
    const failures: string[] = [];
    let uploaded = 0;
    try {
      for (const { file, path } of items) {
        let target = path;
        try {
          target = joinPath(folder, path);
          if (config && file.size > config.maxFileSize) {
            throw new Error(
              `${formatByteSize(file.size)} is over the ${formatByteSize(config.maxFileSize)} limit`,
            );
          }
          await putFile(target, file, file.type || null);
          uploaded++;
        } catch (error) {
          failures.push(
            `${target}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }
    } finally {
      setUploading(false);
      queryClient.invalidateQueries({ queryKey: ["files"] });
    }
    if (uploaded > 0) {
      toast.success(`Uploaded ${uploaded} file${uploaded === 1 ? "" : "s"}`);
    }
    if (failures.length > 0) {
      toast.error(
        `Couldn't upload ${failures.length} file${failures.length === 1 ? "" : "s"}`,
        { description: failures.slice(0, 5).join("\n") },
      );
    }
  };

  return { upload, uploading };
}
