import type { Criterion, Verdict } from "./schemas.js";

export interface ScoredCriterionInput {
  criterionId: string;
  score: number; // 0..10
  verdict: Verdict;
}

export interface ComputedOverallScore {
  overallScore: number; // 0..100 integer
  rawWeightedScore: number; // 0..100 integer before cap
  cappedByMustHave: boolean;
  missingMustHaves: string[];
}

/**
 * Deterministic scoring formula executed in code (never delegated to the LLM):
 *   raw = round(100 * sum(w_i * s_i) / (10 * sum(w_i)))
 * Any `must_have` criterion with verdict === "missing" caps overallScore at 49.
 */
export function computeOverallScore(
  rubric: Criterion[],
  results: ScoredCriterionInput[]
): ComputedOverallScore {
  if (rubric.length === 0) {
    return {
      overallScore: 0,
      rawWeightedScore: 0,
      cappedByMustHave: false,
      missingMustHaves: [],
    };
  }

  const byId = new Map<string, ScoredCriterionInput>();
  for (const r of results) {
    byId.set(r.criterionId, r);
  }

  let weightedSum = 0;
  let totalWeight = 0;
  const missingMustHaves: string[] = [];

  for (const c of rubric) {
    const res = byId.get(c.id);
    const clampedScore = Math.max(0, Math.min(10, res?.score ?? 0));
    const verdict: Verdict = res?.verdict ?? "missing";

    weightedSum += c.weight * clampedScore;
    totalWeight += c.weight;

    if (c.kind === "must_have" && verdict === "missing") {
      missingMustHaves.push(c.label);
    }
  }

  const rawWeightedScore =
    totalWeight > 0 ? Math.round((100 * weightedSum) / (10 * totalWeight)) : 0;

  const cappedByMustHave = missingMustHaves.length > 0 && rawWeightedScore > 49;
  const overallScore = cappedByMustHave ? 49 : rawWeightedScore;

  return {
    overallScore,
    rawWeightedScore,
    cappedByMustHave,
    missingMustHaves,
  };
}

