/**
 * BRITECH uploaded-notes helpers (pure, shared client/server).
 *
 * An uploaded document can be served in two modes:
 *  - "original": the teacher's content, cleaned of other publishers'
 *    branding/contacts and wrapped in the BY BRITECH cover/footer.
 *  - "modified": the same content, plus normalised strand headings,
 *    highlighted definitions, labelled diagrams + real photos,
 *    key words and exam tips.
 *
 * Nothing here invents curriculum content: modified mode only
 * reformats and illustrates what was uploaded.
 */
import { visualFigures, visualFiguresMarkdown } from "./visualLearning";

export type NotesMode = "original" | "modified";

export type PreviewSettings = {
  /** Percentage of the document shown before the lock notice (1-100). */
  previewPercent: number;
  lockMessage: string;
  /** Admins always see the full document, ignoring previewPercent. */
  adminFullPreview: boolean;
  defaultNotesMode: NotesMode;
};

export const DEFAULT_LOCK_MESSAGE =
  "This is a preview. Download or unlock the full notes to read the rest.";

export const DEFAULT_PREVIEW_SETTINGS: PreviewSettings = {
  previewPercent: 75,
  lockMessage: DEFAULT_LOCK_MESSAGE,
  adminFullPreview: true,
  defaultNotesMode: "modified",
};

export function normalizePreviewSettings(
  input?: Partial<PreviewSettings> | Record<string, unknown> | null
): PreviewSettings {
  const raw = (input ?? {}) as Record<string, unknown>;
  const percent = Number(raw.previewPercent);
  const lockMessage =
    typeof raw.lockMessage === "string" ? raw.lockMessage.trim() : "";
  const admin = raw.adminFullPreview;
  return {
    previewPercent: Number.isFinite(percent)
      ? Math.min(100, Math.max(1, Math.round(percent)))
      : DEFAULT_PREVIEW_SETTINGS.previewPercent,
    lockMessage: lockMessage || DEFAULT_LOCK_MESSAGE,
    adminFullPreview:
      admin === undefined
        ? DEFAULT_PREVIEW_SETTINGS.adminFullPreview
        : admin === true || admin === "true",
    defaultNotesMode:
      raw.defaultNotesMode === "original" ? "original" : "modified",
  };
}

/* ------------------------------------------------------------------ */
/* Grades, levels and subjects                                         */
/* ------------------------------------------------------------------ */

export const UPLOADED_NOTES_GRADES = [
  "PP1",
  "PP2",
  ...Array.from({ length: 12 }, (_, i) => `Grade ${i + 1}`),
] as const;

const GRADE_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
};

/**
 * Normalise a grade label to "PP1" | "PP2" | "Grade 1".."Grade 12".
 * Accepts G7, gr.7, class 7, std 7, grade seven, pre-primary 1 and
 * old-system Form 1-3 (mapped to Grade 10-12). Returns null when the
 * value is not a recognisable CBE grade.
 */
export function normalizeGrade(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value)
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
  if (!text) return null;

  const pp = text.match(/\b(?:pp|pre ?primary|preprimary)\s*\.?\s*([12])\b/);
  if (pp) return `PP${pp[1]}`;
  if (/\bpp1\b/.test(text)) return "PP1";
  if (/\bpp2\b/.test(text)) return "PP2";

  const wordGrade = text.match(
    /\b(?:grade|class|std|standard|g|gr)\s*\.?\s*(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/
  );
  if (wordGrade) return `Grade ${GRADE_WORDS[wordGrade[1]]}`;

  const numeric = text.match(
    /\b(?:grade|class|std|standard|gr|g)\s*\.?\s*(1[0-2]|[1-9])\b/
  );
  if (numeric) return `Grade ${Number(numeric[1])}`;

  // Old 8-4-4 secondary forms map onto Senior Secondary grades.
  const form = text.match(/\bform\s*\.?\s*([1-3])\b/);
  if (form) return `Grade ${9 + Number(form[1])}`;

  const bare = text.match(/^(1[0-2]|[1-9])$/);
  if (bare) return `Grade ${Number(bare[1])}`;
  return null;
}

export function gradesMatch(a: unknown, b: unknown): boolean {
  const left = normalizeGrade(a);
  const right = normalizeGrade(b);
  return left !== null && left === right;
}

export type NotesLevel =
  "Pre-Primary" | "Primary" | "Junior Secondary" | "Senior Secondary";

export function levelForGrade(grade: unknown): NotesLevel | null {
  const normalized = normalizeGrade(grade);
  if (!normalized) return null;
  if (normalized === "PP1" || normalized === "PP2") return "Pre-Primary";
  const n = Number(normalized.replace("Grade ", ""));
  if (n <= 6) return "Primary";
  if (n <= 9) return "Junior Secondary";
  return "Senior Secondary";
}

export function normalizeLevel(value: unknown): NotesLevel | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim().toLowerCase();
  if (/pre[-\s]?primary|early years|pp[12]/.test(text)) return "Pre-Primary";
  if (/junior/.test(text)) return "Junior Secondary";
  if (/senior/.test(text)) return "Senior Secondary";
  if (/primary|lower primary|upper primary/.test(text)) return "Primary";
  return levelForGrade(value);
}

