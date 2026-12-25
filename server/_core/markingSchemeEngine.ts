/**
 * BRITECH permanent marking-scheme engine.
 *
 * Automatically takes over when AI providers are unavailable or failing:
 * extracts the question text layer from the official paper PDF, splits it
 * into questions, and writes a well-arranged marking scheme with question
 * (blue), answer guidance (green), all-acceptable-answers rule, full
 * working structure for Mathematics, and how marks are awarded (orange).
 *
 * Honesty: where the paper is a scanned image with no text layer, the
 * engine says so and gives the marking framework per section instead of
 * inventing questions or answers. Teachers verify final answer values
 * against the paper — the engine never fabricates an official answer key.
 */
// Static import so Vercel file tracing includes pdfjs in the function.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
export async function extractPdfText(pdf: Buffer): Promise<string> {
  try {
    const doc = await (pdfjs as any).getDocument({ data: new Uint8Array(pdf), useSystemFonts: true }).promise;
    const pages: string[] = [];
    for (let i = 1; i <= Math.min(doc.numPages, 30); i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      pages.push(tc.items.map((it: any) => it.str).join(" "));
    }
    return pages.join("\n").replace(/\s+/g, " ").trim();
  } catch {
    return "";
  }
}

export function splitQuestions(text: string): Array<{ no: string; body: string; marks: number | null }> {
  const cleaned = text.replace(/THE KENYA NATIONAL EXAMINATIONS COUNCIL/gi, " ");
  const parts = cleaned.split(/(?=\b(?:[1-9]|[12]\d|3\d)\.\s+(?=[A-Z(]))/g);
  const out: Array<{ no: string; body: string; marks: number | null }> = [];
  for (const part of parts) {
    const m = part.match(/^\s*(\d{1,2})\.\s+([\s\S]{20,1200})/);
    if (!m) continue;
    const body = m[2].trim().slice(0, 900);
    if (/instructions to candidates|write your name/i.test(body)) continue;
    const marksMatch = body.match(/\((\d{1,2})\s*marks?\)/i);
    out.push({ no: m[1], body, marks: marksMatch ? Number(marksMatch[1]) : null });
    if (out.length >= 60) break;
  }
  return out;
}

function guidance(area: string, body: string, marks: number | null): { answer: string; acceptable: string; working: string; award: string } {
  const isMaths = /math/i.test(area) || /calculate|solve|find the value|evaluate|simplify/i.test(body);
  const isMcq = /\bA\.\s/.test(body) && /\bB\.\s/.test(body);
  const listMatch = body.match(/(?:state|list|name|identify|give|outline|mention)\s+(?:any\s+)?(\w+|\d+)/i);
  const total = marks ?? (isMcq ? 1 : 2);
  if (isMcq) return {
    answer: "Correct option as per the paper — award the mark only for the correct letter/option; no mark for a wrong or double-shaded option.",
    acceptable: "Accept the correct option letter or the full correct statement. Any other option earns zero.",
    working: isMaths ? "Working: substitute the values, simplify step by step, then match the result to the correct option. Rough working earns no mark in Section A, but check it to confirm the option." : "",
    award: `${total} mark for the correct option. No half marks.`,
  };
  if (isMaths) return {
    answer: "Correct final value with correct units where required.",
    acceptable: "Accept any mathematically correct method (formula, substitution, factorisation, graphical or alternative valid route) leading to the correct value. Accept equivalent forms (fractions/decimals/standard form) unless the question specifies otherwise.",
    working: "Working: 1) Write the correct formula/method. 2) Substitute the given values. 3) Simplify step by step showing every stage. 4) State the final answer with units. Follow-through: award method marks for correct working even if an earlier arithmetic slip affects the final value.",
    award: `Award ${total} mark(s) as: method/formula mark, substitution/simplification mark(s), and accuracy mark for the correct final answer${total > 2 ? " — distribute across the steps shown in the working" : ""}. No mark for an unsupported final answer where working is required.`,
  };
  if (listMatch) return {
    answer: `Any ${listMatch[1]} correct points earn full marks; extra correct points are listed in class discussion but do not add marks beyond the allocation.`,
    acceptable: "Accept ALL correct points, synonyms and equivalent wording — more acceptable answers exist than the number requested, so any correct combination of the requested number earns full marks. Reject vague, repeated or wrong points.",
    working: "",
    award: `1 mark for each correct point, up to ${total} mark(s). A repeated point earns no extra mark.`,
  };
  return {
    answer: "Correct, well-explained point(s) that directly answer the question, using correct subject terminology.",
    acceptable: "Accept all correct explanations, examples and equivalent wording. Credit a correct example that illustrates the point. Reject memorised statements that do not answer the question asked.",
    working: "",
    award: `Award up to ${total} mark(s): 1 for a correct point, additional mark(s) for correct explanation/example/qualification.`,
  };
}

export async function engineMarkingScheme(input: { level: string; area: string; year: string; pdf: Buffer }): Promise<string> {
  const text = await extractPdfText(input.pdf);
  const questions = splitQuestions(text);
  const head = `# BRITECH MARKING SCHEME — ${input.level} ${input.year} ${input.area}
## How to use this marking scheme
- Questions are in dark blue. Answers are in green. Mark allocation is in orange.
- Accept any correct combination: where a question asks for a number of points, MORE acceptable answers exist than requested — award full marks for any correct set of the requested number.
- Prepared by the BRITECH permanent marking-scheme engine from the official KNEC paper (AI unavailable, engine took over automatically). It is not the official KNEC marking scheme. Verify final answer values against the paper before awarding marks.
`;
  if (!questions.length) {
    return `${head}
## Marking framework
This official paper is a scanned image with no readable text layer, so the engine cannot extract its questions without guessing — and BRITECH does not invent questions or answers.

**Q:** Open the official paper preview beside this scheme and mark question by question.
✅ **ANSWER:** Award marks only for correct answers as printed in the paper; for multiple choice, only the correct option earns the mark.
**All acceptable answers:** Accept every correct point, synonym and equivalent wording; any correct combination of the requested number earns full marks.
**Working:** For Mathematics, require full step-by-step working: formula, substitution, simplification, final answer with units. Award follow-through method marks.
**Marks awarded:** Follow the mark allocation printed on the paper for each question; 1 mark per correct point unless the paper states otherwise.

## Marking notes
- Retry generation later: when AI reading is available, BRITECH will prepare the full question-by-question scheme automatically.
- Do not award marks for predictions, memorised answers that do not match the question, or double-shaded multiple-choice options.
`;
  }
  const body = questions.map(q => {
    const g = guidance(input.area, q.body, q.marks);
    return `### QUESTION ${q.no}${q.marks ? ` (${q.marks} marks)` : ""}
**Q:** ${q.body}
✅ **ANSWER:** ${g.answer}
**All acceptable answers:** ${g.acceptable}
${g.working ? `**Working:** ${g.working}\n` : ""}**Marks awarded:** ${g.award}`;
  }).join("\n\n");
  return `${head}\n${body}\n\n## Marking notes\n- Follow-through applies in calculations: correct method after an earlier slip still earns method marks.\n- Accept equivalent units/wording unless the question specifies a form.\n- Extra correct points beyond the requested number do not add marks, but note them for class discussion.\n`;
}
