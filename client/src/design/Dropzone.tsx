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
    if (uploading) return;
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
        if (!uploading) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => !uploading && inputRef.current?.click()}
      className={clsx(
        "relative overflow-hidden rounded-xl border border-dashed px-4 sm:px-5 py-4 transition-all duration-150 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer",
        dragging
          ? "border-[var(--accent)] bg-[var(--accent-soft)] scale-[1.005]"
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
        <div
          className={clsx(
            "h-9 w-9 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150",
            dragging
              ? "bg-[var(--accent)] text-white scale-105"
              : "bg-[var(--accent-soft)] text-[var(--accent)]"
          )}
        >
          <Upload className="h-4 w-4" strokeWidth={1.75} />
        </div>
        <div>
          <p className="text-[13.5px] font-medium text-[var(--ink-primary)]">
            {uploading ? "Uploading resumes to RAG queue..." : "Drop candidate CVs here, or browse files"}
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
        className="w-full sm:w-auto shrink-0"
        loading={uploading}
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.click();
        }}
      >
        Select resumes
      </Button>

      {uploading && (
        <div className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[var(--accent-soft)] overflow-hidden">
          <div className="h-full w-1/3 bg-[var(--accent)] indeterminate-bar rounded-full" />
        </div>
      )}
    </div>
  );
}
