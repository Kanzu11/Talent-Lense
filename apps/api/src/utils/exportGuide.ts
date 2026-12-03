import type {
  CandidateListItem,
  EvaluationDetail,
  InterviewGuideDetail,
  InterviewQuestion,
} from "@talentlens/shared";
import PDFDocument from "pdfkit";

export function renderGuideMarkdown(opts: {
  candidate: CandidateListItem;
  jobTitle: string;
  evaluation: EvaluationDetail | null;
  guide: InterviewGuideDetail;
}): string {
  const { candidate, jobTitle, evaluation, guide } = opts;
  const lines: string[] = [];

  lines.push(`# Interview Guide — ${candidate.name}`);
  lines.push("");
  lines.push(`- **Role:** ${jobTitle}`);
  if (candidate.headline) lines.push(`- **Candidate Headline:** ${candidate.headline}`);
  if (evaluation) {
    lines.push(
      `- **Overall Match Score:** ${evaluation.overallScore}/100${evaluation.cappedByMustHave ? " (Capped due to missing must-have)" : ""}`
    );
  }
  lines.push(`- **Recommended Duration:** ${guide.recommendedDurationMinutes} minutes`);
  lines.push("");
  lines.push(`## Interview Focus`);
  lines.push(guide.focusSummary);
  lines.push("");

  if (evaluation) {
    lines.push(`## Rubric Breakdown & Cited Evidence`);
    lines.push("");
    for (const c of evaluation.criteria) {
      const tag = c.kind === "must_have" ? "Must-Have" : "Nice-to-Have";
      lines.push(
        `### ${c.label} — ${c.score}/10 (${c.verdict.toUpperCase()} · ${tag}, weight ${c.weight})`
      );
      lines.push(c.reasoning);
      for (const cit of c.citations) {
        const badge = cit.verified ? "Verified CV Quote" : "Unverified Reference";
        lines.push(
          `> "${cit.quote}" — *${badge}, lines ${cit.lineStart}–${cit.lineEnd} (${cit.section})*`
        );
      }
      lines.push("");
    }
  }

  const formatSection = (title: string, qs: InterviewQuestion[]) => {
    if (qs.length === 0) return;
    lines.push(`## ${title}`);
    lines.push("");
    qs.forEach((q, idx) => {
      lines.push(`### ${idx + 1}. ${q.question}`);
      lines.push(`- **Target:** ${q.targetClaimOrGap}`);
      if (q.sourceQuote) {
        lines.push(
          `- **Cited Claim:** "${q.sourceQuote}"${q.lineStart ? ` (lines ${q.lineStart}–${q.lineEnd})` : ""}`
        );
      }
      lines.push(`- **What to Listen For:** ${q.whatToListenFor}`);
      lines.push(`- **Strong Answer:** ${q.strongAnswer}`);
      lines.push(`- **Weak Answer:** ${q.weakAnswer}`);
      lines.push("");
    });
  };

  formatSection("1. Technical Deep-Dive Questions (Claim Verification)", guide.technical);
  formatSection("2. Gap-Probing Questions", guide.gapProbing);
  formatSection("3. Behavioral & Ownership Questions", guide.behavioral);

  return lines.join("\n");
}

export async function renderGuidePdfBuffer(opts: {
  candidate: CandidateListItem;
  jobTitle: string;
  evaluation: EvaluationDetail | null;
  guide: InterviewGuideDetail;
}): Promise<Buffer> {
  const { candidate, jobTitle, evaluation, guide } = opts;

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "LETTER",
      margins: { top: 48, bottom: 48, left: 50, right: 50 },
      info: {
        Title: `Interview Guide - ${candidate.name}`,
        Author: "TalentLens",
      },
    });

    const buffers: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => buffers.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(buffers)));
    doc.on("error", reject);

    const ink = "#111318";
    const muted = "#525866";
    const accent = "#2457F5";
    const border = "#E2E5EC";

    doc
      .font("Helvetica-Bold")
      .fontSize(9)
      .fillColor(accent)
      .text("TALENTLENS INTERVIEW BRIEF", { characterSpacing: 1.1 });
    doc.moveDown(0.3);
    doc.font("Helvetica-Bold").fontSize(20).fillColor(ink).text(candidate.name);
    doc
      .font("Helvetica")
      .fontSize(11)
      .fillColor(muted)
      .text(
        `${jobTitle}  ·  ${guide.recommendedDurationMinutes} min structured interview${
          evaluation ? `  ·  Match Score: ${evaluation.overallScore}/100` : ""
        }`
      );

    doc.moveDown(0.8);
    doc
      .moveTo(50, doc.y)
      .lineTo(562, doc.y)
      .strokeColor(border)
      .lineWidth(1)
      .stroke();
    doc.moveDown(0.8);

    doc.font("Helvetica-Bold").fontSize(11).fillColor(ink).text("Interview Focus");
    doc.moveDown(0.25);
    doc.font("Helvetica").fontSize(10).fillColor(muted).text(guide.focusSummary, {
      lineGap: 2,
    });
    doc.moveDown(1);

    const writeQuestionGroup = (heading: string, questions: InterviewQuestion[]) => {
      if (questions.length === 0) return;
      if (doc.y > 650) doc.addPage();

      doc.font("Helvetica-Bold").fontSize(13).fillColor(ink).text(heading);
      doc.moveDown(0.5);

      questions.forEach((q, idx) => {
        if (doc.y > 620) doc.addPage();

        doc
          .font("Helvetica-Bold")
          .fontSize(10.5)
          .fillColor(ink)
          .text(`${idx + 1}. ${q.question}`, { lineGap: 1.5 });
        doc.moveDown(0.25);

        doc
          .font("Helvetica-Oblique")
          .fontSize(9)
          .fillColor(accent)
          .text(`Target: ${q.targetClaimOrGap}`);

        if (q.sourceQuote) {
          doc
            .font("Helvetica-Oblique")
            .fontSize(9)
            .fillColor(muted)
            .text(
              `Resume quote: "${q.sourceQuote}"${q.lineStart ? ` (L${q.lineStart}-L${q.lineEnd})` : ""}`
            );
        }

        doc.moveDown(0.3);
        doc
          .font("Helvetica-Bold")
          .fontSize(9)
          .fillColor(ink)
          .text("What to listen for: ", { continued: true })
          .font("Helvetica")
          .fillColor(muted)
          .text(q.whatToListenFor);

        doc.moveDown(0.2);
        doc
          .font("Helvetica-Bold")
          .fontSize(9)
          .fillColor("#0E7A46")
          .text("Strong signal: ", { continued: true })
          .font("Helvetica")
          .fillColor(ink)
          .text(q.strongAnswer);

        doc.moveDown(0.2);
        doc
          .font("Helvetica-Bold")
          .fontSize(9)
          .fillColor("#B42318")
          .text("Weak signal: ", { continued: true })
          .font("Helvetica")
          .fillColor(ink)
          .text(q.weakAnswer);

        doc.moveDown(0.8);
      });
    };

    writeQuestionGroup("1. Technical Deep-Dives (Resume Claims)", guide.technical);
    writeQuestionGroup("2. Skill Gap & Boundary Probes", guide.gapProbing);
    writeQuestionGroup("3. Behavioral & Engineering Judgment", guide.behavioral);

    doc.end();
  });
}

