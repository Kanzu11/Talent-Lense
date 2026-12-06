import type { ResumeSection } from "../shared/index.js";

export interface DetectedSection {
  section: ResumeSection;
  lineStart: number; // 1-based inclusive
  lineEnd: number; // 1-based inclusive
  lines: string[];
}

const HEADING_PATTERNS: Array<{ section: ResumeSection; regex: RegExp }> = [
  {
    section: "summary",
    regex:
      /^(professional\s+summary|executive\s+summary|summary|profile|about(\s+me)?|objective)$/i,
  },
  {
    section: "experience",
    regex:
      /^(work\s+experience|professional\s+experience|relevant\s+experience|employment(\s+history)?|work\s+history|experience|career\s+history)$/i,
  },
  {
    section: "projects",
    regex:
      /^(selected\s+projects|key\s+projects|personal\s+projects|technical\s+projects|open[\s-]source(\s+projects)?|projects)$/i,
  },
  {
    section: "skills",
    regex:
      /^(technical\s+skills|core\s+skills|skills(\s*&\s*technologies|\s*&\s*tools)?|technologies|core\s+competencies|tech\s+stack)$/i,
  },
  {
    section: "education",
    regex: /^(education(\s*&\s*training)?|academic\s+background|academics)$/i,
  },
  {
    section: "certifications",
    regex:
      /^(certifications?(\s*&\s*licenses)?|licenses(\s*&\s*certifications)?|awards(\s*&\s*certifications)?|credentials)$/i,
  },
];

export function matchHeadingSection(line: string): ResumeSection | null {
  const cleaned = line
    .trim()
    .replace(/^[-#*=\s]+|[-#*:\s]+$/g, "")
    .trim();

  if (cleaned.length < 3 || cleaned.length > 48) return null;
  // Headings rarely contain sentence punctuation or date ranges
  if (/[.;!?@]/.test(cleaned) || /\b(19|20)\d{2}\b/.test(cleaned)) return null;

  for (const { section, regex } of HEADING_PATTERNS) {
    if (regex.test(cleaned)) {
      return section;
    }
  }
  return null;
}

/**
 * Segments 1-based resume lines into semantic sections without dropping or shifting
 * any line numbers, ensuring citations always map back to exact CV line indices.
 */
export function detectResumeSections(lines: string[]): DetectedSection[] {
  if (lines.length === 0) return [];

  const sections: DetectedSection[] = [];
  let currentSection: ResumeSection = "summary";
  let currentStart = 1;
  let buffer: string[] = [];
  let sawAnyHeading = false;

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const line = lines[i]!;
    const matchedHeading = matchHeadingSection(line);

    if (matchedHeading !== null) {
      sawAnyHeading = true;
      if (buffer.length > 0) {
        sections.push({
          section: currentSection,
          lineStart: currentStart,
          lineEnd: lineNum - 1,
          lines: buffer,
        });
      }
      currentSection = matchedHeading;
      currentStart = lineNum;
      buffer = [line];
    } else {
      buffer.push(line);
    }
  }

  if (buffer.length > 0) {
    sections.push({
      section: sawAnyHeading ? currentSection : "general",
      lineStart: currentStart,
      lineEnd: lines.length,
      lines: buffer,
    });
  }

  return sections;
}