/** Canonical Kenya CBE learning areas -> accepted aliases. */
export const SUBJECT_ALIASES: Record<string, string[]> = {
  Mathematics: [
    "maths",
    "math",
    "mathematical activities",
    "core mathematics",
    "essential mathematics",
  ],
  English: ["english activities", "english language"],
  "Literature in English": ["literature"],
  Kiswahili: [
    "kiswahili activities",
    "lugha ya kiswahili",
    "shughuli za kiswahili",
  ],
  "Fasihi ya Kiswahili": ["fasihi"],
  "Integrated Science": ["integrated sci", "int science"],
  "Science and Technology": ["science & technology", "science technology"],
  Science: ["general science"],
  "Agriculture & Nutrition": [
    "agriculture and nutrition",
    "agriculture nutrition",
    "agri nutrition",
  ],
  Agriculture: ["agric", "agricultural education"],
  "Social Studies": ["social study", "sst"],
  "Christian Religious Education": ["cre", "christian religious studies"],
  "Islamic Religious Education": ["ire", "islamic religious studies"],
  "Hindu Religious Education": ["hre", "hindu religious studies"],
  "Religious Education": ["religious studies"],
  "Creative Arts and Sports": [
    "creative arts & sports",
    "creative arts",
    "creative activities",
    "cas",
  ],
  "Pre-Technical Studies": [
    "pre technical studies",
    "pre-technical",
    "pretechnical studies",
    "pts",
  ],
  "Business Studies": ["business study", "bst"],
  "Computer Studies": [
    "ict",
    "information communication technology",
    "computer study",
  ],
  "Computer Science": ["comp science"],
  "Home Science": ["home science studies"],
  "Food and Nutrition": ["food & nutrition", "nutrition and dietetics"],
  Biology: ["bio"],
  Chemistry: ["chem"],
  Physics: ["phy"],
  Geography: ["geo"],
  "History and Citizenship": ["history & citizenship"],
  History: ["hist"],
  "Environmental Activities": ["environmental activity"],
  "Indigenous Language": ["indigenous languages"],
  Arabic: [],
  French: [],
  German: [],
  Mandarin: ["mandarin chinese", "chinese"],
  Music: ["music and dance"],
  "Art and Design": ["fine art", "fine arts", "visual arts"],
  "Performing Arts": ["theatre and film", "theatre arts"],
  "Physical Education": [
    "pe",
    "sports science",
    "physical education and sports",
  ],
  "Community Service Learning": ["community service", "csl"],
  "Life Skills Education": ["life skills"],
  "General Studies": [],
  Aviation: ["aviation technology"],
  "Building Construction": ["building technology"],
  Woodwork: [],
  Metalwork: [],
  "Power Mechanics": ["mechanics"],
  Electricity: ["electrical technology"],
  "Media Technology": [],
  "Marine and Fisheries": ["fisheries"],
};

export const UPLOADED_NOTES_SUBJECTS = Object.keys(SUBJECT_ALIASES);
export const CBE_SUBJECTS = UPLOADED_NOTES_SUBJECTS;

const normalizeLabel = (value: string) =>
  value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

const ALIAS_TO_SUBJECT = new Map<string, string>();
for (const [canonical, aliases] of Object.entries(SUBJECT_ALIASES)) {
  ALIAS_TO_SUBJECT.set(normalizeLabel(canonical), canonical);
  for (const alias of aliases)
    ALIAS_TO_SUBJECT.set(normalizeLabel(alias), canonical);
}

/**
 * Normalise a subject/learning-area label to its canonical CBE name.
 * Also finds the subject inside a longer label such as
 * "Grade 7 Agriculture Notes Term 1". Returns null when unknown.
 */
export function normalizeSubject(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const label = normalizeLabel(String(value));
  if (!label) return null;
  const exact = ALIAS_TO_SUBJECT.get(label);
  if (exact) return exact;
  // Longest alias contained in the label wins, so
  // "agriculture and nutrition" beats "agriculture".
  let best: { subject: string; length: number } | null = null;
  for (const [alias, subject] of ALIAS_TO_SUBJECT) {
    if (alias.length < 3) continue;
    if (
      ` ${label} `.includes(` ${alias} `) &&
      (!best || alias.length > best.length)
    ) {
      best = { subject, length: alias.length };
    }
  }
  return best?.subject ?? null;
}

/** Subject families that are the same learning area under two names. */
const SUBJECT_FAMILY_GROUPS: string[][] = [
  ["Agriculture", "Agriculture & Nutrition"],
  ["History", "History and Citizenship"],
  ["Creative Arts and Sports"],
  ["Home Science", "Food and Nutrition"],
];

export function subjectsMatch(a: unknown, b: unknown): boolean {
  const left = normalizeSubject(a);
  const right = normalizeSubject(b);
  if (!left || !right) return false;
  if (left === right) return true;
  return SUBJECT_FAMILY_GROUPS.some(
    group => group.includes(left) && group.includes(right)
  );
}

/* ------------------------------------------------------------------ */
/* Metadata detection from filename + content                          */
/* ------------------------------------------------------------------ */

export type DetectedNotesMetadata = {
  /** "PP1" | "PP2" | "Grade 1".."Grade 12", or "" when not detected. */
  grade: string;
  /** School level label, or "" when not detected. */
  level: string;
  /** Canonical CBE subject, or "" when not detected. */
  subject: string;
  /** "Term 1" | "Term 2" | "Term 3", or "" when not detected. */
  term: string;
  /** 0-1; higher when grade/subject/term were found confidently. */
  confidence: number;
};

const countOccurrences = (haystack: string, needle: string) => {
  if (!needle) return 0;
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
};

function detectSubject(
  filenameLabel: string,
  headLabel: string,
  bodyLabel: string
): { subject: string | null; strong: boolean } {
  let best: { subject: string; score: number } | null = null;
  for (const [alias, subject] of ALIAS_TO_SUBJECT) {
    if (alias.length < 2) continue;
    const needle = ` ${alias} `;
    let score = 0;
    if (` ${filenameLabel} `.includes(needle)) score += 60 + alias.length;
    if (` ${headLabel} `.includes(needle)) score += 35 + alias.length;
    score += Math.min(4, countOccurrences(` ${bodyLabel} `, needle)) * 3;
    if (score > 0 && (!best || score > best.score)) best = { subject, score };
  }
  if (!best || best.score < 9) return { subject: null, strong: false };
  return { subject: best.subject, strong: best.score >= 35 };
}

