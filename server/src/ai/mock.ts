import type {
  Criterion,
  EvaluationLLMOutput,
  InterviewGuideLLMOutput,
} from "../shared/index.js";
import { env } from "../config/env.js";
import type { AIProvider, GenerateJSONOptions } from "./provider.js";

const STOPWORDS = new Set([
  "and",
  "the",
  "for",
  "with",
  "from",
  "that",
  "this",
  "into",
  "your",
  "have",
  "has",
  "are",
  "was",
  "were",
  "will",
  "plus",
  "years",
  "year",
  "experience",
  "strong",
  "good",
  "working",
  "knowledge",
  "ability",
  "using",
  "build",
  "building",
  "built",
  "shipping",
  "complex",
  "modern",
  "strict",
  "hands",
  "owning",
  "ownership",
  "multi",
  "designed",
  "designing",
  "led",
  "senior",
  "lead",
  "software",
  "engineer",
  "developer",
  "apps",
  "systems",
  "services",
  "workflows",
  "pipelines",
  "layers",
  "automated",
  "production",
  "team",
  "teams",
  "role",
  "work",
]);

const SYNONYM_MAP: Record<string, string[]> = {
  typescript: ["ts", "tsx", "javascript", "ecmascript"],
  react: ["nextjs", "next.js", "vite", "hooks", "redux", "tanstack"],
  node: ["nodejs", "node.js", "express", "fastify", "nestjs"],
  mongodb: ["mongo", "mongoose", "atlas", "nosql", "vector"],
  python: ["fastapi", "django", "pandas", "numpy", "pydantic"],
  sql: ["postgresql", "postgres", "snowflake", "bigquery", "mysql", "dbt"],
  aws: ["ec2", "s3", "lambda", "ecs", "eks", "cloudformation", "terraform"],
  kubernetes: ["k8s", "docker", "helm", "containers"],
  rag: ["embeddings", "vector", "llm", "retrieval", "openai", "gemini", "langchain"],
  analytics: ["tableau", "looker", "powerbi", "dashboards", "kpi", "cohort", "ab"],
};

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[.-]+|[.-]+$/g, ""))
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Deterministic hashed feature embedding (L2 normalized) so lexical & synonym matches
 * produce realistic cosine similarity in vector retrieval during tests & offline dev.
 */
function deterministicEmbedSingle(text: string, dims: number): number[] {
  const vec = new Float64Array(dims);
  const tokens = tokenize(text);

  const expanded: string[] = [...tokens];
  for (const tok of tokens) {
    for (const [canonical, syns] of Object.entries(SYNONYM_MAP)) {
      if (tok === canonical || syns.includes(tok)) {
        expanded.push(canonical);
      }
    }
  }

  for (let i = 0; i < expanded.length; i++) {
    const tok = expanded[i]!;
    const h1 = fnv1a(tok);
    const sign = (h1 & 1) === 0 ? 1 : -1;
    vec[h1 % dims] = (vec[h1 % dims] ?? 0) + sign * 1.0;

    if (i + 1 < expanded.length) {
      const bigram = `${tok}_${expanded[i + 1]}`;
      const h2 = fnv1a(bigram);
      vec[h2 % dims] = (vec[h2 % dims] ?? 0) + ((h2 & 1) === 0 ? 0.6 : -0.6);
    }
  }

  let norm = 0;
  for (let i = 0; i < dims; i++) {
    norm += vec[i]! * vec[i]!;
  }
  norm = Math.sqrt(norm) || 1;

  const out = new Array<number>(dims);
  for (let i = 0; i < dims; i++) {
    out[i] = Number((vec[i]! / norm).toFixed(6));
  }
  return out;
}

interface ParsedPromptChunk {
  chunkId: string;
  section: string;
  lines: string[];
  rawText: string;
}

