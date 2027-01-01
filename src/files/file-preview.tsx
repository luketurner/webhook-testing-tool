import { useEffect, useState } from "react";
import {
  Button,
  CodeEditor,
  EmptyState,
  ImagePreview,
  Inline,
  Notice,
  Skeleton,
  Stack,
  toast,
} from "@/design-system";
import { getErrorMessage } from "@/util/error-message";
import { useFileContent, useFileMutations } from "./api";
import { editorLanguage } from "./editor-language";
import {
  editorSaveContentType,
  isTextContentType,
  type FileInfo,
} from "./schema";

const decodeUtf8 = (buffer: ArrayBuffer): string | null => {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return null;
  }
};

const mimeType = (file: FileInfo) =>
  (file.content_type ?? "").split(";")[0].trim().toLowerCase();

/**
 * Shows a file's content: text in the code editor (HTML and SVG as source,
 * never rendered), other images inline, anything else as a note.
 */
export function FilePreview({ file }: { file: FileInfo }) {
  const { data: content, isLoading, error } = useFileContent(file);

  if (isLoading) return <Skeleton height={320} />;
  // A failed refetch keeps the content already shown, and any unsaved edits.
  if (!content) {
    return (
      <Notice tone="danger">
        Couldn't load the file: {getErrorMessage(error)}
      </Notice>
    );
  }

  const type = mimeType(file);
  if (type.startsWith("image/") && type !== "image/svg+xml") {
    return <ImageFile file={file} content={content} />;
  }
  const text =
    isTextContentType(file.content_type) || file.size === 0
      ? decodeUtf8(content)
      : null;
  if (text !== null) {
    return <TextFileEditor key={file.path} file={file} text={text} />;
  }
  return (
    <EmptyState
      title={`There's no preview for ${type || "this type of"} files. Download the file to open it.`}
    />
  );
}

function ImageFile({
  file,
  content,
}: {
  file: FileInfo;
  content: ArrayBuffer;
}) {
  const [url, setUrl] = useState<string | null>(null);
  // Created in the effect, so StrictMode's extra cleanup can't revoke the URL
  // that is rendered.
  useEffect(() => {
    const created = URL.createObjectURL(
      new Blob([content], { type: mimeType(file) }),
    );
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [content, file]);
  if (!url) return null;
  return <ImagePreview src={url} alt={file.name} />;
}

function TextFileEditor({ file, text }: { file: FileInfo; text: string }) {
  const { write } = useFileMutations();
  const [draft, setDraft] = useState(text);
  const [saved, setSaved] = useState(text);

  // A newer version from the server replaces the draft only if it's unedited.
  useEffect(() => {
    setDraft((current) => (current === saved ? text : current));
    setSaved(text);
  }, [text]);

  const dirty = draft !== saved;
  const save = async () => {
    try {
      await write.mutateAsync({
        path: file.path,
        content: new Blob([draft]),
        contentType: editorSaveContentType(file.content_type),
      });
      setSaved(draft);
      toast.success(`Saved ${file.path}`);
    } catch (e) {
      toast.error(`Couldn't save ${file.path}`, {
        description: getErrorMessage(e),
      });
    }
  };

  return (
    <Stack gap="sm">
      <CodeEditor
        aria-label={`Content of ${file.name}`}
        language={editorLanguage(file.name)}
        height={480}
        value={draft}
        onChange={setDraft}
      />
      <Inline justify="end">
        {dirty && (
          <Button onClick={() => setDraft(saved)} disabled={write.isPending}>
            Discard changes
          </Button>
        )}
        <Button
          variant="primary"
          disabled={!dirty}
          loading={write.isPending}
          onClick={save}
          data-testid="save-file"
        >
          Save
        </Button>
      </Inline>
    </Stack>
  );
}
