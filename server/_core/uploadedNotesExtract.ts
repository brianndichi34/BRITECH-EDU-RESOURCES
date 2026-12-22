/**
 * Text extraction for uploaded notes: txt/md/csv, docx, pdf and zip
 * (including nested supported files). Implemented with Node built-ins
 * only — a minimal ZIP central-directory parser (store + deflate) and
 * a small PDF content-stream text extractor — so uploads need no new
 * dependencies. All sizes are bounded and unsafe zip entry names are
 * skipped (zip-slip safe: nothing is ever written to disk).
 */
import { inflateRawSync, inflateSync } from "node:zlib";

export type ExtractedNotes = {
  text: string;
  /** "txt" | "md" | "csv" | "docx" | "pdf" | "zip" */
  format: string;
  /** For zip uploads: the entry names that contributed text. */
  entries?: string[];
};

export type UploadedNotesFile = {
  fileName: string;
  mimeType?: string | null;
  buffer: Buffer | Uint8Array | ArrayBuffer;
};

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_ZIP_ENTRIES = 200;
export const MAX_ENTRY_BYTES = 15 * 1024 * 1024;
export const MAX_TOTAL_EXTRACTED_BYTES = 40 * 1024 * 1024;
export const MAX_EXTRACTED_CHARS = 2_000_000;
const MAX_ZIP_DEPTH = 3;

const SUPPORTED_EXTENSIONS = new Set([
  "txt",
  "text",
  "md",
  "markdown",
  "csv",
  "docx",
  "pdf",
  "zip",
]);

const MIME_FORMATS: Record<string, string> = {
  "text/plain": "txt",
  "text/markdown": "md",
  "text/csv": "csv",
  "application/pdf": "pdf",
  "application/zip": "zip",
  "application/x-zip-compressed": "zip",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
};

function toBuffer(input: Buffer | Uint8Array | ArrayBuffer): Buffer {
  if (Buffer.isBuffer(input)) return input;
  if (input instanceof ArrayBuffer) return Buffer.from(input);
  return Buffer.from(input.buffer, input.byteOffset, input.byteLength);
}

function extensionOf(fileName: string): string {
  const match = fileName.toLowerCase().match(/\.([a-z0-9]+)$/);
  return match ? match[1] : "";
}

