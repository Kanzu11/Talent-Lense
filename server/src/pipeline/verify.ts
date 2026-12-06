import type { CitationInput, VerifiedCitation } from "../shared/index.js";
import type { EvidenceChunk } from "./retrieve.js";

function normalizeForMatch(s: string): string {
  return s
    .toLowerCase()
    .replace(/^l\d+:\s*/i, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wordTokens(s: string): string[] {
  const norm = normalizeForMatch(s);
  return norm.length > 0 ? norm.split(" ") : [];
}

/**
 * Computes token containment + overlap similarity in [0, 1] between a quote and a window of CV lines.
 */
export function computeQuoteWindowSimilarity(quote: string, windowText: string): number {
  const normQuote = normalizeForMatch(quote);
  const normWindow = normalizeForMatch(windowText);
  if (!normQuote || !normWindow) return 0;

  if (normWindow.includes(normQuote)) {
    return 1;
  }

  const qTokens = wordTokens(quote);
  const wTokenSet = new Set(wordTokens(windowText));
  if (qTokens.length === 0 || wTokenSet.size === 0) return 0;

  let matched = 0;
  for (const t of qTokens) {
    if (wTokenSet.has(t)) matched++;
  }

  return matched / qTokens.length;
}

function matchQuoteInChunk(
  quote: string,
  chunk: EvidenceChunk
): { similarity: number; lineStart: number; lineEnd: number } {
  const normQuote = normalizeForMatch(quote);
  if (!normQuote) {
    return { similarity: 0, lineStart: chunk.lineStart, lineEnd: chunk.lineEnd };
  }

  let bestSim = 0;
  let bestStart = chunk.lineStart;
  let bestEnd = chunk.lineEnd;
  let bestSpanLen = Number.MAX_SAFE_INTEGER;

  const maxWin = Math.min(chunk.lines.length, 4);
  for (let startIdx = 0; startIdx < chunk.lines.length; startIdx++) {
    for (let winLen = 1; winLen <= maxWin && startIdx + winLen <= chunk.lines.length; winLen++) {
      const windowText = chunk.lines.slice(startIdx, startIdx + winLen).join(" ");
      const sim = computeQuoteWindowSimilarity(quote, windowText);

      if (sim > bestSim || (sim === bestSim && sim > 0 && winLen < bestSpanLen)) {
        bestSim = sim;
        bestStart = chunk.lineStart + startIdx;
        bestEnd = bestStart + winLen - 1;
        bestSpanLen = winLen;
      }
    }
  }

  return {
    similarity: Number(bestSim.toFixed(3)),
    lineStart: bestStart,
    lineEnd: bestEnd,
  };
}

export const VERIFICATION_SIMILARITY_THRESHOLD = 0.85;

/**
 * Verifies LLM-emitted citations against actual resume chunks.
 * Quotes >= 0.85 normalized token containment are marked `verified: true` with exact CV line ranges.
 * Quotes < 0.85 are retained for transparency as `verified: false` and never counted as verified evidence.
 */
export function verifyCitations(
  rawCitations: CitationInput[],
  chunks: EvidenceChunk[]
): VerifiedCitation[] {
  const byKey = new Map<string, EvidenceChunk>();
  for (const ch of chunks) {
    byKey.set(ch.chunkKey, ch);
  }

  const seenQuotes = new Set<string>();
  const out: VerifiedCitation[] = [];

  for (const cit of rawCitations) {
    const cleanQuote = cit.quote.replace(/^L\d+:\s*/i, "").trim();
    const dedupeKey = normalizeForMatch(cleanQuote);
    if (!dedupeKey || seenQuotes.has(dedupeKey)) continue;
    seenQuotes.add(dedupeKey);

    const primaryChunk = byKey.get(cit.chunkId);
    let targetChunk = primaryChunk;
    let match = primaryChunk
      ? matchQuoteInChunk(cleanQuote, primaryChunk)
      : { similarity: 0, lineStart: 1, lineEnd: 1 };

    // If the LLM referenced an adjacent chunkId for a genuine quote, check other chunks
    if (match.similarity < VERIFICATION_SIMILARITY_THRESHOLD) {
      for (const candidateChunk of chunks) {
        const alt = matchQuoteInChunk(cleanQuote, candidateChunk);
        if (alt.similarity > match.similarity) {
          match = alt;
          targetChunk = candidateChunk;
        }
      }
    }

    const verified =
      targetChunk !== undefined &&
      match.similarity >= VERIFICATION_SIMILARITY_THRESHOLD;

    out.push({
      chunkId: targetChunk?.chunkKey ?? cit.chunkId,
      quote: cleanQuote,
      verified,
      similarity: match.similarity,
      section: targetChunk?.section ?? "general",
      lineStart: verified ? match.lineStart : (targetChunk?.lineStart ?? 1),
      lineEnd: verified ? match.lineEnd : (targetChunk?.lineEnd ?? 1),
    });
  }

  return out;
}

