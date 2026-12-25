import { sanitizeGeneratedContent } from "../../shared/schemeContent";
export type PdfPhotoImage = { data: Buffer; width: number; height: number };
export type PdfOptions = { title: string; subtitle?: string; content: string; orientation?: "portrait" | "landscape"; variant?: "standard" | "receipt" | "scheme" | "notes" | "exam"; photoImages?: Record<string, PdfPhotoImage> };

/** Parse JPEG dimensions from SOF markers; null when not a JPEG. */
export function jpegDimensions(data: Buffer): { width: number; height: number } | null {
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < data.length) {
    if (data[offset] !== 0xff) return null;
    const marker = data[offset + 1];
    const length = data.readUInt16BE(offset + 2);
    if (length < 2) return null;
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      return { height: data.readUInt16BE(offset + 5), width: data.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

/**
 * Fetch the document's Wikimedia Commons photographs (allowlisted host
 * only) so they can be embedded as real camera photos in the PDF.
 * Failures are skipped — the coloured photo box remains as fallback.
 */
export const BRITECH_LOGO_IMAGE_URL = "https://schemes.briantech.eu.cc/brand/britech-icon.jpg";

export async function fetchPdfPhotoImages(content: string, fetchFn: typeof fetch = fetch): Promise<Record<string, PdfPhotoImage>> {
  const urls = [...new Set([...content.matchAll(/https:\/\/commons\.wikimedia\.org\/[^)\s]+/g)].map(m => m[0]))].slice(0, 14);
  // New BRITECH logo for the notes-cover badge (own site only).
  if (/britech-logo\.(?:png|svg)|COMPLETE RATIONALISED NOTES/.test(content)) urls.push(BRITECH_LOGO_IMAGE_URL);
  const images: Record<string, PdfPhotoImage> = {};
  await Promise.all(urls.map(async url => {
    try {
      const response = await fetchFn(url, { redirect: "follow", signal: AbortSignal.timeout(8000), headers: { "user-agent": "BRITECH-EDU-RESOURCES PDF exporter" } });
      if (!response.ok) return;
      const data = Buffer.from(await response.arrayBuffer());
      if (data.length > 3_000_000) return;
      const dims = jpegDimensions(data);
      if (dims && dims.width > 0 && dims.height > 0) images[url] = { data, ...dims };
    } catch { /* fallback box */ }
  }));
  return images;
}

/** PDF with real embedded photographs where they can be fetched. */
export async function createPdfBufferWithPhotos(options: PdfOptions, fetchFn: typeof fetch = fetch): Promise<Buffer> {
  const photoImages = options.photoImages ?? await fetchPdfPhotoImages(options.content, fetchFn);
  return createPdfBuffer({ ...options, photoImages });
}

export type PurchaseDocumentPdfInput = {
  title: string;
  documentType?: string | null;
  grade?: string | null;
  subject?: string | null;
  content: string;
};

export type VerifiedReceiptInput = {
  purchaseId: number;
  customerName?: string | null;
  amountKes: string | number;
  mpesaReceipt?: string | null;
  phoneNumber?: string | null;
  documentTitle?: string | null;
  grade?: string | null;
  subject?: string | null;
  verifiedAt?: Date | string | null;
};

export function isSchemeDocument(documentType: string | null | undefined, title?: string | null): boolean {
  // Exact scheme types only — "Marking Schemes" is a portrait standard
  // document, not a landscape scheme of work.
  const type = (documentType ?? "").trim();
  if (/^(schemes of work|annual teaching plans)\b/i.test(type)) return true;
  if (type) return false;
  return /^(schemes of work|annual teaching plans)\b/i.test((title ?? "").trim());
}

export function isStudentNotesDocument(documentType: string | null | undefined, title?: string | null, content?: string | null): boolean {
  return /lesson notes/i.test(`${documentType ?? ""} ${title ?? ""}`)
    || (/COMPLETE NOTES — BY BRITECH/.test(content ?? "") && /COMPLETE RATIONALISED NOTES/.test(content ?? ""));
}

export function isExamDocument(documentType: string | null | undefined, content?: string | null): boolean {
  return /^(cats?|examinations?|knec past paper practice|marking schemes)$/i.test((documentType ?? "").trim())
    || /INSTRUCTIONS TO CANDIDATES/.test(content ?? "");
}
export function purchasedDocumentPdfOptions(input: PurchaseDocumentPdfInput): PdfOptions {
  const scheme = isSchemeDocument(input.documentType, input.title);
  const notes = !scheme && isStudentNotesDocument(input.documentType, input.title, input.content);
  const exam = !scheme && !notes && isExamDocument(input.documentType, input.content);
  return {
    title: scheme || exam ? "" : input.title,
    subtitle: scheme || notes || exam ? undefined : [input.grade, input.subject, "BRITECH EDU RESOURCES"].filter(Boolean).join(" · "),
    content: input.content,
    orientation: scheme ? "landscape" : "portrait",
    variant: scheme ? "scheme" : notes ? "notes" : exam ? "exam" : "standard",
  };
}

export function verifiedReceiptMarkdown(input: VerifiedReceiptInput): string {
  const paidAt = input.verifiedAt
    ? new Date(input.verifiedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" })
    : "Verified";
  return [
    "## PAYMENT CONFIRMATION",
    "PAYMENT STATUS: PAID · SUCCESSFULLY VERIFIED",
    `AMOUNT PAID: KSh ${String(input.amountKes)}`,
    "| Receipt detail | Verified information |",
    "| --- | --- |",
    `| Receipt number | BR-${input.purchaseId} |`,
    `| Customer | ${String(input.customerName || "Teacher")} |`,
    `| Amount paid | KSh ${String(input.amountKes)} |`,
    `| M-Pesa receipt code | ${String(input.mpesaReceipt || "Verified")} |`,
    `| Payment phone | ${input.phoneNumber ? String(input.phoneNumber).replace(/^(\d{3})\d+(\d{3})$/, "$1••••$2") : "—"} |`,
    `| Purchased resource | ${String(input.documentTitle || "Teaching resource")} |`,
    `| Grade / class | ${String(input.grade || "—")} |`,
    `| Learning area | ${String(input.subject || "—")} |`,
    `| Payment date | ${paidAt} (East Africa Time) |`,
    "",
    "## AUTHENTICITY AND RECORD",
    "Payment status: SUCCESSFULLY VERIFIED",
    "Payment method: Safaricom M-Pesa STK Push",
    "This receipt is generated from a successful server-verified payment record.",
    "BRITECH ORIGINAL · Keep this receipt for your records.",
    "",
    "Thank you for choosing BRITECH EDU RESOURCES. Keep this receipt for your records.",
  ].join("\n");
}

function ascii(value: string): string {
  return value.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-").replace(/[\u2022\u25CF]/g, "*")
    .replace(/\u2192/g, "->").replace(/\u2190/g, "<-").replace(/\u2264/g, "<=").replace(/\u2265/g, ">=")
    .replace(/\u2260/g, "!=").replace(/\u00D7/g, "x").replace(/\u00F7/g, "/").replace(/\u00B1/g, "+/-")
    .replace(/\u221A/g, "sqrt").replace(/\u03C0/g, "pi").replace(/\u00B0/g, " degrees")
    .replace(/\u00BD/g, "1/2").replace(/\u00BC/g, "1/4").replace(/\u00BE/g, "3/4")
    .replace(/\u2713/g, "Yes").replace(/\u2717/g, "No").replace(/\u2610/g, "[ ]").replace(/\u00b7/g, "-")
    .replace(/\u00A0/g, " ").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "?");
}
function pdfText(value: string): string {
  return ascii(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}
function cleanMarkup(value: string): string {
  return ascii(value).replace(/==/g, "").replace(/\*\*/g, "").replace(/(^|\s)\*(\S[^*]*\S)\*/g, "$1$2").replace(/`/g, "")
    .replace(/\[(.*?)\]\([^)]*\)/g, "$1").replace(/<br\s*\/?>/gi, " ").trim();
}
function wrap(value: string, maxChars: number): string[] {
  const words = ascii(value).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (word.length > maxChars) {
      if (line) lines.push(line);
      line = "";
      for (let i = 0; i < word.length; i += maxChars) {
        const part = word.slice(i, i + maxChars);
        if (part.length === maxChars) lines.push(part); else line = part;
      }
    } else if (!line) line = word;
    else if (line.length + word.length + 1 <= maxChars) line += " " + word;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}
export type PdfInlineSegment = { text: string; bold?: boolean; italic?: boolean; highlight?: boolean };

/** Parse ==highlight==, **bold** and *italic* (highlight may wrap bold). */
export function parsePdfInlineSegments(value: string): PdfInlineSegment[] {
  const segments: PdfInlineSegment[] = [];
  const walk = (text: string, bold: boolean, italic: boolean, highlight: boolean) => {
    for (const part of text.split(/(==.+?==|\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean)) {
      if (/^==.+==$/s.test(part)) walk(part.slice(2, -2), bold, italic, true);
      else if (/^\*\*[^*]+\*\*$/.test(part)) segments.push({ text: ascii(part.slice(2, -2)), bold: true, italic, highlight: highlight || undefined });
      else if (/^\*[^*]+\*$/.test(part)) segments.push({ text: ascii(part.slice(1, -1)), bold, italic: true, highlight: highlight || undefined });
      else segments.push({ text: ascii(part), bold: bold || undefined, italic: italic || undefined, highlight: highlight || undefined });
    }
  };
  walk(value.replace(/<br\s*\/?>/gi, " "), false, false, false);
  return segments.filter(segment => segment.text.length > 0);
}

type Block =
  | { type: "heading"; text: string; level: number }
  | { type: "paragraph"; text: string; bullet?: boolean; boldPrefix?: string; segments?: PdfInlineSegment[] }
  | { type: "figure"; alt: string; src: string }
  | { type: "table"; rows: string[][] };

function parseBlocks(content: string): Block[] {
  const lines = content.replace(/\r/g, "").split("\n");
  const blocks: Block[] = [];
  let tableRows: string[][] = [];
  const flushTable = () => {
    if (tableRows.length) blocks.push({ type: "table", rows: tableRows });
    tableRows = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushTable(); continue; }
    if (line.startsWith("|") && line.endsWith("|")) {
      const cells = line.slice(1, -1).split("|").map(cleanMarkup);
      if (cells.every(cell => /^:?-{2,}:?$/.test(cell.replace(/\s/g, "")))) continue;
      tableRows.push(cells);
      continue;
    }
    flushTable();
    if (/^-{3,}$/.test(line)) continue;
    const image = /^!\[([^\]]*)\]\((data:image\/(?:svg\+xml|png|jpeg)[^)\s]*|https:\/\/commons\.wikimedia\.org\/[^)\s]+)\)$/.exec(line);
    if (image) { blocks.push({ type: "figure", alt: image[1], src: image[2] }); continue; }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) { blocks.push({ type: "heading", text: cleanMarkup(heading[2]), level: heading[1].length }); continue; }
    const bullet = /^[-*+•]\s+(.*)$/.exec(line);
    // Numbered lines keep their number (KNEC instructions, questions).
    const rawText = (bullet ? bullet[1] : line).replace(/^>\s?/, "");
    const boldLead = /^\*\*([^*]+)\*\*\s*(.*)$/.exec(rawText);
    blocks.push({
      type: "paragraph",
      text: cleanMarkup(boldLead ? boldLead[2] : rawText),
      bullet: !!bullet,
      boldPrefix: boldLead ? cleanMarkup(boldLead[1]) : undefined,
      segments: parsePdfInlineSegments(rawText),
    });
  }
  flushTable();
  return blocks;
}


/** Hex colour (#rrggbb) to PDF rgb operands; null when unrecognised. */
function pdfColour(value: string | undefined): string | null {
  const match = /^#([0-9a-f]{6})$/i.exec((value ?? "").trim());
  if (!match) return null;
  const n = parseInt(match[1], 16);
  return [16, 8, 0].map(shift => (((n >> shift) & 255) / 255).toFixed(3)).join(" ");
}

const svgAttr = (attrs: string, name: string): string | undefined =>
  new RegExp(`${name}="([^"]*)"`).exec(attrs)?.[1];
const svgNum = (attrs: string, name: string, fallback = 0): number => {
  const value = Number(svgAttr(attrs, name));
  return Number.isFinite(value) ? value : fallback;
};

/**
 * Render our own labelled SVG diagrams as real coloured vector shapes in
 * the PDF. Only simple primitives are translated (rect, circle, ellipse,
 * line, polygon, text) and only from data:image/svg+xml figures we
 * generated — no scripts, links or external references are honoured.
 * Returns drawing commands for a box of width x height at (x, yTop).
 */
export function svgFigureCommands(src: string, x: number, yTop: number, width: number, height: number): string[] | null {
  const comma = src.indexOf(",");
  if (!src.startsWith("data:image/svg+xml") || comma < 0) return null;
  let svg: string;
  try { svg = decodeURIComponent(src.slice(comma + 1)); } catch { return null; }
  if (/<script|<a\s|href=|url\(/i.test(svg)) return null;
  const viewBox = /viewBox="([\d.\s-]+)"/.exec(svg)?.[1].trim().split(/\s+/).map(Number);
  const vbWidth = viewBox?.[2] || 800;
  const vbHeight = viewBox?.[3] || 450;
  const scale = Math.min(width / vbWidth, height / vbHeight);
  const originX = x + (width - vbWidth * scale) / 2;
  const originY = yTop - (height - vbHeight * scale) / 2;
  const px = (value: number) => (originX + value * scale).toFixed(2);
  const py = (value: number) => (originY - value * scale).toFixed(2);
  const commands: string[] = [];
  const paint = (attrs: string, path: string) => {
    const fill = pdfColour(svgAttr(attrs, "fill"));
    const stroke = pdfColour(svgAttr(attrs, "stroke"));
    const strokeWidth = Math.max(0.4, svgNum(attrs, "stroke-width", 1) * scale);
    if (fill && stroke) commands.push(`${fill} rg`, `${stroke} RG`, `${strokeWidth.toFixed(2)} w`, `${path} B`);
    else if (fill) commands.push(`${fill} rg`, `${path} f`);
    else if (stroke) commands.push(`${stroke} RG`, `${strokeWidth.toFixed(2)} w`, `${path} S`);
  };
  const ellipsePath = (cx: number, cy: number, rx: number, ry: number) => {
    const k = 0.5523;
    return [
      `${px(cx + rx)} ${py(cy)} m`,
      `${px(cx + rx)} ${py(cy + k * ry)} ${px(cx + k * rx)} ${py(cy + ry)} ${px(cx)} ${py(cy + ry)} c`,
      `${px(cx - k * rx)} ${py(cy + ry)} ${px(cx - rx)} ${py(cy + k * ry)} ${px(cx - rx)} ${py(cy)} c`,
      `${px(cx - rx)} ${py(cy - k * ry)} ${px(cx - k * rx)} ${py(cy - ry)} ${px(cx)} ${py(cy - ry)} c`,
      `${px(cx + k * rx)} ${py(cy - ry)} ${px(cx + rx)} ${py(cy - k * ry)} ${px(cx + rx)} ${py(cy)} c h`,
    ].join(" ");
  };
  const element = /<(rect|circle|ellipse|line|polygon|text)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g;
  let match: RegExpExecArray | null;
  while ((match = element.exec(svg)) !== null) {
    const [, tag, attrs, inner] = match;
    if (tag === "rect") {
      const rx = svgNum(attrs, "x"), ry = svgNum(attrs, "y");
      const rw = svgNum(attrs, "width"), rh = svgNum(attrs, "height");
      paint(attrs, `${px(rx)} ${py(ry + rh)} ${(rw * scale).toFixed(2)} ${(rh * scale).toFixed(2)} re`);
    } else if (tag === "circle") {
      paint(attrs, ellipsePath(svgNum(attrs, "cx"), svgNum(attrs, "cy"), svgNum(attrs, "r"), svgNum(attrs, "r")));
    } else if (tag === "ellipse") {
      paint(attrs, ellipsePath(svgNum(attrs, "cx"), svgNum(attrs, "cy"), svgNum(attrs, "rx"), svgNum(attrs, "ry")));
    } else if (tag === "line") {
      const stroke = pdfColour(svgAttr(attrs, "stroke")) ?? "0.06 0.18 0.32";
      commands.push(`${stroke} RG`, `${Math.max(0.4, svgNum(attrs, "stroke-width", 1) * scale).toFixed(2)} w`,
        `${px(svgNum(attrs, "x1"))} ${py(svgNum(attrs, "y1"))} m ${px(svgNum(attrs, "x2"))} ${py(svgNum(attrs, "y2"))} l S`);
    } else if (tag === "polygon") {
      const points = (svgAttr(attrs, "points") ?? "").trim().split(/\s+/).map(pair => pair.split(",").map(Number)).filter(pair => pair.length === 2 && pair.every(Number.isFinite));
      if (points.length >= 3) {
        paint(attrs, points.map(([vx, vy], i) => `${px(vx)} ${py(vy)} ${i === 0 ? "m" : "l"}`).join(" ") + " h");
      }
    } else if (tag === "text") {
      const value = (inner ?? "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').trim();
      if (!value) continue;
      const size = Math.max(5, svgNum(attrs, "font-size", 24) * scale);
      const fill = pdfColour(svgAttr(attrs, "fill")) ?? "0.06 0.18 0.32";
      const anchor = svgAttr(attrs, "text-anchor") ?? "start";
      const estimated = ascii(value).length * size * 0.55;
      const tx = svgNum(attrs, "x") * scale + originX - (anchor === "middle" ? estimated / 2 : anchor === "end" ? estimated : 0);
      const bold = /bold/.test(svgAttr(attrs, "font-weight") ?? "");
      commands.push(`${fill} rg`, "BT", `${bold ? "/F2" : "/F1"} ${size.toFixed(1)} Tf`,
        `${tx.toFixed(2)} ${py(svgNum(attrs, "y"))} Td`, `(${pdfText(value)}) Tj`, "ET");
    }
  }
  return commands.length ? commands : null;
}


export type NotesCover = {
  levelGrade: string;
  subject: string;
  termLine: string;
  strands: string[];
  figures: Array<{ alt: string; src: string }>;
  footerLabel: string;
};

/** Parse the BRITECH student-notes cover block; inner starts at Name:. */
export function parseNotesCover(content: string): { cover: NotesCover; inner: string } | null {
  if (!/COMPLETE NOTES — BY BRITECH/.test(content) || !/COMPLETE RATIONALISED NOTES/.test(content)) return null;
  const headings = [...content.matchAll(/^#{2,3}\s+(.+)$/gm)].map(m => m[1].trim());
  const levelGrade = headings.find(line => /^(PRE-PRIMARY|PRIMARY|JUNIOR SECONDARY|SENIOR SECONDARY)\b/.test(line)) ?? "";
  const subject = headings.find(line => line && line !== levelGrade && !/COMPLETE RATIONALISED NOTES|COMPETENCE BASED|·/.test(line)) ?? "";
  const termLine = headings.find(line => /·\s*TERM/.test(line)) ?? "";
  const strands = [...content.matchAll(/^- ☐ \*\*Strand \d+: ([^*]+)\*\*/gm)].map(m => m[1].trim());
  const figures: Array<{ alt: string; src: string }> = [];
  for (const line of content.split("\n")) {
    const match = /^!\[([^\]]*)\]\((data:image\/(?:svg\+xml|png|jpeg)[^)\s]*|https:\/\/commons\.wikimedia\.org\/[^)\s]+)\)$/.exec(line.trim());
    if (match && !figures.some(item => item.src === match[2])) figures.push({ alt: match[1], src: match[2] });
    if (figures.length >= 4) break;
  }
  const gradeNumber = /GRADE\s+(\d{1,2})/i.exec(levelGrade)?.[1];
  const subjectTitle = subject.toLowerCase().replace(/\b\w/g, ch => ch.toUpperCase());
  const innerStart = content.indexOf("**Name:**");
  return {
    cover: {
      levelGrade, subject, termLine, strands, figures,
      footerLabel: `${gradeNumber ? "G" + gradeNumber + " " : ""}${subjectTitle} Notes By BRITECH`,
    },
    inner: innerStart >= 0 ? content.slice(innerStart) : content,
  };
}

/** Generates a paginated, print-ready PDF with real table cells and repeating table headers. */
export function createPdfBuffer(options: PdfOptions): Buffer {
  const sanitizedContent = sanitizeGeneratedContent(options.content);
  const notesParsed = options.variant === "notes" || (options.variant === "standard" || !options.variant)
    ? parseNotesCover(sanitizedContent) : null;
  const isNotes = Boolean(notesParsed);
  const landscape = options.orientation === "landscape" && !isNotes;
  const pageWidth = landscape ? 842 : 595;
  const pageHeight = landscape ? 595 : 842;
  const margin = landscape ? 34 : 42;
  const contentWidth = pageWidth - margin * 2;
  const topLimit = pageHeight - 54;
  const bottomLimit = 48;
  const pages: string[][] = [];
  const imageNames = new Map<string, string>();
  const imageObjects: Array<{ name: string; image: PdfPhotoImage }> = [];
  const drawPhoto = (src: string, x: number, yBottom: number, width: number, height: number): boolean => {
    const image = options.photoImages?.[src];
    if (!image) return false;
    let name = imageNames.get(src);
    if (!name) { name = "Im" + (imageObjects.length + 1); imageNames.set(src, name); imageObjects.push({ name, image }); }
    // Cover-fit: scale to fill the box, centred (PDF clips via q/W n).
    const scale = Math.max(width / image.width, height / image.height);
    const drawW = image.width * scale, drawH = image.height * scale;
    const drawX = x + (width - drawW) / 2, drawY = yBottom + (height - drawH) / 2;
    commands.push("q", x.toFixed(1) + " " + yBottom.toFixed(1) + " " + width.toFixed(1) + " " + height.toFixed(1) + " re W n",
      drawW.toFixed(1) + " 0 0 " + drawH.toFixed(1) + " " + drawX.toFixed(1) + " " + drawY.toFixed(1) + " cm", "/" + name + " Do", "Q");
    return true;
  };
  let commands: string[] = [];
  let y = topLimit;

  const startPage = (pageIndex: number) => {
    commands = ["q"];
    if (options.variant === "receipt") {
      const frameX = margin - 14;
      const frameY = 24;
      const frameWidth = contentWidth + 28;
      const frameHeight = pageHeight - 48;
      commands.push("0.96 0.98 1.00 rg", "0 0 " + pageWidth + " " + pageHeight + " re f");
      commands.push("0.07 0.24 0.40 RG", "1.8 w", frameX + " " + frameY + " " + frameWidth + " " + frameHeight + " re S");
      commands.push("0.07 0.24 0.40 rg", frameX + " " + (pageHeight - 62) + " " + frameWidth + " 8 re f");
      commands.push("0.08 0.53 0.62 rg", frameX + " " + (pageHeight - 70) + " " + frameWidth + " 4 re f");
      commands.push("0.91 0.70 0.32 rg", (pageWidth - margin - 116) + " " + (pageHeight - 58) + " 104 16 re f");
      commands.push("0.04 0.17 0.29 rg", "BT", "/F2 7 Tf", (pageWidth - margin - 108) + " " + (pageHeight - 52) + " Td", "(" + pdfText("BRITECH ORIGINAL") + ") Tj", "ET");
    }
    if (isNotes && pageIndex > 0) {
      // Orange/blue wave top border + faint BRITECH badge watermark.
      commands.push("0.98 0.45 0.09 rg", "0 " + pageHeight + " m " + (pageWidth * 0.52) + " " + pageHeight + " l " + (pageWidth * 0.42) + " " + (pageHeight - 26) + " " + (pageWidth * 0.18) + " " + (pageHeight - 12) + " 0 " + (pageHeight - 30) + " c h f");
      commands.push("0.01 0.42 0.65 rg", (pageWidth * 0.42) + " " + pageHeight + " m " + pageWidth + " " + pageHeight + " l " + pageWidth + " " + (pageHeight - 28) + " " + (pageWidth * 0.72) + " " + (pageHeight - 8) + " " + (pageWidth * 0.55) + " " + (pageHeight - 34) + " " + (pageWidth * 0.42) + " " + (pageHeight - 22) + " c h f");
      const wmX = pageWidth / 2, wmY = pageHeight / 2 + 30;
      commands.push("0.90 0.92 0.95 rg", "BT", "/F2 30 Tf", (wmX - 82) + " " + (wmY + 8) + " Td", "(BRITECH) Tj", "ET");
      commands.push("0.90 0.92 0.95 rg", "BT", "/F2 11 Tf", (wmX - 62) + " " + (wmY - 22) + " Td", "(EDU RESOURCES) Tj", "ET");
      commands.push("0.95 0.92 0.82 rg", wmX + " " + (wmY + 52) + " m " + (wmX - 58) + " " + (wmY + 34) + " l " + (wmX - 58) + " " + (wmY + 62) + " l " + wmX + " " + (wmY + 44) + " l " + (wmX + 58) + " " + (wmY + 62) + " l " + (wmX + 58) + " " + (wmY + 34) + " l h f");
    } else if (options.variant === "exam") {
      commands.push("0.07 0.24 0.40 rg", "BT", "/F2 8 Tf", margin + " " + (pageHeight - 27) + " Td", "(" + pdfText("BRITECH KNEC-FORMAT PRACTICE - NOT AN OFFICIAL KNEC PAPER") + ") Tj", "ET");
      commands.push("0.07 0.07 0.07 RG", "1.2 w", margin + " " + (pageHeight - 37) + " m " + (pageWidth - margin) + " " + (pageHeight - 37) + " l S");
    } else if (options.variant !== "scheme" && !isNotes) {
      commands.push("0.07 0.24 0.40 rg", "BT", "/F2 9 Tf", margin + " " + (pageHeight - 27) + " Td", "(" + pdfText("BRITECH EDU RESOURCES") + ") Tj", "ET");
      commands.push("0.78 0.84 0.89 RG", margin + " " + (pageHeight - 37) + " m " + (pageWidth - margin) + " " + (pageHeight - 37) + " l S");
    }
    y = options.variant === "scheme" ? pageHeight - 48 : isNotes ? pageHeight - 58 : topLimit;
    if (pageIndex === 0 && options.variant !== "scheme" && options.variant !== "exam" && !isNotes) {
      const titleLines = wrap(options.title, landscape ? 76 : 48).slice(0, 3);
      y = options.variant === "receipt" ? pageHeight - 102 : pageHeight - 76;
      if (options.variant === "receipt") {
        commands.push("0.88 0.97 0.92 rg", margin + " " + (pageHeight - 88) + " 178 18 re f");
        commands.push("0.03 0.47 0.28 rg", "BT", "/F2 8 Tf", (margin + 9) + " " + (pageHeight - 82) + " Td", "(" + pdfText("VERIFIED PAYMENT RECEIPT") + ") Tj", "ET");
      }
      for (const line of titleLines) {
        commands.push("0.07 0.24 0.40 rg", "BT", "/F2 17 Tf", margin + " " + y + " Td", "(" + pdfText(line) + ") Tj", "ET");
        y -= 21;
      }
      if (options.subtitle) {
        commands.push("0.30 0.38 0.46 rg", "BT", "/F1 8.5 Tf", margin + " " + y + " Td", "(" + pdfText(options.subtitle) + ") Tj", "ET");
        y -= 18;
      }
      y -= 7;
    }
  };
  const finishPage = () => { commands.push("Q"); pages.push(commands); };
  const newPage = () => { finishPage(); startPage(pages.length + 1); };

  const drawText = (value: string, x: number, yy: number, size: number, bold: boolean, colour: string, align: "left" | "center" = "left") => {
    const estimated = ascii(value).length * size * (bold ? 0.58 : 0.52);
    const tx = align === "center" ? x - estimated / 2 : x;
    commands.push(colour + " rg", "BT", (bold ? "/F2 " : "/F1 ") + size + " Tf", tx.toFixed(1) + " " + yy.toFixed(1) + " Td", "(" + pdfText(value) + ") Tj", "ET");
  };
  /** Draw wrapped inline segments, painting yellow highlight behind key points. */
  const drawSegmentParagraph = (segments: PdfInlineSegment[], marker: string, size: number, lineHeight: number, maxChars: number, colour: string, continuationIndent = 0) => {
    type Word = { text: string; bold?: boolean; highlight?: boolean };
    const words: Word[] = [];
    if (marker) words.push({ text: marker.trim(), bold: false });
    for (const segment of segments) {
      for (const word of segment.text.split(/\s+/).filter(Boolean)) words.push({ text: word, bold: segment.bold, highlight: segment.highlight });
    }
    const lines: Word[][] = [];
    let current: Word[] = [];
    let currentLength = 0;
    for (const word of words) {
      const extra = (current.length ? 1 : 0) + word.text.length;
      if (current.length && currentLength + extra > maxChars) { lines.push(current); current = [word]; currentLength = word.text.length; }
      else { current.push(word); currentLength += extra; }
    }
    if (current.length) lines.push(current);
    lines.forEach((lineWords, lineIndex) => {
      if (y - lineHeight < bottomLimit) newPage();
      let x = margin + (lineIndex > 0 ? continuationIndent : 0);
      // Group consecutive words of the same style into one text run so
      // phrases stay intact in the PDF text layer.
      const runs: Array<{ text: string; bold?: boolean; highlight?: boolean }> = [];
      for (const word of lineWords) {
        const last = runs[runs.length - 1];
        if (last && Boolean(last.bold) === Boolean(word.bold) && Boolean(last.highlight) === Boolean(word.highlight)) last.text += " " + word.text;
        else runs.push({ ...word });
      }
      for (const run of runs) {
        const width = ascii(run.text).length * size * (run.bold ? 0.58 : 0.52);
        if (run.highlight) commands.push("0.99 0.88 0.28 rg", (x - 1).toFixed(1) + " " + (y - 3).toFixed(1) + " " + (width + 2).toFixed(1) + " " + (size + 5).toFixed(1) + " re f");
        drawText(run.text, x, y, size, Boolean(run.bold), colour);
        x += width + size * 0.52;
      }
      y -= lineHeight;
    });
  };
  const drawNotesCover = () => {
    if (!notesParsed) return;
    const cover = notesParsed.cover;
    const cx = pageWidth / 2;
    commands.push("1.00 0.97 0.91 rg", "0 0 " + pageWidth + " " + pageHeight + " re f");
    commands.push("0.91 0.82 0.58 RG", "2 w", "22 22 " + (pageWidth - 44) + " " + (pageHeight - 44) + " re S");
    // Arched COMPETENCE (black) BASED (red) CURRICULUM (green).
    const words: Array<[string, string]> = [["COMPETENCE", "0.07 0.07 0.07"], ["BASED", "0.78 0.12 0.12"], ["CURRICULUM", "0.08 0.50 0.24"]];
    let wordX = 44;
    for (const [word, colour] of words) {
      const size = word.length > 6 ? 24 : 28;
      const letterWidth = size * 0.62;
      [...word].forEach((letter, index) => {
        const mid = (word.length - 1) / 2;
        const lift = (1 - Math.abs(index - mid) / Math.max(1, mid)) * 20;
        const angle = (mid - index) * 0.07;
        const lx = wordX + index * letterWidth;
        const ly = pageHeight - 92 + lift;
        const cos = Math.cos(angle).toFixed(3), sin = Math.sin(angle).toFixed(3);
        commands.push(colour + " rg", "BT", "/F2 " + size + " Tf",
          cos + " " + sin + " " + (-Number(sin)).toFixed(3) + " " + cos + " " + lx.toFixed(1) + " " + ly.toFixed(1) + " Tm",
          "(" + pdfText(letter) + ") Tj", "ET");
      });
      wordX += word.length * letterWidth + 14;
    }
    drawText(cover.levelGrade, cx, pageHeight - 142, 21, true, "0.07 0.07 0.07", "center");
    for (const [index, line] of wrap(cover.subject, 30).slice(0, 2).entries())
      drawText(line, cx, pageHeight - 176 - index * 30, 27, true, "0.07 0.07 0.07", "center");
    drawText("COMPLETE RATIONALISED NOTES", cx, pageHeight - 248, 19, true, "0.49 0.18 0.05", "center");
    if (cover.termLine) drawText(cover.termLine, cx, pageHeight - 272, 10.5, true, "0.28 0.33 0.41", "center");
    // Subject photo/diagram collage around the BRITECH badge:
    // two stacked pictures each side of the tall centre badge.
    const collageY = pageHeight - 292;
    const slotPositions: Array<[number, number]> = cover.figures.length >= 4
      ? [[42, collageY - 86], [42, collageY - 176], [403, collageY - 86], [403, collageY - 176]]
      : cover.figures.length === 3
        ? [[42, collageY - 86], [42, collageY - 176], [403, collageY - 131]]
        : cover.figures.length === 2
          ? [[42, collageY - 131], [403, collageY - 131]]
          : [[42, collageY - 131]];
    const slots: Array<[number, number, number, number]> = slotPositions.map(([x, y]) => [x, y, 150, 84]);
    cover.figures.slice(0, 4).forEach((figure, index) => {
      const [fx, fy, fw, fh] = slots[index];
      const drawn = svgFigureCommands(figure.src, fx, fy + fh, fw, fh);
      if (drawn) commands.push(...drawn);
      else if (drawPhoto(figure.src, fx, fy, fw, fh)) { /* real photo embedded */ }
      else {
        commands.push("0.85 0.93 0.85 rg", fx + " " + fy + " " + fw + " " + fh + " re f");
        commands.push("0.08 0.50 0.24 RG", "1.4 w", fx + " " + fy + " " + fw + " " + fh + " re S");
        wrap(figure.alt.replace(/^Photograph:\s*/, ""), 24).slice(0, 4).forEach((line, li) =>
          drawText(line, fx + 8, fy + fh - 18 - li * 13, 8.5, true, "0.08 0.28 0.16"));
        drawText("PHOTO", fx + fw / 2, fy + 9, 8, true, "0.08 0.50 0.24", "center");
      }
    });
    // BRITECH badge: new logo image when fetched, vector fallback otherwise.
    const bx = cx - 42, by = collageY - 184;
    commands.push("1 1 1 rg", bx + " " + by + " 84 184 re f");
    commands.push("0.05 0.60 0.65 RG", "3 w", bx + " " + by + " 84 184 re S");
    const logoDrawn = drawPhoto(BRITECH_LOGO_IMAGE_URL, bx + 4, by + 96, 76, 76);
    if (!logoDrawn) {
    commands.push("0.98 0.75 0.14 rg", cx + " " + (by + 164) + " m " + (cx + 14) + " " + (by + 164) + " " + (cx + 16) + " " + (by + 150) + " " + cx + " " + (by + 136) + " c " + (cx - 16) + " " + (by + 150) + " " + (cx - 14) + " " + (by + 164) + " " + cx + " " + (by + 164) + " c f");
    commands.push("0.07 0.24 0.48 rg", cx + " " + (by + 138) + " m " + (cx - 34) + " " + (by + 120) + " l " + (cx + 34) + " " + (by + 120) + " l h f");
    commands.push("0.95 0.71 0.09 rg", (cx - 31) + " " + (by + 62) + " 62 44 re f");
    commands.push("1 1 1 rg", (cx - 27) + " " + (by + 67) + " 25 34 re f", (cx + 2) + " " + (by + 67) + " 25 34 re f");
    commands.push("0.05 0.45 0.75 RG", "1.8 w",
      (cx - 21) + " " + (by + 90) + " m " + (cx - 8) + " " + (by + 90) + " l S",
      (cx - 21) + " " + (by + 81) + " m " + (cx - 8) + " " + (by + 81) + " l S",
      (cx + 8) + " " + (by + 90) + " m " + (cx + 21) + " " + (by + 90) + " l S",
      (cx + 8) + " " + (by + 81) + " m " + (cx + 21) + " " + (by + 81) + " l S");
    commands.push("0.07 0.24 0.48 rg", (cx - 1.5) + " " + (by + 62) + " 3 44 re f");
    }
    drawText("BRITECH", cx, by + (logoDrawn ? 72 : 38), 13, true, "0.04 0.16 0.32", "center");
    drawText("EDU RESOURCES", cx, by + (logoDrawn ? 54 : 22), 7, true, "0.05 0.45 0.50", "center");
    drawText("BY BRITECH", cx, by + (logoDrawn ? 36 : 9), 7.5, true, "0.05 0.45 0.50", "center");
    drawText("BRITECH EDU RESOURCES", cx, collageY - 208, 14, true, "0.04 0.16 0.32", "center");
    drawText("BY BRITECH", cx, collageY - 228, 12, true, "0.71 0.42 0.04", "center");
    // Strand names centred on yellow highlight.
    let strandY = collageY - 264;
    for (const strand of cover.strands.slice(0, 6)) {
      const label = strand + ".";
      const width = Math.min(contentWidth - 40, ascii(label).length * 8.8 + 30);
      commands.push("0.99 0.88 0.08 rg", (cx - width / 2) + " " + (strandY - 6) + " " + width + " 25 re f");
      drawText(label, cx, strandY + 2, 15, true, "0.07 0.07 0.07", "center");
      strandY -= 36;
    }
    // Bottom split box: peach left, pale-green checklist right.
    const boxY = 58, boxH = 132, boxX = 42, boxW = pageWidth - 84;
    commands.push("1.00 0.89 0.78 rg", boxX + " " + boxY + " " + (boxW / 2) + " " + boxH + " re f");
    commands.push("0.86 0.99 0.91 rg", (boxX + boxW / 2) + " " + boxY + " " + (boxW / 2) + " " + boxH + " re f");
    commands.push("0.91 0.82 0.58 RG", "1.4 w", boxX + " " + boxY + " " + boxW + " " + boxH + " re S");
    drawText("BRITECH EDU", boxX + 24, boxY + boxH - 42, 17, true, "0.49 0.18 0.05");
    drawText("RESOURCES", boxX + 24, boxY + boxH - 66, 17, true, "0.49 0.18 0.05");
    drawText("schemes.briantech.eu.cc", boxX + 24, boxY + 34, 11.5, true, "0.04 0.31 0.49");
    ["Notes", "Schemes of work", "Lesson plans", "CATs & Exams", "Marking schemes", "KNEC-format practice"]
      .forEach((item, index) => {
        const yy = boxY + boxH - 28 - index * 19;
        const tickX = boxX + boxW / 2 + 22;
        commands.push("0.08 0.50 0.24 RG", "2.2 w", tickX + " " + (yy + 3) + " m " + (tickX + 5) + " " + (yy - 2) + " l " + (tickX + 13) + " " + (yy + 9) + " l S");
        drawText(item, boxX + boxW / 2 + 42, yy, 12, true, "0.08 0.33 0.19");
      });
  };

  startPage(0);
  if (isNotes) { drawNotesCover(); newPage(); }
  const blocks = parseBlocks(isNotes && notesParsed ? notesParsed.inner : sanitizedContent);
  for (const block of blocks) {
    if (block.type === "heading" && isNotes) {
      const isStrand = /^STRAND \d+-/.test(block.text);
      const isSub = /^\d+\.\d+-/.test(block.text);
      const isLettered = /^[a-z]\.\s/.test(block.text);
      const size = isStrand ? 14 : isSub ? 12.5 : 11;
      const lines = wrap(block.text, 78);
      const needed = lines.length * (size + 5) + (isSub || isLettered ? 16 : 12);
      if (y - needed < bottomLimit) newPage();
      y -= isStrand ? 14 : 10;
      if (isSub || isLettered) {
        commands.push(isSub ? "1.00 0.93 0.85 rg" : "0.90 0.91 0.92 rg",
          margin + " " + (y - lines.length * (size + 5) - 4) + " " + contentWidth + " " + (lines.length * (size + 5) + 12) + " re f");
        if (isSub) commands.push("0.98 0.45 0.09 rg", margin + " " + (y - lines.length * (size + 5) - 4) + " 6 " + (lines.length * (size + 5) + 12) + " re f");
      }
      for (const line of lines) {
        drawText(line, margin + (isSub || isLettered ? 12 : 0), y, size, true, isStrand ? "0.07 0.07 0.07" : isSub ? "0.26 0.08 0.02" : "0.07 0.07 0.07");
        if (isStrand || (!isSub && !isLettered)) {
          const width = Math.min(contentWidth, ascii(line).length * size * 0.58);
          commands.push("0.07 0.07 0.07 RG", "1.1 w", margin + " " + (y - 4) + " m " + (margin + width) + " " + (y - 4) + " l S");
        }
        y -= size + 5;
      }
      y -= 6;
      continue;
    }
    if (block.type === "heading") {
      const size = block.level === 1 ? 12 : block.level === 2 ? 10.5 : 9.5;
      const gap = block.level === 1 ? 10 : 7;
      if (y - size - gap < bottomLimit) newPage();
      y -= gap;
      for (const line of wrap(block.text, landscape ? 110 : 72)) {
        if (y - size < bottomLimit) newPage();
        const centred = options.variant === "scheme" || (options.variant === "exam" && block.level <= 3 && !/^Section |^INSTRUCTIONS|^MARKING|^Assessment blueprint/.test(line));
        const headingX = centred ? Math.max(margin, (pageWidth - line.length * size * 0.58) / 2) : margin;
        commands.push(options.variant === "exam" ? "0.07 0.07 0.07 rg" : "0.08 0.31 0.53 rg", "BT", "/F2 " + size + " Tf", headingX + " " + y + " Td", "(" + pdfText(line) + ") Tj", "ET");
        if (options.variant === "exam" && /^Section |^INSTRUCTIONS TO CANDIDATES/.test(line)) {
          const w = Math.min(contentWidth, line.length * size * 0.58);
          commands.push("0.07 0.07 0.07 RG", "0.9 w", margin + " " + (y - 4) + " m " + (margin + w) + " " + (y - 4) + " l S");
        }
        y -= size + 3;
      }
      y -= 2;
      continue;
    }
    if (block.type === "figure") {
      const figureWidth = Math.min(contentWidth, landscape ? 620 : 500);
      const figureHeight = figureWidth * 0.5625;
      const figureX = margin + (contentWidth - figureWidth) / 2;
      if (y - figureHeight - 14 < bottomLimit) newPage();
      const drawn = svgFigureCommands(block.src, figureX, y, figureWidth, figureHeight);
      if (drawn) {
        commands.push(...drawn);
      } else if (drawPhoto(block.src, figureX, y - figureHeight, figureWidth, figureHeight)) {
        commands.push("0.04 0.31 0.49 RG", "1.4 w", figureX + " " + (y - figureHeight) + " " + figureWidth + " " + figureHeight + " re S");
      } else {
        // Real photo (or unsupported image): a clear coloured figure box
        // with the alt description; the caption paragraph that follows in
        // the document carries the labels, memory hook and credit, so the
        // printed page still teaches even without the photo pixels.
        commands.push("0.93 0.97 1.00 rg", figureX + " " + (y - figureHeight) + " " + figureWidth + " " + figureHeight + " re f");
        commands.push("0.04 0.31 0.49 RG", "1.4 w", figureX + " " + (y - figureHeight) + " " + figureWidth + " " + figureHeight + " re S");
        commands.push("0.04 0.31 0.49 rg", figureX + " " + (y - 30) + " " + figureWidth + " 30 re f");
        commands.push("1 1 1 rg", "BT", "/F2 10 Tf", (figureX + 12) + " " + (y - 20) + " Td", "(" + pdfText("PHOTO FIGURE - see caption below") + ") Tj", "ET");
        let altY = y - 58;
        for (const lineText of wrap(block.alt, 72).slice(0, 8)) {
          commands.push("0.12 0.16 0.21 rg", "BT", "/F1 9.5 Tf", (figureX + 14) + " " + altY + " Td", "(" + pdfText(lineText) + ") Tj", "ET");
          altY -= 15;
        }
        commands.push("0.30 0.38 0.46 rg", "BT", "/F1 8 Tf", (figureX + 14) + " " + (y - figureHeight + 12) + " Td", "(" + pdfText("Photo: Wikimedia Commons - open the document online to view the photograph.") + ") Tj", "ET");
      }
      y -= figureHeight + 10;
      continue;
    }
    if (block.type === "paragraph") {
      const text = (block.bullet ? "- " : "") + block.text;
      if (/^_{20,}$/.test(block.text.trim())) {
        if (y - 18 < bottomLimit) newPage();
        y -= 14;
        commands.push("0.45 0.50 0.56 RG", "0.6 w", margin + " " + y + " m " + (pageWidth - margin) + " " + y + " l S");
        y -= 6;
        continue;
      }
      if (options.variant === "receipt" && /^AMOUNT PAID:/i.test(text)) {
        if (y - 54 < bottomLimit) newPage();
        commands.push("0.91 0.96 0.96 rg", margin + " " + (y - 42) + " " + contentWidth + " 42 re f");
        commands.push("0.02 0.58 0.57 RG", "1.2 w", margin + " " + (y - 42) + " " + contentWidth + " 42 re S");
        commands.push("0.04 0.17 0.29 rg", "BT", "/F2 15 Tf", (margin + 14) + " " + (y - 27) + " Td", "(" + pdfText(text) + ") Tj", "ET");
        y -= 55;
        continue;
      }
      if (options.variant === "receipt" && /^PAYMENT STATUS:/i.test(text)) {
        if (y - 24 < bottomLimit) newPage();
        commands.push("0.88 0.96 0.91 rg", margin + " " + (y - 17) + " 220 22 re f");
        commands.push("0.08 0.43 0.27 rg", "BT", "/F2 8.5 Tf", (margin + 9) + " " + (y - 10) + " Td", "(" + pdfText(text) + ") Tj", "ET");
        y -= 29;
        continue;
      }
      if (isNotes) {
        drawSegmentParagraph(block.segments ?? parsePdfInlineSegments(block.text), block.bullet ? "- " : "", 10.5, 14.5, 86, "0.12 0.16 0.21", block.bullet ? 14 : 0);
        y -= 4;
        continue;
      }
      if (options.variant === "scheme" && text.length > 0 && text.toUpperCase() === text && !block.segments?.some(segment => segment.highlight)) {
        for (const line of wrap(text, landscape ? 128 : 88)) {
          if (y - 12 < bottomLimit) newPage();
          const textX = Math.max(margin, (pageWidth - line.length * 8.3 * 0.52) / 2);
          commands.push("0.12 0.16 0.21 rg", "BT", "/F1 8.3 Tf", textX + " " + y + " Td", "(" + pdfText(line) + ") Tj", "ET");
          y -= 12;
        }
      } else {
        // Marking-scheme colours: questions dark blue, answers green,
        // acceptable answers teal, working purple, marks orange.
        const msLabel = `${block.boldPrefix ?? ""} ${text}`;
        const msColour = /ANSWER\s*:/i.test(msLabel) ? "0.02 0.45 0.25"
          : /All acceptable answers/i.test(msLabel) ? "0.02 0.45 0.45"
          : /^\s*Working/i.test(msLabel.trim()) ? "0.35 0.15 0.55"
          : /Marks awarded/i.test(msLabel) ? "0.71 0.28 0.02"
          : /^\s*Q:/.test(msLabel.trim()) ? "0.04 0.16 0.35"
          : null;
        drawSegmentParagraph(block.segments ?? parsePdfInlineSegments(block.text), block.bullet ? "- " : "", msColour ? 9.2 : 8.3, msColour ? 13 : 12, landscape ? 128 : 88, msColour ?? (options.variant === "receipt" ? "0.20 0.27 0.34" : "0.12 0.16 0.21"));
      }
      y -= 3;
      continue;
    }
    const columnCount = Math.max(1, ...block.rows.map(row => row.length));
    const colWidths = columnCount === 10
      ? [0.04, 0.04, 0.09, 0.13, 0.17, 0.15, 0.11, 0.09, 0.11, 0.07].map(value => value * contentWidth)
      : Array.from({ length: columnCount }, () => contentWidth / columnCount);
    const columnX = (column: number) => margin + colWidths.slice(0, column).reduce((sum, width) => sum + width, 0);
    const fontSize = columnCount >= 10 ? 5.7 : columnCount >= 7 ? 5.8 : columnCount >= 5 ? 6.4 : 7.1;
    const header = block.rows[0];
    const drawRow = (row: string[], isHeader: boolean, zebra: boolean) => {
      const cells = Array.from({ length: columnCount }, (_, i) => row[i] ?? "");
      let wrapped = cells.map((cell, index) => wrap(cell, Math.max(8, Math.floor(colWidths[index] / (fontSize * 0.53)))));
      // A single very long cell must not overflow the page: draw the row
      // in line-chunks, continuing on the next page.
      const maxLinesPerChunk = Math.max(4, Math.floor((topLimit - bottomLimit - 30) / (fontSize + 3)));
      if (!isHeader && Math.max(...wrapped.map(lines => lines.length)) > maxLinesPerChunk) {
        const chunks = Math.ceil(Math.max(...wrapped.map(lines => lines.length)) / maxLinesPerChunk);
        for (let chunk = 0; chunk < chunks; chunk++) {
          const part = wrapped.map(lines => lines.slice(chunk * maxLinesPerChunk, (chunk + 1) * maxLinesPerChunk).join(" "));
          drawRow(part, false, zebra);
          if (chunk < chunks - 1) { newPage(); if (header) drawRow(header, true, false); }
        }
        return;
      }
      const rowHeight = Math.max(22, Math.max(...wrapped.map(lines => lines.length)) * (fontSize + 3) + 10);
      if (y - rowHeight < bottomLimit) newPage();
      if (isHeader) commands.push(options.variant === "receipt" ? "0.86 0.93 0.95 rg" : "0.88 0.93 0.97 rg", margin + " " + (y - rowHeight) + " " + contentWidth + " " + rowHeight + " re f");
      else if (zebra) commands.push("0.96 0.97 0.98 rg", margin + " " + (y - rowHeight) + " " + contentWidth + " " + rowHeight + " re f");
      commands.push("0.70 0.76 0.82 RG", "0.45 w");
      for (let c = 0; c <= columnCount; c++) {
        const x = columnX(c);
        commands.push(x + " " + (y - rowHeight) + " m " + x + " " + y + " l S");
      }
      commands.push(margin + " " + (y - rowHeight) + " m " + (margin + contentWidth) + " " + (y - rowHeight) + " l S");
      for (let c = 0; c < columnCount; c++) {
        const lines = wrapped[c];
        let textY = y - 10;
        for (const line of lines) {
          commands.push(isHeader ? (options.variant === "receipt" ? "0.02 0.36 0.39 rg" : "0.07 0.24 0.40 rg") : "0.12 0.16 0.21 rg", "BT", (isHeader ? "/F2 " : "/F1 ") + fontSize + " Tf", (columnX(c) + 4) + " " + textY + " Td", "(" + pdfText(line) + ") Tj", "ET");
          textY -= fontSize + 3;
        }
      }
      y -= rowHeight;
    };
    const rowHeightFor = (row: string[]) => {
      const cells = Array.from({ length: columnCount }, (_, i) => row[i] ?? "");
      return Math.max(22, Math.max(...cells.map((cell, index) => wrap(cell, Math.max(8, Math.floor(colWidths[index] / (fontSize * 0.53)))).length)) * (fontSize + 3) + 10);
    };
    if (header) drawRow(header, true, false);
    for (let r = 1; r < block.rows.length; r++) {
      const row = block.rows[r];
      const requiredHeight = rowHeightFor(row);
      if (y - requiredHeight < bottomLimit) {
        newPage();
        if (header) drawRow(header, true, false);
      }
      drawRow(row, false, r % 2 === 0);
    }
    y -= 8;
  }
  finishPage();

  const objects: Array<string | Buffer> = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  objects[5] = "<< /Type /Font /Subtype /Type1 /BaseFont /ZapfDingbats >>";
  const refs: string[] = [];
  pages.forEach((page, index) => {
    const pageId = 6 + index * 2;
    const streamId = pageId + 1;
    refs.push(pageId + " 0 R");
    const footer = isNotes && notesParsed
      ? ["0.35 0.32 0.28 rg", "BT", "/F2 7.5 Tf", margin + " 26 Td", "(" + pdfText(notesParsed.cover.footerLabel) + ") Tj", "ET",
         "0.35 0.32 0.28 rg", "BT", "/F1 7.5 Tf", (pageWidth / 2 - 58) + " 26 Td", "(schemes.briantech.eu.cc) Tj", "ET",
         "0.35 0.32 0.28 rg", "BT", "/F2 7.5 Tf", (pageWidth - margin - 52) + " 26 Td", "(Page | " + (index + 1) + ") Tj", "ET"]
      : options.variant === "exam"
      ? ["0.07 0.07 0.07 rg", "BT", "/F1 8 Tf", margin + " 26 Td", "(" + pdfText(index === pages.length - 1 ? "This is the last printed page." : "Turn over") + ") Tj", "ET",
         "0.07 0.07 0.07 rg", "BT", "/F2 8 Tf", (pageWidth / 2 - 30) + " 26 Td", "(" + pdfText("Page " + (index + 1) + " of " + pages.length) + ") Tj", "ET",
         "0.55 0.61 0.67 rg", "BT", "/F1 7 Tf", (pageWidth - margin - 120) + " 26 Td", "(" + pdfText("BY BRITECH") + ") Tj", "ET"]
      : ["0.55 0.61 0.67 rg", "BT", "/F1 7 Tf", margin + " 22 Td", "(" + pdfText("BY BRITECH  |  BRITECH EDU RESOURCES") + ") Tj", "ET",
         "0.55 0.61 0.67 rg", "BT", "/F1 7 Tf", (pageWidth - margin - 72) + " 22 Td", "(Page " + (index + 1) + " of " + pages.length + ") Tj", "ET"];
    const stream = [...page, ...footer].join("\n");
    const xobjects = imageObjects.length ? " /XObject << " + imageObjects.map((item, i) => "/" + item.name + " " + (6 + pages.length * 2 + 1 + i) + " 0 R").join(" ") + " >>" : "";
    objects[pageId] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pageWidth + " " + pageHeight + "] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >>" + xobjects + " >> /Contents " + streamId + " 0 R >>";
    objects[streamId] = "<< /Length " + Buffer.byteLength(stream, "ascii") + " >>\nstream\n" + stream + "\nendstream";
  });
  objects[2] = "<< /Type /Pages /Kids [" + refs.join(" ") + "] /Count " + pages.length + " >>";
  const infoId = 6 + pages.length * 2;
  objects[infoId] = "<< /Title (" + pdfText(options.title) + ") /Author (BRITECH EDU RESOURCES) /Subject (CBE teaching and learning resource) /Creator (BRITECH PDF exporter) >>";
  imageObjects.forEach((item, i) => {
    const id = infoId + 1 + i;
    objects[id] = Buffer.concat([
      Buffer.from("<< /Type /XObject /Subtype /Image /Width " + item.image.width + " /Height " + item.image.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + item.image.data.length + " >>\nstream\n", "ascii"),
      item.image.data,
      Buffer.from("\nendstream", "ascii"),
    ]);
  });
  const chunks: Buffer[] = [Buffer.from("%PDF-1.4\n", "ascii")];
  let byteLength = chunks[0].length;
  const offsets = [0];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = byteLength;
    const header = Buffer.from(id + " 0 obj\n", "ascii");
    const body = Buffer.isBuffer(objects[id]) ? objects[id] as Buffer : Buffer.from(objects[id] as string, "ascii");
    const footer = Buffer.from("\nendobj\n", "ascii");
    chunks.push(header, body, footer);
    byteLength += header.length + body.length + footer.length;
  }
  const xref = byteLength;
  let tail = "xref\n0 " + objects.length + "\n0000000000 65535 f \n";
  for (let id = 1; id < objects.length; id++) tail += String(offsets[id]).padStart(10, "0") + " 00000 n \n";
  tail += "trailer\n<< /Size " + objects.length + " /Root 1 0 R /Info " + infoId + " 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
  chunks.push(Buffer.from(tail, "ascii"));
  return Buffer.concat(chunks);
}

export function safePdfFileName(title: string): string {
  const safe = ascii(title).replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 90).replace(/-+$/, "");
  return (safe || "britech-document") + ".pdf";
}
