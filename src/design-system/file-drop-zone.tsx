import { useRef, useState, type DragEvent, type ReactNode } from "react";

interface FileDropZoneProps {
  /** Called with the drop's DataTransfer (files, and folder entries). */
  onDrop: (data: DataTransfer) => void;
  disabled?: boolean;
  /** What the zone says while nothing is dragged over it. */
  children: ReactNode;
}

const hasFiles = (event: DragEvent) =>
  Array.from(event.dataTransfer.types).includes("Files");

/** A bordered area that accepts dropped files and folders. */
export function FileDropZone({
  onDrop,
  disabled,
  children,
}: FileDropZoneProps) {
  const [over, setOver] = useState(false);
  // dragenter/dragleave fire for every child element crossed.
  const depth = useRef(0);

  return (
    <div
      className="wtt-drop-zone"
      data-over={over || undefined}
      data-disabled={disabled || undefined}
      onDragEnter={(event) => {
        if (disabled || !hasFiles(event)) return;
        event.preventDefault();
        depth.current++;
        setOver(true);
      }}
      onDragOver={(event) => {
        if (disabled || !hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setOver(false);
      }}
      onDrop={(event) => {
        if (disabled || !hasFiles(event)) return;
        event.preventDefault();
        depth.current = 0;
        setOver(false);
        onDrop(event.dataTransfer);
      }}
    >
      {children}
    </div>
  );
}
