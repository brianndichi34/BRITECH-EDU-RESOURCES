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
    .map(line => /^\s*!\[[^\]]*\]\((?:data:image\/|https:\/\/commons\.wikimedia\.org\/)/.test(line) ? line : line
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
      const labels = cells.map(normalizeSchemeHeader);
      const foundResource = schemeResourceColumnIndex(cells);
      const isHeader = labels.includes("wk") && labels.includes("lsn") && foundResource >= 0;
      if (isHeader) {
        resourceIndex = foundResource;
        remarksIndex = labels.findIndex(cell => /^(?:teacher )?remarks?$/.test(cell));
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
    // Coloured diagram / photo figures pass through untouched: collapsing
    // whitespace or stripping phrases inside a data URI would break it.
    if (/^\s*!\[[^\]]*\]\((?:data:image\/|https:\/\/commons\.wikimedia\.org\/)/.test(line)) return line.trim();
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

export type SchemePreviewTable = {
  before: string;
  headers: string[];
  rows: string[][];
  after: string;
};

const splitTableRow = (line: string) => line.trim().slice(1, -1).split("|").map(cell => cell.trim());
const isTableLine = (line: string) => { const t = line.trim(); return t.startsWith("|") && t.endsWith("|") && t.length > 1; };
const isSeparatorRow = (cells: string[]) => cells.length > 0 && cells.every(cell => /^:?-{3,}:?$/.test(cell));


/** Normalise a scheme header cell: strip HTML/markdown, lowercase words. */
export function normalizeSchemeHeader(cell: string): string {
  return (cell || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/[*_`#]/g, " ")
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Index of the Learning Resources column across header variants:
 * "Learning Resources", "LEARNING RESOURCES", "Learning resources / T/L aids",
 * "Teaching/Learning Resources", "T/L Aids", "Teaching and Learning Aids",
 * "Learning Materials", "Resources". Falls back to column 8 (index 7) in a
 * ten-column scheme when no header matches.
 */
export function schemeResourceColumnIndex(headers: string[]): number {
  const labels = headers.map(normalizeSchemeHeader);
  const exact = labels.findIndex(label =>
    /^(?:learning resources?|t\/l aids?|teaching (?:and )?learning aids?|teaching learning resources?|learning materials?|resources?)$/.test(label));
  if (exact >= 0) return exact;
  const contains = labels.findIndex(label =>
    label.includes("learning resource") || label.includes("t/l") ||
    (label.includes("teaching") && label.includes("learning") && (label.includes("aid") || label.includes("resource") || label.includes("material"))) ||
    label.includes("learning material"));
  if (contains >= 0) return contains;
  return headers.length >= 10 ? 7 : -1;
}

export type SchemeCellSegment = { text: string; bold?: boolean; italic?: boolean; highlight?: boolean; break?: boolean };

/**
 * Split a scheme cell into safe render segments: <br> becomes a break,
 * <strong>/<b> and **markdown** become bold, <em>/<i> italic, every other
 * tag is stripped. Text is returned raw for React text-node rendering, so
 * no literal markup and no HTML injection can reach the preview.
 */
export function parseSchemeCellSegments(cell: string): SchemeCellSegment[] {
  const decoded = (cell || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
  const segments: SchemeCellSegment[] = [];
  const pushText = (text: string, bold: boolean, italic: boolean, highlight = false) => {
    // Highlight (==key point==), bold and italic inside a text run;
    // highlight may wrap bold, e.g. ==**soil erosion** — meaning==.
    const parts = text.split(/(==.+?==|\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean);
    for (const part of parts) {
      if (/^==.+==$/s.test(part)) pushText(part.slice(2, -2), bold, italic, true);
      else if (/^\*\*[^*]+\*\*$/.test(part)) segments.push({ text: part.slice(2, -2), bold: true, italic, highlight: highlight || undefined });
      else if (/^\*[^*]+\*$/.test(part)) segments.push({ text: part.slice(1, -1), bold, italic: true, highlight: highlight || undefined });
      else if (part) segments.push({ text: part, bold: bold || undefined, italic: italic || undefined, highlight: highlight || undefined });
    }
  };
  let bold = false;
  let italic = false;
  for (const token of decoded.split(/(<\/?(?:strong|b|em|i|br)\s*\/?>|<[^>]*>)/gi)) {
    if (!token) continue;
    const tag = /^<\s*(\/?)\s*(strong|b|em|i|br)\b/i.exec(token);
    if (tag) {
      const closing = tag[1] === "/";
      const name = tag[2].toLowerCase();
      if (name === "br") { if (!closing) segments.push({ text: "", break: true }); }
      else if (name === "strong" || name === "b") bold = !closing;
      else italic = !closing;
      continue;
    }
    if (/^<[^>]*>$/.test(token)) continue; // strip unknown tags
    pushText(token, bold, italic);
  }
  return segments;
}

/** Plain text of a scheme cell with all inline HTML/markdown removed. */
export function schemeCellPlainText(cell: string): string {
  return parseSchemeCellSegments(cell).map(segment => segment.break ? " " : segment.text).join("").replace(/\s+/g, " ").trim();
}

/**
 * Parse the first WK/LSN scheme table preserving exact document order.
 * The preview renders these rows itself (instead of a streaming markdown
 * renderer) so merged double-lesson rows can never be reordered,
 * duplicated or overlapped immediately after generation.
 */
export function parseSchemePreview(content: string): SchemePreviewTable | null {
  const lines = (content || "").split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (!isTableLine(lines[i])) continue;
    const headers = splitTableRow(lines[i]);
    const labels = headers.map(cell => cell.replace(/[^a-z0-9]/gi, "").toLowerCase());
    if (!labels.includes("wk") || !labels.includes("lsn")) continue;
    const rows: string[][] = [];
    let j = i + 1;
    for (; j < lines.length && isTableLine(lines[j]); j++) {
      const cells = splitTableRow(lines[j]);
      if (isSeparatorRow(cells)) continue;
      // Realign to header width anchored from BOTH ends: first four and
      // last three columns (Learning Resources, Assessment, Remarks) keep
      // their identity even when a stray pipe inside Objectives/Activities
      // creates extra cells; the surplus merges into Activities.
      let padded: string[];
      if (cells.length > headers.length && headers.length >= 8) {
        const surplus = cells.length - headers.length;
        padded = [
          ...cells.slice(0, 5),
          cells.slice(5, 6 + surplus).join(" | "),
          ...cells.slice(6 + surplus),
        ];
      } else if (cells.length > headers.length) {
        padded = [...cells.slice(0, headers.length - 1), cells.slice(headers.length - 1).join(" | ")];
      } else {
        padded = [...cells, ...Array(Math.max(0, headers.length - cells.length)).fill("")];
      }
      rows.push(padded);
    }
    if (!rows.length) return null;
    return {
      before: lines.slice(0, i).join("\n").trim(),
      headers,
      rows,
      after: lines.slice(j).join("\n").trim(),
    };
  }
  return null;
}

/** Lesson slots in an LSN cell: "3" = 1, "1–2 (Double lesson, 80 min)" = 2. */
export function lessonSlotsInCell(value: string): number {
  const range = /^\s*(\d+)\s*[-\u2013\u2014]\s*(\d+)\b/.exec(value || "");
  if (range) return Math.max(1, Math.abs(Number(range[2]) - Number(range[1])) + 1);
  return /^\s*\d+\b/.test(value || "") ? 1 : 0;
}

/**
 * Count scheme rows, lesson slots, weeks, exact duplicate rows and empty
 * resource cells. Merged double-lesson rows ("1–2 (Double lesson, 80 min)")
 * count as one row covering two lesson slots; repeated topics in
 * different weeks/lessons are progression, not duplicates.
 */
export function schemeRowStats(content: string) {
  const table = parseSchemePreview(content);
  if (!table) return { lessons: 0, rows: 0, weeks: 0, duplicates: 0, emptyResources: 0 };
  const resourceIndex = schemeResourceColumnIndex(table.headers);
  const teachingRows = table.rows.filter(row => /^\d+$/.test((row[0] ?? "").trim()) && lessonSlotsInCell(row[1] ?? "") > 0);
  const weeks = new Set(teachingRows.map(row => row[0].trim()));
  const seen = new Set<string>();
  let duplicates = 0;
  let emptyResources = 0;
  let lessons = 0;
  for (const row of teachingRows) {
    lessons += lessonSlotsInCell(row[1] ?? "");
    const key = row.map(cell => cell.replace(/<br\s*\/?\s*>/gi, " ").replace(/\s+/g, " ").trim().toLowerCase()).join("|");
    if (seen.has(key)) duplicates++;
    seen.add(key);
    const resources = schemeCellPlainText(resourceIndex >= 0 ? row[resourceIndex] ?? "" : "");
    if (!resources) emptyResources++;
  }
  return { lessons, rows: teachingRows.length, weeks: weeks.size, duplicates, emptyResources };
}
