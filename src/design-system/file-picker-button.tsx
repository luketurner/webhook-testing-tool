import { useRef } from "react";
import { Button, type ButtonProps } from "./button";

interface FilePickerButtonProps extends Omit<
  ButtonProps,
  "onClick" | "to" | "href" | "download" | "type"
> {
  /** Called with the chosen files. Empty choices aren't reported. */
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  /** Pick a whole folder; each File has a webkitRelativePath. */
  directory?: boolean;
}

/** A button that opens the browser's file (or folder) picker. */
export function FilePickerButton({
  onFiles,
  multiple,
  directory,
  ...button
}: FilePickerButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={(element) => {
          input.current = element;
          // React doesn't know the (non-standard) directory attributes.
          if (element && directory) {
            element.setAttribute("webkitdirectory", "");
            element.setAttribute("directory", "");
          }
        }}
        type="file"
        multiple={multiple || directory}
        hidden
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          // Let the same file be picked again.
          event.currentTarget.value = "";
          if (files.length > 0) onFiles(files);
        }}
      />
      <Button {...button} onClick={() => input.current?.click()} />
    </>
  );
}
