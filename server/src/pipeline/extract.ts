import mammoth from "mammoth";
import { extractText } from "unpdf";

export type SupportedResumeType = "pdf" | "docx";

export interface ExtractedResume {
  fileType: SupportedResumeType;
  rawText: string;
  lines: string[];
}

const PDF_MAGIC = Buffer.from("%PDF-", "ascii");
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

export function detectAndValidateFileType(
  fileName: string,
  mimeType: string,
  buffer: Buffer
): SupportedResumeType {
  if (buffer.length < 8) {
    throw new Error(`File "${fileName}" is empty or corrupted.`);
  }

  const lowerName = fileName.toLowerCase();
  const isPdfHeader = buffer.subarray(0, 5).equals(PDF_MAGIC);
  const isZipHeader = buffer.subarray(0, 4).equals(ZIP_MAGIC);

  if (isPdfHeader) {
    return "pdf";
  }

  if (
    isZipHeader &&
    (lowerName.endsWith(".docx") ||
      mimeType.includes("officedocument.wordprocessingml.document") ||
      mimeType === "application/zip")
  ) {
    return "docx";
  }

  throw new Error(
    `Unsupported or invalid file format for "${fileName}". Upload valid PDF or DOCX files only.`
  );
}

function stripRepeatedPageEdges(pages: string[]): string[] {
  if (pages.length < 2) return pages;

  const pageLines = pages.map((p) =>
    p
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
  );

  const firstLines = pageLines.map((pl) => pl[0] ?? "");
  const lastLines = pageLines.map((pl) => pl[pl.length - 1] ?? "");

  const dropFirst =
    firstLines[0]!.length > 0 &&
    firstLines[0]!.length < 80 &&
    firstLines.every((l) => l === firstLines[0]);

  const dropLast =
    lastLines[0]!.length > 0 &&
    lastLines[0]!.length < 80 &&
    lastLines.every(
      (l) => l === lastLines[0] || /^page\s+\d+(\s+of\s+\d+)?$/i.test(l)
    );

  return pageLines.map((pl) => {
    let start = dropFirst ? 1 : 0;
    let end = dropLast ? pl.length - 1 : pl.length;
    if (end < start) {
      start = 0;
      end = pl.length;
    }
    return pl.slice(start, end).join("\n");
  });
}

export function normalizeResumeText(raw: string): { rawText: string; lines: string[] } {
  // De-hyphenate words split across line wraps (e.g. "implemen-\ntation")
  const dehyphenated = raw.replace(/([a-zA-Z])-\r?\n\s*([a-z])/g, "$1$2");

  const cleanedLines = dehyphenated
    .replace(/\u00a0/g, " ")
    .replace(/[•●▪◦‣]/g, "- ")
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line) => !/^page\s+\d+(\s+of\s+\d+)?$/i.test(line));

  // Collapse runs of empty lines while keeping crisp 1-based non-empty line indexing
  const nonEmptyLines = cleanedLines.filter((line) => line.length > 0);

  return {
    rawText: nonEmptyLines.join("\n"),
    lines: nonEmptyLines,
  };
}

export async function extractResumeBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType = ""
): Promise<ExtractedResume> {
  const fileType = detectAndValidateFileType(fileName, mimeType, buffer);

  if (fileType === "pdf") {
    const result = await extractText(new Uint8Array(buffer), { mergePages: false });
    const rawPages = Array.isArray(result.text) ? result.text : [String(result.text ?? "")];
    const strippedPages = stripRepeatedPageEdges(rawPages);
    const normalized = normalizeResumeText(strippedPages.join("\n"));

    if (normalized.lines.length === 0) {
      throw new Error(
        `No selectable text could be extracted from "${fileName}". Scanned image-only PDFs are not supported.`
      );
    }

    return {
      fileType,
      rawText: normalized.rawText,
      lines: normalized.lines,
    };
  }

  const docxResult = await mammoth.extractRawText({ buffer });
  const normalized = normalizeResumeText(docxResult.value ?? "");

  if (normalized.lines.length === 0) {
    throw new Error(`No text content found in "${fileName}".`);
  }

  return {
    fileType,
    rawText: normalized.rawText,
    lines: normalized.lines,
  };
}