function detectFormat(
  fileName: string,
  mimeType: string | null | undefined,
  buffer: Buffer
): string {
  const ext = extensionOf(fileName);
  if (SUPPORTED_EXTENSIONS.has(ext)) {
    if (ext === "text") return "txt";
    if (ext === "markdown") return "md";
    return ext;
  }
  const mime = (mimeType ?? "").split(";")[0].trim().toLowerCase();
  if (MIME_FORMATS[mime]) return MIME_FORMATS[mime];
  if (buffer.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  if (buffer.length > 4 && buffer.readUInt32LE(0) === 0x04034b50) return "zip";
  throw new Error(
    `Unsupported file type${ext ? ` (.${ext})` : ""}. Upload a PDF, DOCX, TXT, MD, CSV or ZIP file.`
  );
}

function cleanExtractedText(text: string): string {
  const cleaned = text
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (cleaned.length > MAX_EXTRACTED_CHARS) {
    throw new Error(
      "The extracted text is too large. Split the document into smaller files and upload again."
    );
  }
  return cleaned;
}

function decodeTextFile(buffer: Buffer, fileName: string): string {
  if (buffer.includes(0)) {
    throw new Error(
      `"${fileName}" does not look like a text file. Upload a PDF, DOCX, TXT, MD, CSV or ZIP file.`
    );
  }
  return cleanExtractedText(buffer.toString("utf8").replace(/^\uFEFF/, ""));
}

/* ------------------------------------------------------------------ */
/* Minimal ZIP reader (central directory, store + deflate)             */
/* ------------------------------------------------------------------ */

type ZipEntry = {
  name: string;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
  encrypted: boolean;
  isDirectory: boolean;
};

function readZipEntries(buffer: Buffer): ZipEntry[] {
  // End of central directory record: scan the last 64KiB (+ comment).
  const scanStart = Math.max(0, buffer.length - (65536 + 22));
  let eocd = -1;
  for (let i = buffer.length - 22; i >= scanStart; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1)
    throw new Error(
      "This ZIP file is damaged or incomplete (no central directory found)."
    );

  const entryCount = buffer.readUInt16LE(eocd + 10);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  if (entryCount === 0xffff || centralOffset === 0xffffffff) {
    throw new Error(
      "ZIP64 archives are not supported. Re-zip the files as a standard ZIP and upload again."
    );
  }
  if (entryCount > MAX_ZIP_ENTRIES) {
    throw new Error(
      `This ZIP contains too many files (limit ${MAX_ZIP_ENTRIES}). Split it into smaller uploads.`
    );
  }

  const entries: ZipEntry[] = [];
  let offset = centralOffset;
  for (let i = 0; i < entryCount; i += 1) {
    if (
      offset + 46 > buffer.length ||
      buffer.readUInt32LE(offset) !== 0x02014b50
    ) {
      throw new Error(
        "This ZIP file is damaged (bad central directory entry)."
      );
    }
    const flags = buffer.readUInt16LE(offset + 8);
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);
    if (
      compressedSize === 0xffffffff ||
      uncompressedSize === 0xffffffff ||
      localHeaderOffset === 0xffffffff
    ) {
      throw new Error(
        "ZIP64 archives are not supported. Re-zip the files as a standard ZIP and upload again."
      );
    }
    const name = buffer
      .subarray(offset + 46, offset + 46 + nameLength)
      .toString("utf8");
    entries.push({
      name,
      method,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
      encrypted: (flags & 0x1) !== 0,
      isDirectory: name.endsWith("/") || name.endsWith("\\"),
    });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function extractZipEntry(buffer: Buffer, entry: ZipEntry): Buffer {
  if (entry.encrypted) {
    throw new Error(
      `"${entry.name}" is password-protected. Remove the password and upload again.`
    );
  }
  if (entry.uncompressedSize > MAX_ENTRY_BYTES) {
    throw new Error(
      `"${entry.name}" is too large once extracted (limit ${Math.round(MAX_ENTRY_BYTES / 1024 / 1024)} MB per file).`
    );
  }
  const offset = entry.localHeaderOffset;
  if (
    offset + 30 > buffer.length ||
    buffer.readUInt32LE(offset) !== 0x04034b50
  ) {
    throw new Error("This ZIP file is damaged (bad local file header).");
  }
  const nameLength = buffer.readUInt16LE(offset + 26);
  const extraLength = buffer.readUInt16LE(offset + 28);
  const dataStart = offset + 30 + nameLength + extraLength;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > buffer.length)
    throw new Error("This ZIP file is damaged (truncated entry data).");
  const compressed = buffer.subarray(dataStart, dataEnd);
  if (entry.method === 0) return Buffer.from(compressed);
  if (entry.method === 8) {
    try {
      return inflateRawSync(compressed, { maxOutputLength: MAX_ENTRY_BYTES });
    } catch {
      throw new Error(
        `"${entry.name}" could not be decompressed. The ZIP file may be damaged.`
      );
    }
  }
  throw new Error(
    `"${entry.name}" uses an unsupported ZIP compression method (${entry.method}). Re-zip it with standard compression.`
  );
}

/** Zip-slip safe display name, or null for unsafe/hidden entries. */
function safeEntryName(name: string): string | null {
  const normalized = name.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || /^[a-z]:/i.test(normalized)) return null;
  const parts = normalized.split("/").filter(part => part && part !== ".");
  if (parts.some(part => part === "..")) return null;
  if (parts.some(part => part === "__MACOSX" || part.startsWith(".")))
    return null;
  return parts.join("/");
}

