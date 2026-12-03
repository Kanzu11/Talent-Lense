import clsx from "clsx";
import { Upload } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { Button } from "./Button.js";

export function Dropzone({
  onFilesSelected,
  uploading = false,
}: {
  onFilesSelected: (files: File[]) => void;
  uploading?: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const list = Array.from(e.dataTransfer.files).filter((f) =>
      /\.(pdf|docx)$/i.test(f.name)
    );
    if (list.length > 0) {
      onFilesSelected(list);
    }
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => !uploading && inputRef.current?.click()}
      className={clsx(
        "rounded-xl border border-dashed px-5 py-4 transition-all duration-150 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer",
        dragging
          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
          : "border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)]"
      )}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length > 0) onFilesSelected(files);
          e.target.value = "";
        }}
      />
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
          <Upload className="h-4 w-4" strokeWidth={1.75} />
        </div>
        <div>
          <p className="text-[13.5px] font-medium text-[var(--ink-primary)]">
            Drop candidate CVs here, or browse files
          </p>
          <p className="text-[12px] text-[var(--ink-tertiary)]">
            Single or bulk upload · PDF and DOCX up to 5 MB each (max 25 per batch)
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        loading={uploading}
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.click();
        }}
      >
        Select resumes
      </Button>
    </div>
  );
}