function detectGrade(
  filename: string,
  head: string,
  body: string
): { grade: string | null; strong: boolean } {
  const patterns: Array<{
    re: RegExp;
    toGrade: (m: RegExpMatchArray) => string | null;
  }> = [
    {
      re: /(?<![A-Za-z0-9])(?:pp|pre[-\s]?primary)\s*\.?\s*([12])(?![0-9])/gi,
      toGrade: m => `PP${m[1]}`,
    },
    {
      re: /(?<![A-Za-z0-9])(?:grade|class|std|standard|gr|g)\s*\.?\s*(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?![A-Za-z])/gi,
      toGrade: m => `Grade ${GRADE_WORDS[m[1].toLowerCase()]}`,
    },
    {
      re: /(?<![A-Za-z0-9])(?:grade|class|std|standard|gr|g)\s*[-_.]?\s*(1[0-2]|[1-9])(?![0-9])/gi,
      toGrade: m => `Grade ${Number(m[1])}`,
    },
    {
      re: /(?<![A-Za-z0-9])form\s*[-_.]?\s*([1-3])(?![0-9])/gi,
      toGrade: m => `Grade ${9 + Number(m[1])}`,
    },
  ];
  const scores = new Map<string, number>();
  const add = (text: string, weight: number, cap: number) => {
    for (const { re, toGrade } of patterns) {
      const seen = new Map<string, number>();
      for (const match of text.matchAll(re)) {
        const grade = toGrade(match);
        if (grade) seen.set(grade, Math.min(cap, (seen.get(grade) ?? 0) + 1));
      }
      for (const [grade, hits] of seen)
        scores.set(grade, (scores.get(grade) ?? 0) + hits * weight);
    }
  };
  add(filename, 60, 1);
  add(head, 35, 2);
  add(body, 4, 3);
  let best: { grade: string; score: number } | null = null;
  for (const [grade, score] of scores) {
    if (!best || score > best.score) best = { grade, score };
  }
  if (!best || best.score < 8) return { grade: null, strong: false };
  return { grade: best.grade, strong: best.score >= 35 };
}

function detectTerm(
  filename: string,
  head: string,
  body: string
): { term: string | null; strong: boolean } {
  const scores = new Map<number, number>();
  const add = (text: string, weight: number) => {
    const patterns: Array<[RegExp, (m: RegExpMatchArray) => number]> = [
      [/(?<![A-Za-z0-9])term\s*[-_.]?\s*([123])(?![0-9])/gi, m => Number(m[1])],
      [/\bterm\s+(one|two|three)\b/gi, m => GRADE_WORDS[m[1].toLowerCase()]],
      [
        /\b(first|second|third)\s+term\b/gi,
        m =>
          ({ first: 1, second: 2, third: 3 })[
            m[1].toLowerCase() as "first" | "second" | "third"
          ],
      ],
      [/(?:^|[-_\s])t([123])(?:$|[-_\s.])/gi, m => Number(m[1])],
    ];
    for (const [re, toTerm] of patterns) {
      for (const match of text.matchAll(re)) {
        const term = toTerm(match);
        if (term >= 1 && term <= 3)
          scores.set(term, (scores.get(term) ?? 0) + weight);
      }
    }
  };
  add(filename, 60);
  add(head, 35);
  add(body, 4);
  let best: { term: number; score: number } | null = null;
  for (const [term, score] of scores) {
    if (!best || score > best.score) best = { term, score };
  }
  if (!best || best.score < 8) return { term: null, strong: false };
  return { term: `Term ${best.term}`, strong: best.score >= 35 };
}

/**
 * Detect grade, level, subject and term from a filename and/or the
 * document content. Filename and title lines outweigh body mentions,
 * so a passing reference to another grade/subject does not win.
 */
export function detectNotesMetadata(
  filename = "",
  content = ""
): DetectedNotesMetadata {
  const name = String(filename ?? "");
  const text = String(content ?? "");
  const head = text.split(/\r?\n/).slice(0, 40).join("\n");
  const bodySample = text.slice(0, 20000);

  const gradeResult = detectGrade(name, head, bodySample);
  const subjectResult = detectSubject(
    normalizeLabel(name),
    normalizeLabel(head),
    normalizeLabel(bodySample)
  );
  const termResult = detectTerm(name, head, bodySample);

  let level = levelForGrade(gradeResult.grade);
  if (!level) {
    level = normalizeLevel(`${name} ${head}`);
  }

  let confidence = 0;
  if (gradeResult.grade) confidence += gradeResult.strong ? 0.34 : 0.2;
  if (subjectResult.subject) confidence += subjectResult.strong ? 0.38 : 0.22;
  if (termResult.term) confidence += termResult.strong ? 0.16 : 0.09;
  if (level) confidence += 0.08;
  confidence = Math.round(Math.min(0.98, confidence) * 100) / 100;

  return {
    grade: gradeResult.grade ?? "",
    level: level ?? "",
    subject: subjectResult.subject ?? "",
    term: termResult.term ?? "",
    confidence,
  };
}

/* ------------------------------------------------------------------ */
/* Removing other publishers' branding                                 */
/* ------------------------------------------------------------------ */

/** Known publisher/brand tokens replaced with BRITECH in headings. */
const PUBLISHER_BRANDS = [
  "Kenya Literature Bureau",
  "East African Educational Publishers",
  "Jomo Kenyatta Foundation",
  "Oxford University Press",
  "Top Scholar",
  "Smart Minds",
  "Mountain Top",
  "StoryMoja",
  "Hummingbird",
  "Longhorn",
  "Spotlight",
  "Queenex",
  "Doritex",
  "Macmillan",
  "Cambridge",
  "Pearson",
  "Mentor",
  "Moran",
  "Phoenix",
  "Elimu",
  "Evans",
  "KLB",
  "EAEP",
  "JKF",
];
const BRAND_RE = new RegExp(
  `\\b(?:${PUBLISHER_BRANDS.map(b => b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`,
  "gi"
);