/* ------------------------------------------------------------------ */
/* DOCX (word/document.xml -> paragraphs)                              */
/* ------------------------------------------------------------------ */

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function docxXmlToText(xml: string): string {
  const paragraphs: string[] = [];
  const paragraphText = (body: string) =>
    body
      .replace(/<w:tab(?:\s[^>]*)?\/>/g, "\t")
      .replace(/<w:br(?:\s[^>]*)?\/>/g, "\n")
      .replace(
        /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g,
        (_, inner) => `\u0002${inner}\u0003`
      )
      .replace(/<[^>]+>/g, "")
      .replace(/\u0002([^\u0003]*)\u0003/g, (_, inner) =>
        decodeXmlEntities(inner)
      )
      .trim();

  // Scan in document order: a table row (tab-separated cells) or a
  // paragraph. The row alternative matches first, so cell paragraphs
  // are not repeated.
  const blockRe =
    /<w:tr[\s>][\s\S]*?<\/w:tr>|<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>|<w:p(?:\s[^>]*)?\/>/g;
  for (const block of xml.matchAll(blockRe)) {
    const raw = block[0];
    if (raw.startsWith("<w:tr")) {
      const cells = [...raw.matchAll(/<w:tc[\s>][\s\S]*?<\/w:tc>/g)].map(cell =>
        [...cell[0].matchAll(/<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g)]
          .map(paragraph => paragraphText(paragraph[1]))
          .filter(Boolean)
          .join(" ")
      );
      const row = cells.join("\t").trim();
      if (row) paragraphs.push(row);
      continue;
    }
    const body = block[1] ?? "";
    const style = body.match(/<w:pStyle\s+w:val="([^"]+)"/)?.[1] ?? "";
    const headingLevel = style.match(/heading\s*([1-6])/i)?.[1];
    const trimmed = paragraphText(body);
    if (!trimmed) continue;
    paragraphs.push(
      headingLevel ? `${"#".repeat(Number(headingLevel))} ${trimmed}` : trimmed
    );
  }

  // Fallback: no paragraph structure matched (unusual producer).
  if (paragraphs.length === 0) {
    const texts = [...xml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map(
      match => decodeXmlEntities(match[1])
    );
    if (texts.length > 0) paragraphs.push(texts.join(" "));
  }
  return cleanExtractedText(paragraphs.join("\n\n"));
}

function extractDocx(buffer: Buffer, fileName: string): string {
  let entries: ZipEntry[];
  try {
    entries = readZipEntries(buffer);
  } catch {
    throw new Error(
      `"${fileName}" is not a readable DOCX file. Save it again as .docx and upload.`
    );
  }
  const documentEntry = entries.find(
    entry => entry.name.replace(/\\/g, "/") === "word/document.xml"
  );
  if (!documentEntry) {
    throw new Error(
      `"${fileName}" is not a readable DOCX file (word/document.xml missing). Save it again as .docx and upload.`
    );
  }
  const xml = extractZipEntry(buffer, documentEntry).toString("utf8");
  const text = docxXmlToText(xml);
  if (!text)
    throw new Error(
      `No text could be extracted from "${fileName}". The document may be empty or image-only.`
    );
  return text;
}

/* ------------------------------------------------------------------ */
/* PDF (content-stream Tj / TJ / ' / " text, FlateDecode streams)      */
/* ------------------------------------------------------------------ */

