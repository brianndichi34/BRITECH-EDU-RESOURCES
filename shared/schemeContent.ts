/**
 * Sanitising generated document content.
 *
 * Internal planning instructions/metadata (page-matching guidance, verified
 * contents notes, coverage mode, etc.) are generation inputs. They must never
 * appear in a generated scheme/lesson cell, preview or download. This module
 * is the last line of defence and is applied on the server (generation and
 * PDF export) and in the client (preview, copy, restored drafts).
 */

const INTERNAL_PATTERNS: RegExp[] = [
  /auto-selected textbook pages by sub-strand\s*:[^.;|]*/gi,
  /in every lesson\/week row,?\s*cite[^.;|]*/gi,
  /verified textbook reference data \(internal only\)\s*:[^|]*/gi,
  /use it only to verify printed page ranges[^.;|]*/gi,
  /never guess page numbers[^.;|]*/gi,
  /if no verified match exists[^.;|]*/gi,
  /do not copy this instruction[^.;|]*/gi,
  /never copy page-matching guidance[^.;|]*/gi,
  /learning resources must contain[^.;|]*/gi,
  /use short comma-separated[^.;|]*/gi,
  /do not leave it blank unless[^.;|]*/gi,
  /keep teacher remarks blank/gi,
  /coverage mode\s*:[^.;|]*/gi,
  /automatic term coverage\s*:[^|]*/gi,
  /teacher-supplied reference\s*,?/gi,
  /teacher-supplied page reference\s*,?/gi,
  /none \(no verified contents match\)/gi,
  /no verified contents match/gi,
  /scheme-cited pages?\s*[—-]\s*check your edition/gi,
  /check your edition/gi,
  /page-matching guidance/gi,
  /internal only/gi,
  /signatories:\s*off\s*[—-]\s*change these in profile[^.;|]*/gi,
  /change these in profile[^.;|]*/gi,
  /automatically prepared by britech[^.;|]*/gi,
];

function cleanSegment(value: string): string {
  let text = value;
  for (const pattern of INTERNAL_PATTERNS) text = text.replace(pattern, " ");
  return text
    .replace(/\s+/g, " ")
    .replace(/\s*,\s*\./g, "")
    .replace(/\s*;\s*;/g, ";")
    .replace(/^[\s,;.·—-]+|[\s,;·—-]+$/g, "")
    .trim();
}

/** Clean one Learning Resources cell: concrete resources only, de-duplicated. */
export function cleanLearningResourcesCell(value: string): string {
  const segments = value
    .replace(/<br\s*\/?\s*>/gi, ";")
    .split(/[;\n•]+/)
    .map(cleanSegment)
    .filter(Boolean)
    .filter(segment => !/^(?:learning resources?|resources?|t\/l aids?)$/i.test(segment));
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const segment of segments) {
    const key = segment.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(segment);
  }
  return kept.join("; ");
}

/** Teacher preference: show the reference textbook page automatically. */
export type SanitizeContentOptions = { showTextbookPages?: boolean };

/** Read the preference from generation instructions (default: show pages). */
export function showTextbookPagesFromInstructions(text: string): boolean {
  return !/show reference textbook page automatically\s*:\s*(?:off|no|false)\b/i.test(text || "");
}

/**
 * Remove every textbook page citation (pp. 69–80, p. 12, pages 34–38,
 * required-page lines, "with exact pages where available") while keeping
 * textbook titles and lesson materials. Used when the teacher turns the
 * automatic reference-page selection off, so no page number can reach the
 * scheme preview, downloads, clipboard or saved copies.
 */