const BRITECH_DOMAIN = "schemes.briantech.eu.cc";
const DOMAIN_PLACEHOLDER = "\u0001BRITECH-DOMAIN\u0001";

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>()[\]]+/gi;
const BARE_DOMAIN_RE =
  /\b[a-z0-9][a-z0-9-]*\.(?:co\.ke|ac\.ke|or\.ke|com|org|net|info|biz|eu\.cc)(?:\/[^\s<>()[\]]*)?/gi;
// Kenyan mobiles (07xx/01xx, +254...) and grouped international numbers.
const PHONE_RE =
  /(?:\+?254[\s-]?|0)[17](?:[\s-]?\d){8}\b|\+\d{1,3}(?:[\s-]\d{3,4}){2,3}\b/g;

/** Lines/segments that are promotion or contact details, not teaching. */
const PROMO_RE =
  /\b(?:whats\s?app|soft\s?cop(?:y|ies)|publisher|published by|publishing|visit our website|our website|order (?:materials|notes|books|copies|now|today)|for more (?:materials|notes|books|resources)|get more (?:materials|notes|books)|download more|call (?:us|now|today)|text us|sms us|contact us|reach us|inbox (?:us|me)|dm (?:us|me)|all rights reserved|copyright|©|available (?:at|from|in bookshops)|bookshops?|price\s*[:=]?\s*(?:ksh|kes)|ksh\.?\s*\d|paybill|till number|lipa na m-?pesa|send money)\b/i;

const BYLINE_RE =
  /^\s*(?:prepared|compiled|written|produced|edited|authored)\s+by\b.{0,80}$/i;

function removeContacts(segment: string): string {
  return segment
    .split(BRITECH_DOMAIN)
    .join(DOMAIN_PLACEHOLDER)
    .replace(EMAIL_RE, " ")
    .replace(URL_RE, " ")
    .replace(BARE_DOMAIN_RE, " ")
    .replace(PHONE_RE, " ")
    .replace(/\bwhats\s?app\b\s*(?:number|no\.?|line)?\s*[:\-]?\s*/gi, " ")
    .replace(
      /\b(?:call|text|sms|tel|telephone|phone|mobile|contact)\s*(?:us|me)?\s*[:\-]\s*/gi,
      " "
    )
    .split(DOMAIN_PLACEHOLDER)
    .join(BRITECH_DOMAIN)
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/^[\s|•·\-–—:;,]+|[\s|•·\-–—:;,]+$/g, "")
    .trim();
}

function isHeadingLine(line: string): boolean {
  const trimmed = line.trim();
  if (/^#{1,6}\s+/.test(trimmed)) return true;
  if (trimmed.length < 4 || trimmed.length > 110) return false;
  const letters = trimmed.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 4 && letters === letters.toUpperCase()) return true;
  return (
    /\b(?:notes|complete|revision|strand|term\s*[123])\b/i.test(trimmed) &&
    !/[.!?]$/.test(trimmed)
  );
}