/** Decode a PDF literal string body (escapes already isolated). */
function decodePdfLiteral(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i += 1) {
    const char = raw[i];
    if (char !== "\\") {
      out += char;
      continue;
    }
    const next = raw[i + 1];
    if (next === undefined) break;
    if (next === "n") {
      out += "\n";
      i += 1;
    } else if (next === "r") {
      out += "\r";
      i += 1;
    } else if (next === "t") {
      out += "\t";
      i += 1;
    } else if (next === "b") {
      out += "\b";
      i += 1;
    } else if (next === "f") {
      out += "\f";
      i += 1;
    } else if (next === "(" || next === ")" || next === "\\") {
      out += next;
      i += 1;
    } else if (next === "\n") {
      i += 1;
    } else if (next === "\r") {
      i += raw[i + 2] === "\n" ? 2 : 1;
    } else if (/[0-7]/.test(next)) {
      let octal = next;
      while (
        octal.length < 3 &&
        /[0-7]/.test(raw[i + 1 + octal.length] ?? "")
      ) {
        octal += raw[i + 1 + octal.length];
      }
      out += String.fromCharCode(parseInt(octal, 8));
      i += octal.length;
    } else {
      out += next;
      i += 1;
    }
  }
  return out;
}

function decodePdfHex(hex: string): string {
  const cleaned = hex.replace(/[^0-9a-fA-F]/g, "");
  const padded = cleaned.length % 2 ? `${cleaned}0` : cleaned;
  const bytes = Buffer.from(padded, "hex");
  // UTF-16BE (with or without BOM) is common for hex strings.
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return Buffer.from(bytes.subarray(2)).swap16().toString("utf16le");
  }
  if (bytes.length >= 4 && bytes[0] === 0 && bytes[2] === 0) {
    return Buffer.from(bytes).swap16().toString("utf16le");
  }
  return bytes.toString("latin1");
}

type PdfToken =
  | { kind: "string"; value: string }
  | { kind: "array"; value: Array<string | number> }
  | { kind: "number"; value: number }
  | { kind: "operator"; value: string };

function tokenizePdfContent(content: string): PdfToken[] {
  const tokens: PdfToken[] = [];
  let i = 0;
  const readLiteral = (start: number): { value: string; end: number } => {
    let depth = 1;
    let j = start + 1;
    let raw = "";
    while (j < content.length && depth > 0) {
      const char = content[j];
      if (char === "\\") {
        raw += char + (content[j + 1] ?? "");
        j += 2;
        continue;
      }
      if (char === "(") depth += 1;
      if (char === ")") {
        depth -= 1;
        if (depth === 0) break;
      }
      raw += char;
      j += 1;
    }
    return { value: decodePdfLiteral(raw), end: j + 1 };
  };

  while (i < content.length) {
    const char = content[i];
    if (/\s/.test(char)) {
      i += 1;
      continue;
    }
    if (char === "%") {
      while (i < content.length && content[i] !== "\n") i += 1;
      continue;
    }
    if (char === "(") {
      const literal = readLiteral(i);
      tokens.push({ kind: "string", value: literal.value });
      i = literal.end;
      continue;
    }
    if (char === "<" && content[i + 1] !== "<") {
      const end = content.indexOf(">", i);
      if (end === -1) break;
      tokens.push({
        kind: "string",
        value: decodePdfHex(content.slice(i + 1, end)),
      });
      i = end + 1;
      continue;
    }
    if (char === "[") {
      const items: Array<string | number> = [];
      i += 1;
      while (i < content.length && content[i] !== "]") {
        if (content[i] === "(") {
          const literal = readLiteral(i);
          items.push(literal.value);
          i = literal.end;
        } else if (content[i] === "<" && content[i + 1] !== "<") {
          const end = content.indexOf(">", i);
          if (end === -1) {
            i = content.length;
            break;
          }
          items.push(decodePdfHex(content.slice(i + 1, end)));
          i = end + 1;
        } else {
          const number = content.slice(i).match(/^[+-]?\d+(?:\.\d+)?/);
          if (number) {
            items.push(Number(number[0]));
            i += number[0].length;
          } else {
            i += 1;
          }
        }
      }
      i += 1; // closing ]
      tokens.push({ kind: "array", value: items });
      continue;
    }
    const word =
      content.slice(i).match(/^[^\s<>()[\]{}/%]+/) ??
      content.slice(i).match(/^\/[^\s<>()[\]{}/%]+/);
    if (word) {
      const value = word[0];
      if (/^[+-]?\d+(?:\.\d+)?$/.test(value))
        tokens.push({ kind: "number", value: Number(value) });
      else if (!value.startsWith("/")) tokens.push({ kind: "operator", value });
      i += value.length;
      continue;
    }
    // Names (/F1), dict markers and anything else: skip one char/word.
    const name = content.slice(i).match(/^\/[^\s<>()[\]{}/%]*/);
    i += name ? name[0].length : 1;
  }
  return tokens;
}

