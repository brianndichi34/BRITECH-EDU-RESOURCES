/**
 * BRITECH-generated marking scheme from an official KNEC question paper.
 *
 * The official paper PDF is read by the configured AI (Gemini) and a
 * marking scheme is written in official style: each question, then the
 * answer in a different colour, ALL acceptable answers (more than the
 * number requested, so any correct combination earns the marks), full
 * working for Mathematics, and how marks are awarded.
 *
 * Honesty: this is a BRITECH marking scheme prepared from the official
 * paper — it is NOT the official KNEC marking scheme, and the document
 * says so. Where the scan is unclear the scheme must flag it, not guess.
 */
export function markingSchemePrompt(level: string, area: string, year: string): string {
  return `You are a senior KNEC examiner writing a marking scheme for the attached official ${level} ${year} ${area} question paper.

Read EVERY question in the paper, in order, including Section A multiple choice and Section B structured questions. Write the marking scheme in clean Markdown exactly in this structure:

# BRITECH MARKING SCHEME — ${level} ${year} ${area}
## How to use this marking scheme
- Questions are in dark blue. Answers are in green. Mark allocation is in orange.
- Accept any correct combination: where a question asks for a number of points, MORE acceptable answers are listed than requested — award full marks for any correct set of the requested number.
- This is a BRITECH marking scheme prepared from the official KNEC paper. It is not the official KNEC marking scheme.

Then for each question:
### QUESTION 1 (marks as printed)
**Q:** <the question exactly as printed, with options A-D for multiple choice>
✅ **ANSWER:** <correct answer; for multiple choice give the letter and the full correct option>
**All acceptable answers:** <list every other correct/acceptable answer, more than the number requested where the question asks for points>
**Working:** <for Mathematics and calculations, show the FULL step-by-step working; omit only where no calculation exists>
**Marks awarded:** <exactly how each mark is earned, e.g. 1 mark for correct formula, 1 for substitution, 1 for correct answer with units; method marks, follow-through, and what earns zero>

Rules:
- Never invent a question that is not in the paper. If part of the scan is unreadable, write [unclear in scan — check the paper] instead of guessing.
- Give ALL possible correct answers, synonyms and equivalent wording a marker should accept.
- Mathematics: full calculation and working for every question, units included, alternative valid methods listed.
- Sciences: accept correct scientific terms and equivalent explanations; note common wrong answers that earn no mark.
- Languages: accept correct grammar/content points; note acceptable alternative phrasings.
- Keep the total marks per question exactly as printed on the paper.
- End with: ## Marking notes (follow-through, significant figures/units where relevant, and how to handle partially correct answers).`;
}

export async function generateMarkingSchemeFromPaper(input: {
  level: string; area: string; year: string; pdf: Buffer;
}): Promise<string> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error("Marking scheme generation needs the AI provider configured by the administrator.");
  if (input.pdf.length > 18 * 1024 * 1024) throw new Error("This paper file is too large to read for marking scheme generation.");
  const models = [...new Set([process.env.GEMINI_MODEL, "gemini-3.8-flash", "gemini-2.5-flash"].filter(Boolean) as string[])];
  let response: Response | null = null;
  for (const model of models) {
  response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(110000),
      body: JSON.stringify({
        contents: [{ role: "user", parts: [
          { text: markingSchemePrompt(input.level, input.area, input.year) },
          { inline_data: { mime_type: "application/pdf", data: input.pdf.toString("base64") } },
        ] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 16000 },
      }),
    },
  );
  if (response.ok || response.status !== 404) break;
  }
  if (!response || !response.ok) {
    const body = response ? await response.text().catch(() => "") : "";
    throw new Error(`Marking scheme generation failed (HTTP ${response?.status ?? "no response"}). ${body.slice(0, 200)}`);
  }
  const result: any = await response.json();
  const text = result?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("\n").trim();
  if (!text || text.length < 500) throw new Error("The marking scheme could not be prepared from this paper. Retry, or choose another year/learning area.");
  return text;
}

export interface PaperIdentity { level: string; area: string; year: string; code: string }
export function identityMatches(id: PaperIdentity, level: string, area: string, year: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (norm(id.level) && !norm(id.level).includes(norm(level))) return false;
  if (id.year && id.year !== year) return false;
  const wanted = norm(area.replace(/&.*/, ""));
  const got = norm(id.area);
  if (got && wanted && !got.includes(wanted.slice(0, 6)) && !wanted.includes(got.slice(0, 6))) {
    const aliases: Record<string, string[]> = { mathematics: ["maths", "math"], agriculture: ["agricultureandnutrition"], cre: ["christianreligiouseducation"], ire: ["islamicreligiouseducation"] };
    if (!(aliases[wanted] ?? []).some(a => got.includes(a))) return false;
  }
  return true;
}
/** Read the cover page with AI and report what paper this actually is.
 *  Sources mislabel files (e.g. KJSEA-MATH-2026.pdf containing KPSEA
 *  English); filename/context are never trusted alone again. */
export async function verifyPaperIdentity(pdf: Buffer): Promise<PaperIdentity> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error("Identity verification AI not configured");
  const models = [...new Set([process.env.GEMINI_MODEL, "gemini-3.8-flash", "gemini-2.5-flash"].filter(Boolean) as string[])];
  let response: Response | null = null;
  for (const model of models) {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(25000),
      body: JSON.stringify({ contents: [{ role: "user", parts: [
        { text: 'Read the cover/first pages of this exam paper PDF. Reply ONLY with JSON: {"level":"KJSEA or KPSEA or KCSE or KCPE or other","area":"learning area as printed","year":"4-digit year as printed or empty","code":"paper code as printed or empty"}' },
        { inline_data: { mime_type: "application/pdf", data: pdf.toString("base64") } },
      ] }], generationConfig: { temperature: 0, maxOutputTokens: 200 } }),
    });
    if (response.ok || response.status !== 404) break;
  }
  if (!response?.ok) throw new Error(`Identity verification failed (HTTP ${response?.status ?? "none"})`);
  const result: any = await response.json();
  const text = result?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join(" ") ?? "";
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("Identity verification unreadable");
  const parsed = JSON.parse(m[0]);
  return { level: String(parsed.level ?? ""), area: String(parsed.area ?? ""), year: String(parsed.year ?? ""), code: String(parsed.code ?? "") };
}