function parseChunksFromPrompt(prompt: string): ParsedPromptChunk[] {
  const evidenceMatch = prompt.match(/<resume_evidence>([\s\S]*?)<\/resume_evidence>/);
  const block = evidenceMatch ? evidenceMatch[1]! : prompt;
  const regex = /\[Chunk\s+(C\d+)\s*\|\s*section=([a-z_]+)\s*\|\s*lines=(\d+)-(\d+)\]\r?\n([\s\S]*?)(?=\r?\n\[Chunk\s+C\d+|\s*$)/g;

  const chunks: ParsedPromptChunk[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(block)) !== null) {
    const rawText = match[5]!.trim();
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.replace(/^L\d+:\s*/, "").trim())
      .filter((l) => l.length > 0);
    chunks.push({
      chunkId: match[1]!,
      section: match[2]!,
      lines,
      rawText: lines.join("\n"),
    });
  }
  return chunks;
}

export class MockAIProvider implements AIProvider {
  public readonly name = "mock" as const;
  public readonly modelName: string;

  constructor(modelName = "deterministic-rag-mock-v1") {
    this.modelName = modelName;
  }

  async embed(texts: string[], _task: "document" | "query"): Promise<number[][]> {
    return texts.map((t) => deterministicEmbedSingle(t, env.EMBED_DIMS));
  }

  async generateJSON<T>(opts: GenerateJSONOptions<T>): Promise<T> {
    if (opts.schemaName === "SuggestRubric") {
      return opts.schema.parse(this.suggestRubricFromPrompt(opts.prompt));
    }
    if (opts.schemaName === "EvaluateCandidate") {
      return opts.schema.parse(this.evaluateFromPrompt(opts.prompt));
    }
    if (opts.schemaName === "InterviewGuide") {
      return opts.schema.parse(this.guideFromPrompt(opts.prompt));
    }
    throw new Error(`MockAIProvider: unsupported schemaName "${opts.schemaName}"`);
  }

  private suggestRubricFromPrompt(prompt: string): { criteria: Criterion[] } {
    const lower = prompt.toLowerCase();
    const suggestions: Criterion[] = [];
    const candidates: Array<{
      kw: string[];
      label: string;
      description: string;
      kind: "must_have" | "nice_to_have";
      weight: number;
    }> = [
      {
        kw: ["typescript", "react", "frontend"],
        label: "TypeScript & Modern React Architecture",
        description: "Production SPA ownership using strict TypeScript, React hooks, and state management.",
        kind: "must_have",
        weight: 9,
      },
      {
        kw: ["node", "express", "fastapi", "python", "api", "backend"],
        label: "Backend APIs & Service Design",
        description: "Designing resilient REST APIs, authentication, validation, and async job pipelines.",
        kind: "must_have",
        weight: 9,
      },
      {
        kw: ["mongodb", "vector", "rag", "embedding", "llm", "ai"],
        label: "RAG Pipelines & Vector Search",
        description: "Hands-on experience with embeddings, semantic retrieval, structured LLM outputs, and MongoDB/vector stores.",
        kind: "must_have",
        weight: 8,
      },
      {
        kw: ["sql", "postgres", "snowflake", "bigquery", "dbt", "warehouse"],
        label: "Advanced SQL & Data Modeling",
        description: "Writing complex analytical SQL, window functions, and governed data models.",
        kind: "must_have",
        weight: 9,
      },
      {
        kw: ["tableau", "looker", "dashboard", "bi", "kpi", "experiment"],
        label: "BI Dashboards & Experimentation",
        description: "Translating ambiguous product questions into executive metrics and A/B test analyses.",
        kind: "must_have",
        weight: 8,
      },
      {
        kw: ["aws", "docker", "kubernetes", "ci/cd", "cloud"],
        label: "Cloud Infrastructure & CI/CD",
        description: "Deploying containerized workloads, automated test pipelines, and production observability.",
        kind: "nice_to_have",
        weight: 5,
      },
      {
        kw: ["senior", "lead", "mentor", "5+", "4+", "years"],
        label: "Senior Ownership & Technical Leadership",
        description: "Multi-year track record leading end-to-end delivery and mentoring peers.",
        kind: "nice_to_have",
        weight: 6,
      },
    ];

    let idx = 1;
    for (const item of candidates) {
      if (item.kw.some((k) => lower.includes(k))) {
        suggestions.push({
          id: `crit_${idx++}`,
          label: item.label,
          description: item.description,
          kind: item.kind,
          weight: item.weight,
        });
      }
    }

    if (suggestions.length < 3) {
      suggestions.push(
        {
          id: `crit_${idx++}`,
          label: "Core Technical Stack Proficiency",
          description: "Demonstrated production delivery with the primary languages and frameworks in the JD.",
          kind: "must_have",
          weight: 9,
        },
        {
          id: `crit_${idx++}`,
          label: "Relevant Domain & Production Scale",
          description: "Shipped customer-facing systems with measurable outcomes.",
          kind: "must_have",
          weight: 7,
        },
        {
          id: `crit_${idx++}`,
          label: "Testing, Reliability & Collaboration",
          description: "Automated testing discipline and cross-functional communication.",
          kind: "nice_to_have",
          weight: 5,
        }
      );
    }

    return { criteria: suggestions.slice(0, 6) };
  }