function pdfContentToText(content: string): string {
  const tokens = tokenizePdfContent(content);
  const parts: string[] = [];
  let previous: PdfToken | undefined;
  for (const token of tokens) {
    if (token.kind === "operator") {
      if (
        (token.value === "Tj" || token.value === "'" || token.value === '"') &&
        previous?.kind === "string"
      ) {
        parts.push(previous.value);
        if (token.value !== "Tj") parts.push("\n");
      } else if (token.value === "TJ" && previous?.kind === "array") {
        for (const item of previous.value) {
          if (typeof item === "string") parts.push(item);
          // Large negative kern adjustments are word gaps in TJ arrays.
          else if (item < -180) parts.push(" ");
        }
      } else if (["Td", "TD", "T*", "ET"].includes(token.value)) {
        parts.push("\n");
      }
    }
    previous = token;
  }
  return parts.join("");
}

function printableStrings(buffer: Buffer): string {
  const matches = buffer.toString("latin1").match(/[\x20-\x7E\t]{6,}/g) ?? [];
  return (
    matches
      .map(line => line.trim())
      // Only sentence-like strings: PDF structure (objects, dictionaries,
      // operators) must never be mistaken for document text.
      .filter(
        line => line.split(/\s+/).length >= 3 && /[A-Za-z]{3,}/.test(line)
      )
      .filter(line => !/[<>{}]/.test(line) && !/\/[A-Za-z]/.test(line))
      .filter(
        line =>
          !/^(?:%PDF|\d+ \d+ obj|endobj|stream|endstream|xref|trailer|startxref)/.test(
            line
          )
      )
      .join("\n")
  );
}

function extractPdf(buffer: Buffer, fileName: string): string {
  const latin = buffer.toString("latin1");
  if (!latin.startsWith("%PDF-")) {
    throw new Error(
      `"${fileName}" is not a readable PDF file. Save it again as .pdf and upload.`
    );
  }
  if (/\/Encrypt\b/.test(latin)) {
    throw new Error(
      `"${fileName}" is password-protected (encrypted PDF). Remove the password and upload again.`
    );
  }

  const texts: string[] = [];
  const streamRe = /stream\r?\n|stream\r|stream\n/g;
  let match: RegExpExecArray | null;
  while ((match = streamRe.exec(latin)) !== null) {
    const dataStart = match.index + match[0].length;
    const dataEnd = latin.indexOf("endstream", dataStart);
    if (dataEnd === -1) break;
    streamRe.lastIndex = dataEnd + "endstream".length;
    const dictionary = latin.slice(
      Math.max(0, match.index - 1024),
      match.index
    );
    const raw = buffer.subarray(dataStart, dataEnd);
    let decoded: Buffer | null = null;
    if (/\/FlateDecode\b/.test(dictionary)) {
      try {
        decoded = inflateSync(raw, { maxOutputLength: MAX_ENTRY_BYTES });
      } catch {
        try {
          decoded = inflateRawSync(raw, { maxOutputLength: MAX_ENTRY_BYTES });
        } catch {
          decoded = null;
        }
      }
    } else if (!/\/Filter\b/.test(dictionary)) {
      decoded = Buffer.from(raw);
    }
    if (!decoded) continue;
    const text = pdfContentToText(decoded.toString("latin1"));
    if (text.trim()) texts.push(text);
  }

  let text = cleanExtractedText(
    texts
      .join("\n")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/ *\n */g, "\n")
  );
  if (text.replace(/[^A-Za-z0-9]/g, "").length < 20) {
    // Fallback: readable strings anywhere in the file.
    const fallback = cleanExtractedText(printableStrings(buffer));
    if (fallback.replace(/[^A-Za-z0-9]/g, "").length >= 20) text = fallback;
  }
  if (text.replace(/[^A-Za-z0-9]/g, "").length < 20) {
    throw new Error(
      `No text could be extracted from "${fileName}". It may be a scanned or image-only PDF — upload a text-based PDF, DOCX or TXT version instead.`
    );
  }
  return text;
}

