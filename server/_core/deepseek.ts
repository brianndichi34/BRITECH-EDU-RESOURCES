import { z } from "zod";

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
    throw new Error("DeepSeek generation is not configured. Add DEEPSEEK_API_KEY in the server environment.");
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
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

  if (!response.ok) {
    const providerMessage = await response.text().catch(() => "");
    console.error("[DeepSeek] Provider request failed", response.status, providerMessage.slice(0, 500));
    throw new Error("DeepSeek could not generate the document. Please try again.");
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("DeepSeek returned an empty document. Please try again.");
  }

  return { content: content.trim(), provider: "DeepSeek", model };
}

export function isDeepSeekConfigured() {
  return Boolean(getConfig().apiKey);
}
