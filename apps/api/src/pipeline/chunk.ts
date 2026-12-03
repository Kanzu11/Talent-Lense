import type { ResumeSection } from "@talentlens/shared";
import { detectResumeSections } from "./sections.js";

export interface ResumeChunkInput {
  chunkKey: string;
  section: ResumeSection;
  lineStart: number;
  lineEnd: number;
  lines: string[];
  text: string;
}

export interface ChunkOptions {
  targetMaxChars?: number;
  overlapLines?: number;
}

/**
 * Splits detected resume sections into ~600-850 character semantic chunks while:
 * 1. Never crossing section boundaries
 * 2. Preserving exact 1-based [lineStart, lineEnd] indices into Candidate.lines
 * 3. Retaining a 1-line overlap when splitting multi-chunk sections
 */
export function chunkResumeLines(
  lines: string[],
  opts: ChunkOptions = {}
): ResumeChunkInput[] {
  const targetMaxChars = opts.targetMaxChars ?? 780;
  const overlapLines = opts.overlapLines ?? 1;

  const sections = detectResumeSections(lines);
  const chunks: ResumeChunkInput[] = [];
  let chunkCounter = 1;

  for (const sec of sections) {
    let idx = 0;
    while (idx < sec.lines.length) {
      const startOffset = idx;
      let charCount = 0;
      const slice: string[] = [];

      while (idx < sec.lines.length) {
        const candidateLine = sec.lines[idx]!;
        const nextLen = charCount + (slice.length > 0 ? 1 : 0) + candidateLine.length;

        if (slice.length > 0 && nextLen > targetMaxChars) {
          break;
        }

        slice.push(candidateLine);
        charCount = nextLen;
        idx++;
      }

      const lineStart = sec.lineStart + startOffset;
      const lineEnd = lineStart + slice.length - 1;

      chunks.push({
        chunkKey: `C${chunkCounter++}`,
        section: sec.section,
        lineStart,
        lineEnd,
        lines: slice,
        text: slice.join("\n"),
      });

      if (idx < sec.lines.length && slice.length > overlapLines) {
        idx = Math.max(startOffset + 1, idx - overlapLines);
      }
    }
  }

  return chunks;
}