/* ------------------------------------------------------------------ */
/* ZIP of documents + main entry point                                 */
/* ------------------------------------------------------------------ */

function extractZip(
  buffer: Buffer,
  depth: number,
  budget: { totalBytes: number }
): { text: string; entries: string[] } {
  if (depth > MAX_ZIP_DEPTH) {
    throw new Error(
      "This ZIP contains ZIP files nested too deeply. Unzip them and upload the documents directly."
    );
  }
  const zipEntries = readZipEntries(buffer);
  const sections: string[] = [];
  const included: string[] = [];

  for (const entry of zipEntries) {
    if (entry.isDirectory) continue;
    const safeName = safeEntryName(entry.name);
    if (!safeName) continue; // unsafe (zip-slip) or hidden entry
    const ext = extensionOf(safeName);
    if (!SUPPORTED_EXTENSIONS.has(ext)) continue; // skip images etc.
    budget.totalBytes += entry.uncompressedSize;
    if (budget.totalBytes > MAX_TOTAL_EXTRACTED_BYTES) {
      throw new Error(
        "This ZIP extracts to too much data. Split it into smaller uploads."
      );
    }
    const data = extractZipEntry(buffer, entry);
    const nested = extractBuffer(safeName, undefined, data, depth + 1, budget);
    if (!nested.text.trim()) continue;
    included.push(
      safeName,
      ...(nested.entries ?? []).map(name => `${safeName} > ${name}`)
    );
    sections.push(`## ${safeName}\n\n${nested.text}`);
  }

  if (sections.length === 0) {
    throw new Error(
      "No readable documents were found in this ZIP. Include PDF, DOCX, TXT, MD or CSV files."
    );
  }
  return { text: cleanExtractedText(sections.join("\n\n")), entries: included };
}

function extractBuffer(
  fileName: string,
  mimeType: string | null | undefined,
  buffer: Buffer,
  depth: number,
  budget: { totalBytes: number }
): ExtractedNotes {
  if (buffer.length === 0)
    throw new Error(
      `"${fileName}" is empty. Choose a file with notes and upload again.`
    );
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error(
      `"${fileName}" is too large (limit ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB). Split it into smaller files.`
    );
  }
  const format = detectFormat(fileName, mimeType, buffer);
  switch (format) {
    case "txt":
    case "md":
    case "csv": {
      const text = decodeTextFile(buffer, fileName);
      if (!text) throw new Error(`"${fileName}" contains no readable text.`);
      return { text, format };
    }
    case "docx":
      return { text: extractDocx(buffer, fileName), format };
    case "pdf":
      return { text: extractPdf(buffer, fileName), format };
    case "zip": {
      const { text, entries } = extractZip(buffer, depth, budget);
      return { text, format, entries };
    }
    default:
      throw new Error(
        `Unsupported file type. Upload a PDF, DOCX, TXT, MD, CSV or ZIP file.`
      );
  }
}

/**
 * Extract plain text (markdown-flavoured for docx headings and zip
 * entry titles) from an uploaded notes file.
 */
export async function extractUploadedNotesText(
  file: UploadedNotesFile
): Promise<ExtractedNotes> {
  const buffer = toBuffer(file.buffer);
  return extractBuffer(file.fileName || "upload", file.mimeType, buffer, 0, {
    totalBytes: 0,
  });
}
