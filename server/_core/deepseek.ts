import { z } from "zod";
import { recordDiagnostic } from "./diagnostics";

const deepSeekInput = z.object({
  level: z.string().min(1).max(50),
  grade: z.string().min(1).max(30),
  pathway: z.string().max(60).optional(),
  subject: z.string().min(1).max(120),
  docType: z.string().min(1).max(100),
  term: z.string().min(1).max(30),
  weeks: z.coerce.number().int().min(1).max(52),
  teacher: z.string().max(120).optional(),
  school: z.string().max(160).optional(),
  additionalInstructions: z.string().max(4000).optional(),
});

export type TeachingDocumentInput = z.infer<typeof deepSeekInput>;

const documentGuidance: Record<string, string> = {
  "Schemes of Work": "Create a week-by-week scheme table with Week, Lesson, Strand, Sub-strand, Specific Learning Outcomes, Learning Experiences, Key Inquiry Questions, Core Competencies, PCIs, Values, Resources, Assessment, and Teacher Reflection columns.",
  "Lesson Plans": "Create a complete lesson plan with lesson details, specific learning outcomes, success criteria, resources, introduction, timed learning activities, differentiation, assessment for learning, closure, and teacher reflection.",
  "Lesson Notes": "Create structured teacher notes with key vocabulary, accurate explanations, worked examples, learner activities, misconceptions, checks for understanding, and a short assessment.",
};

function getConfig() {
  const apiKey = (process.env.DEEPSEEK_API_KEY ?? "").trim();
  const baseUrl = (process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com").replace(/\/$/, "");
  const model = (process.env.DEEPSEEK_MODEL ?? "deepseek-chat").trim();
  return { apiKey, baseUrl, model };
}

function buildPrompt(input: TeachingDocumentInput) {
  const guidance = documentGuidance[input.docType] ?? `Create a professional ${input.docType} suitable for a Kenyan teacher.`;
  return `Generate a classroom-ready ${input.docType} for BRITECH EDU RESOURCES.

Context:
- Curriculum section: ${input.level}
- Grade: ${input.grade}
- Pathway: ${input.pathway || "Not applicable"}
- Subject or learning area: ${input.subject}
- Academic term: ${input.term}
- Number of teaching weeks: ${input.weeks}
- School: ${input.school || "Not provided"}
- Teacher: ${input.teacher || "Not provided"}
- Additional instructions: ${input.additionalInstructions || "None"}

Requirements:
${guidance}
- Use clear professional English and Kenyan classroom context.
- Use markdown headings and tables where useful.
- Do not invent or claim an official strand, sub-strand, outcome, policy, or curriculum requirement that is not supplied in the prompt.
- Where official curriculum detail is uncertain, label it as "Teacher verification required" and provide a sensible editable placeholder instead of presenting it as official.
- Keep activities practical, learner-centred, inclusive, and competency-focused.
- Make the output useful for direct editing and later Word/PDF export.
- Return only the document content, without commentary about being an AI.`;
}

export async function generateTeachingDocument(rawInput: TeachingDocumentInput) {
  const input = deepSeekInput.parse(rawInput);
  const { apiKey, baseUrl, model } = getConfig();
  if (!apiKey) {
    const message = "DeepSeek generation is not configured. Add DEEPSEEK_API_KEY in the server environment.";
    recordDiagnostic({ level: "error", category: "ai", event: "AI provider configuration missing", message });
    throw new Error(message);
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(60_000),
      body: JSON.stringify({
        model,
        thinking: { type: "disabled" },
        temperature: 0.35,
        max_tokens: 6000,
        messages: [
          {
            role: "system",
            content: "You are a careful Kenyan CBE teaching-document assistant. Curriculum accuracy is more important than filling gaps.",
          },
          { role: "user", content: buildPrompt(input) },
        ],
      }),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    console.error("[DeepSeek] Provider connection failed", timedOut ? "timeout" : error instanceof Error ? error.name : "unknown");
    throw new Error(timedOut ? "DeepSeek took too long to respond. Please try again." : "Could not connect to DeepSeek. Check the provider configuration and try again.");
  }

  if (!response.ok) {
    const providerBody = await response.text().catch(() => "");
    let providerError: { error?: { message?: string; code?: string; type?: string }; request_id?: string } = {};
    try { providerError = JSON.parse(providerBody); } catch { /* Provider may return non-JSON error text. */ }
    const code = providerError.error?.code ?? providerError.error?.type ?? "unknown";
    console.error("[DeepSeek] Provider request failed", { status: response.status, code, requestId: providerError.request_id });
    recordDiagnostic({ level: response.status >= 500 ? "error" : "warning", category: "ai", event: "DeepSeek request rejected", message: `Provider returned HTTP ${response.status}`, code, status: response.status });

    if (response.status === 402 || code === "insufficient_balance_error") {
      throw new Error("DeepSeek API balance is insufficient. Add funds to the DeepSeek API account, then try generating again.");
    }
    if (response.status === 401) {
      throw new Error("DeepSeek rejected the API key. Check DEEPSEEK_API_KEY in Vercel Production.");
    }
    if (response.status === 403) {
      throw new Error("DeepSeek denied this API request. Check API account permissions and service availability.");
    }
    if (response.status === 429) {
      throw new Error("DeepSeek rate or usage limit reached. Wait briefly or check the API account quota.");
    }
    if (response.status >= 500) {
      throw new Error("DeepSeek is temporarily unavailable. Please try again shortly.");
    }
    throw new Error(`DeepSeek request failed (HTTP ${response.status}). Check the model and API settings.`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    recordDiagnostic({ level: "error", category: "ai", event: "Empty AI response", message: "DeepSeek returned no document content." });
    throw new Error("DeepSeek returned an empty document. Please try again.");
  }

  return { content: content.trim(), provider: "DeepSeek", model };
}

export function isDeepSeekConfigured() {
  return Boolean(getConfig().apiKey);
}
