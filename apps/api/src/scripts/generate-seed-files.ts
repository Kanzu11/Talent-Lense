import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import PDFDocument from "pdfkit";
import { SEED_RESUMES, type SeedResumeSpec } from "./seed-data-source.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SEED_RESUMES_DIR = path.resolve(__dirname, "../../../../seed/resumes");

async function buildResumePdf(spec: SeedResumeSpec): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "LETTER",
      margins: { top: 48, bottom: 48, left: 52, right: 52 },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.font("Helvetica-Bold").fontSize(18).text(spec.name);
    doc.moveDown(0.15);
    doc.font("Helvetica").fontSize(11).text(spec.headline);
    doc.moveDown(0.15);
    doc.font("Helvetica").fontSize(9.5).text(spec.contactLine);
    doc.moveDown(0.8);

    for (const section of spec.sections) {
      doc.font("Helvetica-Bold").fontSize(12).text(section.heading.toUpperCase());
      doc.moveDown(0.25);
      for (const line of section.lines) {
        doc.font("Helvetica").fontSize(10).text(line, { lineGap: 2 });
        doc.moveDown(0.15);
      }
      doc.moveDown(0.5);
    }

    doc.end();
  });
}

async function buildResumeDocx(spec: SeedResumeSpec): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun({ text: spec.name, bold: true, size: 32 })],
    }),
    new Paragraph({
      children: [new TextRun({ text: spec.headline, size: 22 })],
    }),
    new Paragraph({
      children: [new TextRun({ text: spec.contactLine, size: 19 })],
    }),
  ];

  for (const section of spec.sections) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        children: [new TextRun({ text: section.heading, bold: true, size: 24 })],
      })
    );
    for (const line of section.lines) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: line, size: 20 })],
        })
      );
    }
  }

  const doc = new Document({
    sections: [{ children }],
  });

  return Packer.toBuffer(doc);
}

export async function ensureSeedResumeFiles(): Promise<
  Array<{ spec: SeedResumeSpec; fileName: string; filePath: string; buffer: Buffer }>
> {
  await fs.mkdir(SEED_RESUMES_DIR, { recursive: true });
  const results: Array<{
    spec: SeedResumeSpec;
    fileName: string;
    filePath: string;
    buffer: Buffer;
  }> = [];

  for (const spec of SEED_RESUMES) {
    const fileName = `${spec.slug}.${spec.format}`;
    const filePath = path.join(SEED_RESUMES_DIR, fileName);

    let buffer: Buffer;
    try {
      buffer = await fs.readFile(filePath);
      if (buffer.length < 64) throw new Error("Regenerate");
    } catch {
      buffer =
        spec.format === "pdf"
          ? await buildResumePdf(spec)
          : await buildResumeDocx(spec);
      await fs.writeFile(filePath, buffer);
    }

    results.push({ spec, fileName, filePath, buffer });
  }

  return results;
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  ensureSeedResumeFiles()
    .then((files) => {
      console.log(
        `[Seed Files] Generated ${files.length} sample PDF/DOCX resumes in ${SEED_RESUMES_DIR}`
      );
    })
    .catch((err) => {
      console.error("[Seed Files] Error:", err);
      process.exit(1);
    });
}