export function stripTextbookPageCitations(content: string): string {
  if (!content) return content;
  return content
    .split("\n")
    .filter(line => !/^\s*(?:[-*]\s*)?(?:required page\(s\)|textbook page\(s\)(?:\/reference range)?|reference page)\s*:/i.test(line))
    .map(line => line
      .replace(/\bwith (?:the )?exact pages? where available\b/gi, "")
      .replace(/\band (?:its |the )?required page\(s\)[^.;|]*/gi, "")
      .replace(/\s*\(?\b(?:pp?\.|pages?)\s*\d{1,4}(?:\s*[\u2013\u2014-]\s*\d{1,4})?\)?/gi, "")
      .replace(/\s+,/g, ",")
      .replace(/,\s*;/g, ";")
      .replace(/,\s*\|/g, " |")
      .replace(/;\s*;/g, ";")
      .replace(/[ \t]{2,}/g, " ")
      .trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

const INTERNAL_LINE = /auto-selected textbook pages|verified textbook reference data|page-matching guidance|coverage mode:|automatic term coverage:|do not copy this instruction|in every lesson\/week row,? cite/i;

/** Strip internal instruction/metadata text from generated markdown content. */
export function sanitizeGeneratedContent(content: string, options: SanitizeContentOptions = {}): string {
  if (!content) return content;
  const lines = content.split("\n");
  let resourceIndex = -1;
  let remarksIndex = -1;
  const out = lines.map(line => {
    const trimmed = line.trim();
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const cells = trimmed.slice(1, -1).split("|").map(cell => cell.trim());
      const labels = cells.map(cell => cell.replace(/[^a-z0-9]/gi, "").toLowerCase());
      const isHeader = labels.some(cell => /^(?:tlaids?|teaching(?:and)?learningaids?|learningresources?)$/.test(cell));
      if (isHeader) {
        resourceIndex = labels.findIndex(cell => /^(?:tlaids?|teaching(?:and)?learningaids?|learningresources?)$/.test(cell));
        remarksIndex = labels.findIndex(cell => /^(?:teacher)?remarks?$/.test(cell));
        return line;
      }
      if (cells.every(cell => /^:?-{3,}:?$/.test(cell))) return line;
      const cleaned = cells.map((cell, index) => {
        if (index === resourceIndex) return cleanLearningResourcesCell(cell);
        if (index === remarksIndex) return cell;
        let text = cell;
        for (const pattern of INTERNAL_PATTERNS) text = text.replace(pattern, " ");
        return text.replace(/\s+/g, " ").replace(/\s*,\s*\./g, "").trim();
      });
      return "| " + cleaned.join(" | ") + " |";
    }
    resourceIndex = -1;
    remarksIndex = -1;
    if (INTERNAL_LINE.test(line)) return "";
    let text = line;
    for (const pattern of INTERNAL_PATTERNS) text = text.replace(pattern, " ");
    return text.replace(/[ \t]{2,}/g, " ").replace(/\s*,\s*\./g, ".").trimEnd();
  });
  const cleaned = out.join("\n").replace(/\n{3,}/g, "\n\n");
  return options.showTextbookPages === false ? stripTextbookPageCitations(cleaned) : cleaned;
}

export type SchemeCompletenessItem = { label: string; passed: boolean; optional?: boolean };

/**
 * Completeness detection that understands the actual ten-column scheme:
 * OBJECTIVES = specific learning outcomes, ACTIVITIES = learner experiences,
 * KEY INQUIRY Q. = key inquiry questions, REMARKS = teacher remarks
 * (intentionally blank, so optional rather than missing).
 */
export function schemeCompleteness(content: string): SchemeCompletenessItem[] {
  const text = content.toLowerCase();
  const hasTable = /\|\s*wk\s*\|/.test(text) && /\|\s*remarks\s*\|/.test(text);
  return [
    { label: "Teacher remarks (optional — completed after teaching)", passed: hasTable || /teacher\s+remarks?|\|\s*remarks\s*\|/.test(text), optional: true },
    { label: "Teacher reflection", passed: /teacher\s+reflection|end-of-term reflection|reflection\s*:/.test(text) },
    { label: "Specific learning outcomes", passed: /specific learning outcome|learning outcomes|by the end of the lesson, the learner should be able to|\|\s*objectives\s*\|/.test(text) },
    { label: "Key inquiry questions", passed: /key inquiry q|inquiry question/.test(text) },
    { label: "Learner experiences", passed: /learning experiences|learner activities|\|\s*activities\s*\|/.test(text) },
    { label: "Assessment evidence", passed: /assessment/.test(text) },
    { label: "Core competencies", passed: /core competencies|competencies\s*:/.test(text) },
    { label: "PCIs and values", passed: /pcis?\s*(?:and|&)?\s*values|pertinent and contemporary/.test(text) },
    { label: "Learning resources", passed: /learning resources|t\/l aids|teaching (?:and )?learning aids/.test(text) },
  ];
}

/** Count teaching lesson rows, weeks, duplicate rows and empty resource cells. */
export function schemeRowStats(content: string) {
  let resourceIndex = 7;
  const rows: string[][] = [];
  for (const rawLine of content.split("\n")) {
    const line = rawLine.trim();
    if (!line.startsWith("|") || !line.endsWith("|")) continue;
    const cells = line.slice(1, -1).split("|").map(cell => cell.trim());
    const labels = cells.map(cell => cell.replace(/[^a-z0-9]/gi, "").toLowerCase());
    const found = labels.findIndex(cell => /^(?:tlaids?|teaching(?:and)?learningaids?|learningresources?)$/.test(cell));
    if (found >= 0) { resourceIndex = found; continue; }
    if (/^\d+$/.test(cells[0] ?? "") && /^\d+$/.test(cells[1] ?? "")) rows.push(cells);
  }
  const weeks = new Set(rows.map(row => row[0]));
  const seen = new Map<string, number>();
  let duplicates = 0;
  let emptyResources = 0;
  for (const row of rows) {
    const key = row.slice(2, 6).join("|").toLowerCase();
    if (seen.has(key)) duplicates++;
    seen.set(key, 1);
    if (!(row[resourceIndex] || "").trim()) emptyResources++;
  }
  return { lessons: rows.length, weeks: weeks.size, duplicates, emptyResources };
}
