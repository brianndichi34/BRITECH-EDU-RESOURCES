import { sanitizeGeneratedContent } from "../../shared/schemeContent";
export type PdfOptions = { title: string; subtitle?: string; content: string; orientation?: "portrait" | "landscape"; variant?: "standard" | "receipt" | "scheme" };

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
  return /scheme|annual teaching plan/i.test(`${documentType ?? ""} ${title ?? ""}`);
}

export function purchasedDocumentPdfOptions(input: PurchaseDocumentPdfInput): PdfOptions {
  const scheme = isSchemeDocument(input.documentType, input.title);
  return {
    title: scheme ? "" : input.title,
    subtitle: scheme ? undefined : [input.grade, input.subject, "BRITECH EDU RESOURCES"].filter(Boolean).join(" · "),
    content: input.content,
    orientation: scheme ? "landscape" : "portrait",
    variant: scheme ? "scheme" : "standard",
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
    .replace(/\u2713/g, "Yes").replace(/\u2717/g, "No")
    .replace(/\u00A0/g, " ").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "?");
}
function pdfText(value: string): string {
  return ascii(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}
function cleanMarkup(value: string): string {
  return ascii(value).replace(/\*\*/g, "").replace(/(^|\s)\*(\S[^*]*\S)\*/g, "$1$2").replace(/`/g, "")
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
type Block =
  | { type: "heading"; text: string; level: number }
  | { type: "paragraph"; text: string; bullet?: boolean }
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
    const image = /^!\[([^\]]*)\]\((data:image\/(?:svg\+xml|png|jpeg)[^)\s]*|https:\/\/commons\.wikimedia\.org\/[^)\s]+)\)$/.exec(line);
    if (image) { blocks.push({ type: "figure", alt: image[1], src: image[2] }); continue; }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) { blocks.push({ type: "heading", text: cleanMarkup(heading[2]), level: heading[1].length }); continue; }
    const bullet = /^[-*+]\s+(.*)$/.exec(line) || /^\d+[.)]\s+(.*)$/.exec(line);
    blocks.push({ type: "paragraph", text: cleanMarkup(bullet ? bullet[1] : line), bullet: !!bullet });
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

/** Generates a paginated, print-ready PDF with real table cells and repeating table headers. */
export function createPdfBuffer(options: PdfOptions): Buffer {
  const landscape = options.orientation === "landscape";
  const pageWidth = landscape ? 842 : 595;
  const pageHeight = landscape ? 595 : 842;
  const margin = landscape ? 34 : 42;
  const contentWidth = pageWidth - margin * 2;
  const topLimit = pageHeight - 54;
  const bottomLimit = 48;
  const pages: string[][] = [];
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
    if (options.variant !== "scheme") {
      commands.push("0.07 0.24 0.40 rg", "BT", "/F2 9 Tf", margin + " " + (pageHeight - 27) + " Td", "(" + pdfText("BRITECH EDU RESOURCES") + ") Tj", "ET");
      commands.push("0.78 0.84 0.89 RG", margin + " " + (pageHeight - 37) + " m " + (pageWidth - margin) + " " + (pageHeight - 37) + " l S");
    }
    y = options.variant === "scheme" ? pageHeight - 48 : topLimit;
    if (pageIndex === 0 && options.variant !== "scheme") {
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

  startPage(0);
  const blocks = parseBlocks(sanitizeGeneratedContent(options.content));
  for (const block of blocks) {
    if (block.type === "heading") {
      const size = block.level === 1 ? 12 : block.level === 2 ? 10.5 : 9.5;
      const gap = block.level === 1 ? 10 : 7;
      if (y - size - gap < bottomLimit) newPage();
      y -= gap;
      for (const line of wrap(block.text, landscape ? 110 : 72)) {
        if (y - size < bottomLimit) newPage();
        const headingX = options.variant === "scheme" ? Math.max(margin, (pageWidth - line.length * size * 0.52) / 2) : margin;
        commands.push("0.08 0.31 0.53 rg", "BT", "/F2 " + size + " Tf", headingX + " " + y + " Td", "(" + pdfText(line) + ") Tj", "ET");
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
      const lines = wrap(text, landscape ? 128 : 88);
      for (const line of lines) {
        if (y - 12 < bottomLimit) newPage();
        const centered = options.variant === "scheme" && line.length > 0 && line.toUpperCase() === line;
        const textX = centered ? Math.max(margin, (pageWidth - line.length * 8.3 * 0.52) / 2) : margin;
        commands.push(options.variant === "receipt" ? "0.20 0.27 0.34 rg" : "0.12 0.16 0.21 rg", "BT", "/F1 8.3 Tf", textX + " " + y + " Td", "(" + pdfText(line) + ") Tj", "ET");
        y -= 12;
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

  const objects: string[] = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  const refs: string[] = [];
  pages.forEach((page, index) => {
    const pageId = 5 + index * 2;
    const streamId = pageId + 1;
    refs.push(pageId + " 0 R");
    const footer = ["0.55 0.61 0.67 rg", "BT", "/F1 7 Tf", margin + " 22 Td", "(" + pdfText("BY BRITECH  |  BRITECH EDU RESOURCES") + ") Tj", "ET",
      "0.55 0.61 0.67 rg", "BT", "/F1 7 Tf", (pageWidth - margin - 72) + " 22 Td", "(Page " + (index + 1) + " of " + pages.length + ") Tj", "ET"];
    const stream = [...page, ...footer].join("\n");
    objects[pageId] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pageWidth + " " + pageHeight + "] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents " + streamId + " 0 R >>";
    objects[streamId] = "<< /Length " + Buffer.byteLength(stream, "ascii") + " >>\nstream\n" + stream + "\nendstream";
  });
  objects[2] = "<< /Type /Pages /Kids [" + refs.join(" ") + "] /Count " + pages.length + " >>";
  const infoId = 5 + pages.length * 2;
  objects[infoId] = "<< /Title (" + pdfText(options.title) + ") /Author (BRITECH EDU RESOURCES) /Subject (CBE teaching and learning resource) /Creator (BRITECH PDF exporter) >>";
  let output = "%PDF-1.4\n";
  const offsets = [0];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = Buffer.byteLength(output, "ascii");
    output += id + " 0 obj\n" + objects[id] + "\nendobj\n";
  }
  const xref = Buffer.byteLength(output, "ascii");
  output += "xref\n0 " + objects.length + "\n0000000000 65535 f \n";
  for (let id = 1; id < objects.length; id++) output += String(offsets[id]).padStart(10, "0") + " 00000 n \n";
  output += "trailer\n<< /Size " + objects.length + " /Root 1 0 R /Info " + infoId + " 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
  return Buffer.from(output, "ascii");
}

export function safePdfFileName(title: string): string {
  const safe = ascii(title).replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 90).replace(/-+$/, "");
  return (safe || "britech-document") + ".pdf";
}