function cleanLine(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed) return "";
  const isBritech = /\bbritech\b/i.test(trimmed);

  // Standalone page markers from the source document.
  if (/^(?:page\s*)?\d{1,4}(?:\s*(?:of|\/)\s*\d{1,4})?$/i.test(trimmed))
    return null;

  // Split on common header/footer separators and keep only the
  // educational segments ("Photosynthesis | WhatsApp 0712..." keeps
  // the topic; a pure promo line disappears entirely).
  const segments = trimmed.split(/\s*[|•·]\s*/).filter(Boolean);
  const kept: string[] = [];
  for (const segment of segments) {
    const segmentIsBritech = /\bbritech\b/i.test(segment);
    if (
      !segmentIsBritech &&
      (PROMO_RE.test(segment) || BYLINE_RE.test(segment))
    )
      continue;
    const cleaned = removeContacts(segment);
    if (!cleaned) continue;
    if (!segmentIsBritech && PROMO_RE.test(cleaned)) continue;
    // A segment that was only a phone/email/url leaves nothing useful.
    if (cleaned.replace(/[^A-Za-z]/g, "").length < 2 && !/^\d/.test(cleaned))
      continue;
    kept.push(cleaned);
  }
  if (kept.length === 0) return null;

  let result = kept.join(" | ");
  // Preserve markdown heading markers / list bullets lost in trimming.
  const prefix = line.match(/^\s*(#{1,6}\s+|[-*+]\s+|\d+[.)]\s+)/)?.[1] ?? "";
  if (prefix && !result.startsWith(prefix.trim()))
    result = prefix + result.replace(/^#{1,6}\s+/, "");

  // Replace other publishers' brand tokens in headings with BRITECH.
  if (!isBritech && isHeadingLine(line) && BRAND_RE.test(result)) {
    result = result
      .replace(BRAND_RE, "BRITECH")
      .replace(/\bBRITECH(?:\s+BRITECH)+\b/g, "BRITECH")
      .replace(/\bBRITECH\s+(?:publishers?|publishing)\b/gi, "BRITECH");
  }
  BRAND_RE.lastIndex = 0;
  return result;
}

/**
 * Remove other publishers' branding, promotion and contact details
 * (phone numbers, WhatsApp, URLs, emails, "order materials" lines,
 * publisher names in headings) while keeping the educational content.
 * BRITECH branding and schemes.briantech.eu.cc are always kept.
 */
export function stripPublisherBranding(text: string): string {
  const lines = String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n");
  const out: string[] = [];
  for (const line of lines) {
    // Markdown images (diagrams/photos/logo) are content, not contacts.
    if (/^\s*!\[[^\]]*\]\([^)]*\)\s*$/.test(line)) {
      out.push(line.trim());
      continue;
    }
    const cleaned = cleanLine(line);
    if (cleaned !== null) out.push(cleaned);
  }
  return out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/* ------------------------------------------------------------------ */
/* BY BRITECH cover / footer                                           */
/* ------------------------------------------------------------------ */

export type UploadedNotesInput = {
  content: string;
  grade?: string | null;
  subject?: string | null;
  term?: string | null;
  level?: string | null;
  title?: string | null;
  filename?: string | null;
};

type ResolvedMeta = {
  grade: string;
  subject: string;
  term: string;
  level: string;
  title: string;
};

function resolveMeta(input: UploadedNotesInput): ResolvedMeta {
  const detected = detectNotesMetadata(
    input.filename ?? input.title ?? "",
    input.content ?? ""
  );
  const grade = normalizeGrade(input.grade) ?? detected.grade ?? "";
  const subject =
    normalizeSubject(input.subject) ??
    detected.subject ??
    (input.subject?.trim() || "");
  const termMatch = String(input.term ?? "").match(/([123])/);
  const term = termMatch ? `Term ${termMatch[1]}` : (detected.term ?? "");
  const level =
    normalizeLevel(input.level) ?? levelForGrade(grade) ?? detected.level ?? "";
  return {
    grade,
    subject,
    term,
    level: level ?? "",
    title: (input.title ?? "").trim(),
  };
}

/** Drop an existing BRITECH cover/footer so rebranding is idempotent. */
function stripExistingBritechCover(content: string): string {
  let text = content.trim();
  if (/^#\s+COMPLETE NOTES\s*[—-]\s*BY BRITECH/i.test(text)) {
    const divider = text.indexOf("\n---");
    if (divider !== -1) text = text.slice(divider + 4).trim();
  }
  text = text.replace(/\n*---\s*\n+_BY BRITECH[^_]*_\s*$/i, "").trim();
  text = text.replace(/\n+_BY BRITECH[^_]*_\s*$/i, "").trim();
  return text;
}

function wrapBritech(body: string, meta: ResolvedMeta): string {
  const levelGrade = [meta.level, meta.grade]
    .filter(Boolean)
    .join(" ")
    .toUpperCase();
  const lines = [
    "# COMPLETE NOTES — BY BRITECH",
    "## COMPETENCE BASED CURRICULUM",
  ];
  if (levelGrade) lines.push(`### ${levelGrade}`);
  if (meta.subject) lines.push(`### ${meta.subject.toUpperCase()}`);
  lines.push("### COMPLETE RATIONALISED NOTES");
  const subtitle = [meta.grade, meta.subject, meta.term]
    .filter(Boolean)
    .join(" · ");
  if (subtitle) lines.push(`## ${subtitle.toUpperCase()}`);
  lines.push(
    "",
    "![BRITECH badge](/brand/britech-logo.png)",
    "",
    "**BY BRITECH**"
  );
  if (meta.title && normalizeLabel(meta.title) !== normalizeLabel(subtitle)) {
    lines.push("", `**${meta.title}**`);
  }
  lines.push(
    "",
    "---",
    "",
    body.trim(),
    "",
    "---",
    "",
    `_BY BRITECH · ${BRITECH_DOMAIN}_`,
    ""
  );
  return lines.join("\n");
}

/**
 * Original mode: the uploaded content otherwise unchanged, cleaned of
 * other publishers' branding/contacts and wrapped in the BY BRITECH
 * cover and footer. Missing grade/subject/term/level are detected
 * from the title/filename/content.
 */
export function rebrandUploadedNotes(input: UploadedNotesInput): string {
  const meta = resolveMeta(input);
  const cleaned = stripPublisherBranding(
    stripExistingBritechCover(String(input.content ?? ""))
  );
  return wrapBritech(cleaned, meta);
}

/* ------------------------------------------------------------------ */
/* Modified mode: headings, highlights, figures, key words, tips       */
/* ------------------------------------------------------------------ */

const titleCase = (value: string) =>
  value.toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase());

type HeadingInfo = {
  index: number;
  topic: string;
  kind: "strand" | "sub-strand" | "topic";
};