  private evaluateFromPrompt(prompt: string): EvaluationLLMOutput {
    const rubricMatch = prompt.match(/<rubric_json>([\s\S]*?)<\/rubric_json>/);
    const rubric: Criterion[] = rubricMatch ? JSON.parse(rubricMatch[1]!) : [];
    const headerMatch = prompt.match(/<resume_header>([\s\S]*?)<\/resume_header>/);
    const headerText = headerMatch ? headerMatch[1]! : "";
    const chunks = parseChunksFromPrompt(prompt);

    const headerLines = headerText
      .split(/\r?\n/)
      .map((l) => l.replace(/^L\d+:\s*/, "").trim())
      .filter(Boolean);

    const emailMatch =
      headerText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/) ??
      prompt.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);

    const candidateName =
      headerLines.find(
        (l) =>
          l.length >= 4 &&
          l.length <= 48 &&
          !l.includes("@") &&
          !/^(curriculum|resume|summary|experience|skills)/i.test(l)
      ) ?? undefined;

    const candidateHeadline =
      headerLines.find(
        (l) =>
          l !== candidateName &&
          /(engineer|developer|analyst|scientist|architect|designer|lead|manager|specialist)/i.test(
            l
          )
      ) ?? undefined;

    const yearsMatch = prompt.match(/(\d{1,2})\+?\s*years?\s+of\s+experience/i);
    let yearsEstimate = yearsMatch ? Number(yearsMatch[1]) : undefined;
    if (yearsEstimate === undefined) {
      const yearNums = Array.from(prompt.matchAll(/\b(201\d|202[0-6])\b/g)).map((m) =>
        Number(m[1])
      );
      if (yearNums.length >= 2) {
        const span = Math.max(...yearNums) - Math.min(...yearNums);
        if (span >= 1 && span <= 25) yearsEstimate = span;
      }
    }

    const criteriaResults = rubric.map((crit) => {
      const labelTokens = tokenize(crit.label);
      const critTokens = tokenize(`${crit.label} ${crit.description ?? ""}`);
      const expandedLabel = new Set<string>(labelTokens);
      for (const t of labelTokens) {
        for (const [canon, syns] of Object.entries(SYNONYM_MAP)) {
          if (t === canon || syns.includes(t)) {
            expandedLabel.add(canon);
            for (const s of syns) expandedLabel.add(s);
          }
        }
      }

      const expandedCrit = new Set<string>(critTokens);
      for (const t of critTokens) {
        for (const [canon, syns] of Object.entries(SYNONYM_MAP)) {
          if (t === canon || syns.includes(t)) {
            expandedCrit.add(canon);
            for (const s of syns) expandedCrit.add(s);
          }
        }
      }

      const scoredChunks = chunks.map((ch) => {
        const chTokens = new Set(tokenize(ch.rawText));
        let directHits = 0;
        let labelHits = 0;
        let synHits = 0;
        for (const lt of expandedLabel) {
          if (chTokens.has(lt)) labelHits++;
        }
        for (const ct of critTokens) {
          if (chTokens.has(ct)) directHits++;
        }
        for (const et of expandedCrit) {
          if (chTokens.has(et)) synHits++;
        }
        const bestLine = ch.lines
          .map((line) => {
            const lt = new Set(tokenize(line));
            let lineHits = 0;
            let lineLabelHits = 0;
            for (const el of expandedLabel) {
              if (lt.has(el)) lineLabelHits++;
            }
            for (const et of expandedCrit) {
              if (lt.has(et)) lineHits++;
            }
            const hasMetrics = /\b\d+(%|x|ms|k|m|\+)\b/i.test(line) ? 0.5 : 0;
            return {
              line,
              score: lineLabelHits > 0 ? lineHits + lineLabelHits + hasMetrics : 0,
            };
          })
          .sort((a, b) => b.score - a.score)[0];

        return {
          chunk: ch,
          labelHits,
          directHits,
          synHits,
          bestLine: bestLine && bestLine.score >= 1.5 ? bestLine.line : null,
          rankScore: labelHits * 2.5 + directHits * 1.8 + synHits * 0.7,
        };
      });

      scoredChunks.sort((a, b) => b.rankScore - a.rankScore);
      const topMatches = scoredChunks.filter(
        (s) => s.bestLine !== null && s.labelHits >= 1 && s.rankScore >= 2.5
      );

      const totalDirect = scoredChunks.reduce((acc, s) => acc + s.directHits, 0);
      const uniqueMatched = new Set<string>();
      const uniqueLabelMatched = new Set<string>();
      for (const ch of chunks) {
        for (const tok of tokenize(ch.rawText)) {
          if (expandedCrit.has(tok)) uniqueMatched.add(tok);
          if (expandedLabel.has(tok)) uniqueLabelMatched.add(tok);
        }
      }

      const coverageRatio =
        critTokens.length > 0 ? Math.min(1, uniqueMatched.size / Math.max(2, critTokens.length)) : 0;

      if (topMatches.length === 0 || uniqueLabelMatched.size === 0) {
        return {
          criterionId: crit.id,
          score: 1,
          verdict: "missing" as const,
          reasoning: `No verifiable evidence of ${crit.label} was found across the extracted resume sections.`,
          citations: [],
        };
      }

      const citations = topMatches.slice(0, 2).map((m) => ({
        chunkId: m.chunk.chunkId,
        quote: m.bestLine!,
      }));

      const hasExperienceEvidence = topMatches.some(
        (m) => m.chunk.section === "experience" || m.chunk.section === "projects"
      );

      if (coverageRatio >= 0.48 && hasExperienceEvidence && totalDirect >= 2) {
        const rawScore = Math.min(10, Math.round(7.5 + Math.min(2.5, totalDirect * 0.35)));
        return {
          criterionId: crit.id,
          score: rawScore,
          verdict: "met" as const,
          reasoning: `Strong production evidence for ${crit.label} demonstrated directly in applied work history with concrete outcomes.`,
          citations,
        };
      }

      if (coverageRatio >= 0.25 || uniqueLabelMatched.size >= 1) {
        const rawScore = hasExperienceEvidence ? 6 : 4;
        return {
          criterionId: crit.id,
          score: rawScore,
          verdict: "partial" as const,
          reasoning: hasExperienceEvidence
            ? `Partial coverage of ${crit.label}: related work appears on the CV, but depth on several specific sub-requirements is limited.`
            : `${crit.label} is listed in skills or summary without detailed project or role-level execution metrics.`,
          citations,
        };
      }

      return {
        criterionId: crit.id,
        score: 3,
        verdict: "unclear" as const,
        reasoning: `Adjacent terminology appears, but direct hands-on ownership of ${crit.label} remains unclear.`,
        citations: citations.slice(0, 1),
      };
    });

    const redFlags: EvaluationLLMOutput["redFlags"] = [];
    for (let i = 0; i < rubric.length; i++) {
      const crit = rubric[i]!;
      const res = criteriaResults[i]!;
      if (crit.kind === "must_have" && res.verdict === "missing") {
        redFlags.push({
          severity: "high",
          title: `Missing must-have: ${crit.label}`,
          detail: `This role requires ${crit.label}, which is absent from the candidate's CV.`,
        });
      } else if (crit.kind === "must_have" && res.verdict === "partial" && res.score <= 4) {
        redFlags.push({
          severity: "medium",
          title: `Unproven depth in ${crit.label}`,
          detail: `Keyword appears without substantiated production deliverables in recent roles.`,
        });
      }
    }

    const metLabels = criteriaResults
      .filter((r) => r.verdict === "met")
      .map((r) => rubric.find((c) => c.id === r.criterionId)?.label)
      .filter(Boolean);
    const missingLabels = criteriaResults
      .filter((r) => r.verdict === "missing")
      .map((r) => rubric.find((c) => c.id === r.criterionId)?.label)
      .filter(Boolean);

    let summary = "";
    if (metLabels.length >= Math.ceil(rubric.length * 0.6) && missingLabels.length === 0) {
      summary = `High-evidence match across ${metLabels.slice(0, 3).join(", ")}, backed by concrete production deliverables and verifiable metrics.`;
    } else if (missingLabels.length > 0) {
      summary = `Demonstrates capability in ${metLabels.slice(0, 2).join(" and ") || "adjacent areas"}, but lacks verifiable evidence for ${missingLabels.slice(0, 2).join(", ")}.`;
    } else {
      summary = `Balanced profile with partial-to-strong alignment across the rubric; interview should verify hands-on depth in core systems.`;
    }

    return {
      candidateName,
      candidateEmail: emailMatch ? emailMatch[0] : undefined,
      candidateHeadline,
      yearsExperienceEstimate: yearsEstimate,
      summary,
      criteria: criteriaResults,
      redFlags,
    };
  }

  private guideFromPrompt(prompt: string): InterviewGuideLLMOutput {
    const claimsMatch = prompt.match(/<verified_claims>([\s\S]*?)<\/verified_claims>/);
    const gapsMatch = prompt.match(/<identified_gaps>([\s\S]*?)<\/identified_gaps>/);
    const roleMatch = prompt.match(/<job_title>([\s\S]*?)<\/job_title>/);
    const roleTitle = roleMatch ? roleMatch[1]!.trim() : "this role";

    const claimLines = (claimsMatch ? claimsMatch[1]! : "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.startsWith("- "));

    const gapLines = (gapsMatch ? gapsMatch[1]! : "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.startsWith("- "));

    const technical: InterviewGuideLLMOutput["technical"] = claimLines.slice(0, 3).map((line) => {
      const parsed = line.match(/^-\s*\[([^\]]+)\]\s*"([^"]+)"/);
      const critLabel = parsed ? parsed[1]! : "Technical Architecture";
      const quote = parsed ? parsed[2]! : line.replace(/^-\s*/, "");
      return {
        question: `On your resume you noted: "${quote}". Walk me through the exact architecture, key trade-offs you owned personally, and what broke or bottlenecked under real load.`,
        targetClaimOrGap: `Verify personal ownership and architectural depth behind "${quote}"`,
        relatedCriterionLabel: critLabel,
        sourceQuote: quote,
        whatToListenFor:
          "Specific system boundaries, failure modes, concrete telemetry, and clear distinction between personal decisions vs. team-inherited infrastructure.",
        strongAnswer:
          "Explains data flow end-to-end, quantifies constraints (latency, throughput, or data volume), names rejected alternatives, and details how results were measured.",
        weakAnswer:
          "Stays at buzzword level, cannot explain schema/API contracts or failure recovery, or attributes all design choices vaguely to 'we'.",
      };
    });

    if (technical.length === 0) {
      technical.push({
        question: `Walk me through the most technically demanding production system you built recently that relates to ${roleTitle}. How was it structured and tested?`,
        targetClaimOrGap: "Establish baseline production engineering depth",
        relatedCriterionLabel: "Core Technical Execution",
        whatToListenFor: "Clarity of design reasoning, debugging rigor, and ownership.",
        strongAnswer: "Articulates clear architecture, edge cases, and measurable business impact.",
        weakAnswer: "Describes only surface-level tasks without understanding system trade-offs.",
      });
    }

    const gapProbing: InterviewGuideLLMOutput["gapProbing"] = gapLines.slice(0, 3).map((line) => {
      const parsed = line.match(/^-\s*\[([^\]]+)\]\s*\(([^)]+)\):\s*(.*)$/);
      const critLabel = parsed ? parsed[1]! : "Identified Skill Gap";
      const status = parsed ? parsed[2]! : "gap";
      return {
        question: `Your CV shows ${status === "missing" ? "no direct history" : "limited detail"} with ${critLabel}. What is the closest production problem you have solved, and how would you ramp up in your first 30 days?`,
        targetClaimOrGap: `Probe ${status} requirement: ${critLabel}`,
        relatedCriterionLabel: critLabel,
        whatToListenFor:
          "Transferable mental models from adjacent tools, intellectual honesty about current limits, and a structured ramp-up approach.",
        strongAnswer:
          "Directly acknowledges what they have and haven't used in production, maps underlying fundamentals accurately, and outlines concrete validation steps.",
        weakAnswer:
          "Bluffs familiarity with tools they haven't touched or dismisses the complexity of production nuances.",
      };
    });

    if (gapProbing.length === 0) {
      gapProbing.push({
        question: `Which area of the ${roleTitle} stack have you had the least recent hands-on exposure to, and where would you expect steep learning curves?`,
        targetClaimOrGap: "Surface hidden boundary areas across strong rubric coverage",
        whatToListenFor: "Self-awareness, calibration, and pragmatic engineering judgment.",
        strongAnswer: "Pinpoints nuanced operational edge cases and explains how they mitigate risk.",
        weakAnswer: "Claims mastery over everything without identifying realistic blind spots.",
      });
    }

    const behavioral = [
      {
        question:
          "Tell me about a time you pushed back on a product or technical requirement because the evidence or trade-offs didn't add up. How did you align stakeholders?",
        targetClaimOrGap: "Decision quality, pragmatism, and stakeholder communication",
        whatToListenFor:
          "Data-backed persuasion, low ego, and focus on shipping outcomes rather than ideological debates.",
        strongAnswer:
          "Presents concrete options with cost/risk trade-offs, listens to business constraints, and lands a durable decision.",
        weakAnswer:
          "Frames disagreements adversarially or capitulates silently without surfacing technical risk.",
      },
      {
        question:
          "Describe a production incident, data discrepancy, or missed estimate you were responsible for. How did you diagnose it and prevent recurrence?",
        targetClaimOrGap: "Accountability, root-cause rigor, and operational maturity",
        whatToListenFor:
          "Blameless ownership, systematic debugging method, and durable systemic guardrails added afterward.",
        strongAnswer:
          "Takes direct ownership, walks through root cause timeline, and cites specific tests, alerts, or process improvements instituted.",
        weakAnswer:
          "Deflects blame to teammates or stops at a quick hotfix without addressing underlying causes.",
      },
    ];

    return {
      focusSummary: `Validate depth behind ${technical.length} cited resume claim(s), probe ${gapProbing.length} rubric gap(s) directly, and assess ownership maturity for ${roleTitle}.`,
      recommendedDurationMinutes: 45,
      technical,
      gapProbing,
      behavioral,
    };
  }
}