function normalizeHeadings(lines: string[]): {
  lines: string[];
  headings: HeadingInfo[];
} {
  const out: string[] = [];
  const headings: HeadingInfo[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    let match: RegExpMatchArray | null;

    if (
      (match = line.match(
        /^#{0,6}\s*strand\s*(\d+)\s*[:\-–—.]?\s*(.+?)\.?$/i
      )) &&
      match[2].length > 1
    ) {
      const topic = titleCase(match[2].trim());
      headings.push({ index: out.length, topic, kind: "strand" });
      out.push(`## STRAND ${match[1]}: ${topic.toUpperCase()}`);
    } else if (
      (match = line.match(
        /^#{0,6}\s*sub[-\s]?strand\s*([\d.]+)?\s*[:\-–—.]?\s*(.+?)\.?$/i
      )) &&
      match[2].length > 1
    ) {
      const topic = titleCase(match[2].trim());
      headings.push({ index: out.length, topic, kind: "sub-strand" });
      out.push(`### SUB-STRAND${match[1] ? ` ${match[1]}` : ""}: ${topic}`);
    } else if ((match = line.match(/^#{1,6}\s+(.+)$/))) {
      const topic = match[1].replace(/\*\*/g, "").trim();
      // Cover-like headings inside the upload are not topics.
      if (
        !/complete notes|competence based|complete rationalised|by britech/i.test(
          topic
        )
      ) {
        headings.push({ index: out.length, topic, kind: "topic" });
      }
      out.push(raw);
    } else if (
      (match = line.match(
        /^(\d+\.\d+)\s+([A-Z][A-Za-z0-9 ,/&()'’-]{2,70})$/
      )) &&
      !/[.!?]$/.test(line)
    ) {
      const topic = titleCase(match[2].trim());
      headings.push({ index: out.length, topic, kind: "sub-strand" });
      out.push(`### ${match[1]} ${topic}`);
    } else if (
      line.length >= 4 &&
      line.length <= 80 &&
      /^[A-Z0-9 ,/&()'’-]+$/.test(line) &&
      /[A-Z]{3,}/.test(line) &&
      !/^(?:note|remember|example|activity|assignment|question)/i.test(line)
    ) {
      const topic = titleCase(line.replace(/\.$/, ""));
      headings.push({ index: out.length, topic, kind: "topic" });
      out.push(`### ${topic}`);
    } else {
      out.push(raw);
    }
  }
  return { lines: out, headings };
}

type DefinedTerm = { term: string; definition: string };

const NON_TERM_STARTS =
  /^(?:this|it|the|a|an|there|they|he|she|we|you|i|that|these|those|what|when|where|which|who|how|why|note|remember|example)\b/i;

function definitionFromLine(line: string): DefinedTerm | null {
  const trimmed = line.trim().replace(/^[-*+]\s+/, "");
  let match = trimmed.match(
    /^\*\*([^*]{2,60})\*\*\s*(?:[-–—:]|is|are|means|refers to)\s+(.{8,220})$/i
  );
  if (match) return { term: match[1].trim(), definition: match[2].trim() };
  match = trimmed.match(
    /^([A-Z][A-Za-z0-9 /&()'’-]{1,50}?)\s+(?:is|are|means|refers to)\s+(.{8,220})$/
  );
  if (
    match &&
    !NON_TERM_STARTS.test(match[1]) &&
    match[1].trim().split(/\s+/).length <= 6
  ) {
    return { term: match[1].trim(), definition: match[2].trim() };
  }
  return null;
}

function collectDefinedTerms(lines: string[]): DefinedTerm[] {
  const seen = new Set<string>();
  const terms: DefinedTerm[] = [];
  for (const line of lines) {
    const found = definitionFromLine(line);
    if (!found) continue;
    const key = found.term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    terms.push(found);
    if (terms.length >= 15) break;
  }
  return terms;
}

/** Highlight definitions and key points with ==...==, sparingly. */
function highlightKeyPoints(lines: string[], maxHighlights = 25): string[] {
  let highlighted = 0;
  return lines.map(line => {
    if (highlighted >= maxHighlights) return line;
    const trimmed = line.trim();
    if (
      !trimmed ||
      trimmed.startsWith("#") ||
      trimmed.startsWith("!") ||
      trimmed.includes("==")
    )
      return line;
    if (trimmed.endsWith("?")) return line;

    const keyPoint = line.match(
      /^(\s*(?:[-*+]\s*)?(?:\*\*)?(?:key point|remember|note|important)(?:\*\*)?\s*[:\-–—]\s*)(.+)$/i
    );
    if (keyPoint && keyPoint[2].length <= 220) {
      highlighted += 1;
      return `${keyPoint[1]}==${keyPoint[2].trim()}==`;
    }
    if (
      definitionFromLine(line) &&
      trimmed.replace(/^[-*+]\s+/, "").length <= 220
    ) {
      highlighted += 1;
      const bullet = line.match(/^(\s*[-*+]\s+)/)?.[1] ?? "";
      return `${bullet}==${trimmed.replace(/^[-*+]\s+/, "")}==`;
    }
    return line;
  });
}

function sectionKeyTerms(lines: string[], headingIndex: number): string[] {
  const terms: string[] = [];
  for (
    let i = headingIndex + 1;
    i < Math.min(lines.length, headingIndex + 40);
    i += 1
  ) {
    if (/^#{1,6}\s+/.test(lines[i])) break;
    const found = definitionFromLine(lines[i]);
    if (found && !terms.includes(found.term)) terms.push(found.term);
    if (terms.length >= 5) break;
  }
  return terms;
}

const MAX_FIGURES = 10;

function insertFigures(
  lines: string[],
  headings: HeadingInfo[],
  subject: string,
  fallbackTopic: string
): string[] {
  // One labelled diagram (+ real photo when one fits) per heading,
  // spread evenly through long documents and never repeating a figure.
  let selected = headings;
  if (headings.length > MAX_FIGURES) {
    const step = headings.length / MAX_FIGURES;
    selected = Array.from(
      { length: MAX_FIGURES },
      (_, i) => headings[Math.floor(i * step)]
    );
  }
  const figureAfter = new Map<number, string>();
  const usedKeys = new Set<string>();

  const buildFigure = (topic: string, keyTerms: string[]) => {
    const options = { excludeKeys: [...usedKeys] };
    const markdown = visualFiguresMarkdown(
      subject || "General",
      topic,
      keyTerms,
      options
    );
    for (const figure of visualFigures(
      subject || "General",
      topic,
      keyTerms,
      options
    )) {
      // Concept maps are built from each topic, so they may repeat as a
      // kind; specific diagrams/photos are used at most once.
      if (figure.key !== "concept-map") usedKeys.add(figure.key);
    }
    return markdown;
  };

  if (selected.length === 0) {
    const firstContent = lines.findIndex(line => line.trim().length > 0);
    if (firstContent !== -1) {
      figureAfter.set(
        firstContent,
        buildFigure(
          fallbackTopic || subject || "Key ideas",
          collectDefinedTerms(lines).map(t => t.term)
        )
      );
    }
  } else {
    for (const heading of selected) {
      figureAfter.set(
        heading.index,
        buildFigure(heading.topic, sectionKeyTerms(lines, heading.index))
      );
    }
  }

  const out: string[] = [];
  lines.forEach((line, index) => {
    out.push(line);
    const figure = figureAfter.get(index);
    if (figure) out.push("", figure, "");
  });
  return out;
}

function examTips(subject: string): string {
  const s = subject.toLowerCase();
  const tips = [
    "Read the question twice and underline the key words before answering.",
    "Define terms exactly as highlighted in these notes, then give a Kenyan example.",
    "Draw diagrams neatly with a pencil, label every part, and give the diagram a title.",
    "Answer in short, clear points — one idea per point earns its own mark.",
  ];
  if (/math/.test(s))
    tips.push(
      "Show every step of your working and write the correct units in the final answer."
    );
  if (/science|biology|chemistry|physics|agriculture/.test(s)) {
    tips.push(
      "In practical questions, state what you observe, what you measure and the conclusion you draw."
    );
  }
  if (/english|kiswahili|literature|fasihi/.test(s)) {
    tips.push(
      "Support every answer about a text with a short quotation or example from the passage."
    );
  }
  tips.push(
    "Revise the **Key words to remember** below until you can explain each one without looking."
  );
  return ["## Exam tips", "", ...tips.map(tip => `> - ${tip}`)].join("\n");
}

/**
 * Modified mode: rebranded BY BRITECH notes with normalised
 * STRAND/sub-strand headings, highlighted definitions/key points,
 * a labelled diagram (and real photo where one fits) per topic,
 * key words to remember and an exam-tips box. The uploaded
 * educational content itself is kept.
 */
export function modifyUploadedNotes(input: UploadedNotesInput): string {
  const meta = resolveMeta(input);
  const cleaned = stripPublisherBranding(
    stripExistingBritechCover(String(input.content ?? ""))
  );
  const { lines: headed, headings } = normalizeHeadings(cleaned.split("\n"));
  const terms = collectDefinedTerms(headed);
  const highlighted = highlightKeyPoints(headed);
  const illustrated = insertFigures(
    highlighted,
    headings,
    meta.subject,
    meta.title || meta.subject
  );

  const sections = [
    illustrated
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  ];
  if (terms.length > 0 && !/key words to remember/i.test(cleaned)) {
    sections.push(
      [
        "## Key words to remember",
        "",
        ...terms.map(
          ({ term, definition }) =>
            `- **${term}** — ${definition.replace(/[.\s]+$/, "")}.`
        ),
      ].join("\n")
    );
  }
  if (!/exam tips/i.test(cleaned)) sections.push(examTips(meta.subject));

  return wrapBritech(sections.join("\n\n---\n\n"), meta);
}

/** Apply the chosen notes mode to an upload. */
export function applyNotesMode(
  input: UploadedNotesInput,
  mode: NotesMode
): string {
  return mode === "modified"
    ? modifyUploadedNotes(input)
    : rebrandUploadedNotes(input);
}

/* ------------------------------------------------------------------ */
/* Preview truncation and content quality                              */
/* ------------------------------------------------------------------ */

/** Visible word count: image markdown and link URLs do not count. */
export function countWords(content: string): number {
  const visible = String(content ?? "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#>*_`~=|-]+/g, " ");
  return visible.split(/\s+/).filter(word => /[A-Za-z0-9]/.test(word)).length;
}

export type PreviewResult = {
  content: string;
  isPreview: boolean;
  percent: number;
  totalWords: number;
  shownWords: number;
  lockedWords: number;
};

/**
 * Show the first `percent`% of a document (default 75), cutting at a
 * section/paragraph boundary near the target and appending the lock
 * notice. 100% (or a document too short to split) returns full text.
 */
export function truncatePreview(
  content: string,
  percent: number = DEFAULT_PREVIEW_SETTINGS.previewPercent,
  lockMessage: string = DEFAULT_LOCK_MESSAGE
): PreviewResult {
  const text = String(content ?? "");
  const totalWords = countWords(text);
  const normalizedPercent = Number.isFinite(Number(percent))
    ? Math.min(100, Math.max(0, Math.round(Number(percent))))
    : DEFAULT_PREVIEW_SETTINGS.previewPercent;

  if (normalizedPercent >= 100 || totalWords === 0) {
    return {
      content: text,
      isPreview: false,
      percent: normalizedPercent,
      totalWords,
      shownWords: totalWords,
      lockedWords: 0,
    };
  }

  const targetWords = Math.floor((totalWords * normalizedPercent) / 100);
  const blocks = text.split(/\n{2,}/).filter(block => block.trim().length > 0);

  let shown = "";
  let shownWords = 0;
  for (const block of blocks) {
    const blockWords = countWords(block);
    if (shownWords + blockWords <= targetWords) {
      shown = shown ? `${shown}\n\n${block}` : block;
      shownWords += blockWords;
      continue;
    }
    // One huge block: cut inside it at a sentence/word boundary,
    // unless we already have a reasonable boundary near the target.
    if (shownWords < targetWords * 0.6 && blockWords > 0) {
      const remaining = targetWords - shownWords;
      const sentences = block.split(/(?<=[.!?])\s+/);
      let partial = "";
      let partialWords = 0;
      for (const sentence of sentences) {
        const sentenceWords = countWords(sentence);
        if (partialWords + sentenceWords > remaining) break;
        partial = partial ? `${partial} ${sentence}` : sentence;
        partialWords += sentenceWords;
      }
      if (partialWords < remaining * 0.5) {
        const words = block.split(/\s+/).slice(0, remaining);
        partial = words.join(" ");
        partialWords = countWords(partial);
      }
      if (partial) {
        shown = shown ? `${shown}\n\n${partial}` : partial;
        shownWords += partialWords;
      }
    }
    break;
  }

  shownWords = countWords(shown);
  const lockedWords = Math.max(0, totalWords - shownWords);
  if (lockedWords === 0) {
    return {
      content: text,
      isPreview: false,
      percent: normalizedPercent,
      totalWords,
      shownWords: totalWords,
      lockedWords: 0,
    };
  }
  const notice = (lockMessage || DEFAULT_LOCK_MESSAGE).trim();
  return {
    content: `${shown.trim()}\n\n---\n\n> **Preview locked:** ${notice}\n`,
    isPreview: true,
    percent: normalizedPercent,
    totalWords,
    shownWords,
    lockedWords,
  };
}

export type ContentQuality = {
  words: number;
  headings: number;
  strands: number;
  subStrands: number;
  photos: number;
  diagrams: number;
  figures: number;
  bullets: number;
  highlights: number;
  /** 0-100 heuristic: length, structure, figures and study aids. */
  score: number;
  label: "Excellent" | "Good" | "Fair" | "Needs work";
};

/** Quick quality snapshot used to judge an uploaded/modified document. */
export function contentQuality(content: string): ContentQuality {
  const text = String(content ?? "");
  const words = countWords(text);
  const headings = (text.match(/^#{1,6}\s+.+$/gm) ?? []).length;
  const strandNumbers = new Set(
    [...text.matchAll(/\bstrand\s*(\d+)\b/gi)].map(match => match[1])
  );
  const subStrands = (text.match(/sub[-\s]?strand/gi) ?? []).length;
  const images = [...text.matchAll(/!\[([^\]]*)\]\(([^)]*)\)/g)].filter(
    match => !/\/brand\/britech-logo\.(?:png|svg)/.test(match[2])
  );
  const diagrams = images.filter(
    match => match[2].startsWith("data:image/svg") || /diagram/i.test(match[1])
  ).length;
  const photos = images.length - diagrams;
  const bullets = (text.match(/^\s*[-*+]\s+.+$/gm) ?? []).length;
  const highlights = (text.match(/==[^=]+==/g) ?? []).length;

  let score = 0;
  score += Math.min(35, Math.round((words / 1500) * 35));
  score += Math.min(20, headings * 3);
  score += Math.min(15, strandNumbers.size * 5);
  score += Math.min(15, (diagrams + photos) * 4);
  score += Math.min(8, Math.floor(bullets / 4));
  score += Math.min(7, highlights * 2);
  score = Math.min(100, score);

  return {
    words,
    headings,
    strands: strandNumbers.size,
    subStrands,
    photos,
    diagrams,
    figures: diagrams + photos,
    bullets,
    highlights,
    score,
    label:
      score >= 80
        ? "Excellent"
        : score >= 60
          ? "Good"
          : score >= 40
            ? "Fair"
            : "Needs work",
  };
}

/* ------------------------------------------------------------------ */
/* The 50 features of this upload upgrade                              */
/* ------------------------------------------------------------------ */

export const UPLOAD_FEATURES_50: string[] = [
  "Admin notes upload dashboard (drag-drop and file picker)",
  "Upload ZIP files with automatic extraction",
  "Upload Word .docx files with text extraction",
  "Upload PDF files with text extraction",
  "Upload TXT, MD and CSV notes",
  "Rights-confirmation checkbox before any upload activates",
  "Automatic grade detection from filename and content",
  "Automatic learning-area detection with CBE aliases (CRE, IRE, ICT, Maths)",
  "Automatic term detection (Term 1/2/3)",
  "Automatic level detection (Primary/Junior/Senior)",
  "Editable grade, subject and term correction before and after upload",
  "Automatic BRITECH rebranding cover, badge and footer",
  "Strips other publisher names from headings",
  "Strips phone and WhatsApp numbers from uploaded notes",
  "Strips emails, URLs and sales promotion lines",
  "Original (Unmodified) mode keeps uploaded content as-is, rebranded only",
  "Modified mode applies BRITECH strand formatting",
  "Modified mode highlights definitions and key points in yellow",
  "Modified mode adds coloured labelled diagrams per topic",
  "Modified mode adds real camera photographs where they fit",
  "Figures never repeat within one document",
  "Key words to remember generated from definitions in modified mode",
  "Exam-tips box added in modified mode",
  "Admin-only full Preview button for every upload",
  "Preview modal with Original/Modified switch",
  "Enable/disable an upload without deleting it",
  "Delete upload with confirmation",
  "Duplicate-upload detection by content hash",
  "Content quality score (words, headings, strands, photos, diagrams)",
  "Upload search and grade/subject filters in Admin",
  "Upload statistics cards (total, enabled, modes, words, quality)",
  "Generation engine uses matching uploaded notes automatically",
  "Term-aware matching with grade/subject fallback",
  "Fallback to BRITECH notes engine when no upload matches",
  "Generation source badge (Uploaded notes vs BRITECH engine)",
  "Preview shows 75% by default (3/4 of the document)",
  "Server-side preview truncation — locked text is not sent to the browser",
  "Full document held server-side behind a secure token",
  "Full document delivered after verified M-Pesa payment",
  "Admin free download delivers the full document via token",
  "Admin preview settings dashboard (percentage slider + number)",
  "Custom lock message editable by admin",
  "Admin full-preview toggle (admins see 100%)",
  "Default Original/Modified mode setting for new uploads",
  "Preview lock banner with locked word count",
  "Preview progress bar showing percentage shown",
  "Shown/total word count and reading-time estimate",
  "Copy button warns when only preview text is copied",
  "What's New changelog in Admin listing these 50 updates",
  "Accessible labels, keyboard Escape to close preview, reduced-motion support",
];
