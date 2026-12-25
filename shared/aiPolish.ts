export type AiPolishMode = "all" | "single" | "auto";
/** How a document is generated (admin default + per-generation choice). */
export type GenerationMode = "default" | "ai-only" | "engines-only" | "both";
export const GENERATION_MODES: Array<{ value: GenerationMode; label: string; description: string }> = [
  { value: "default", label: "Current default", description: "BRITECH engines primary + AI polish as configured in Admin." },
  { value: "ai-only", label: "All AIs only", description: "Every available (configured) AI generates in parallel; best valid result wins. Falls back to BRITECH engines if none are available or all fail." },
  { value: "engines-only", label: "Generation engines only", description: "BRITECH generator engines only — no AI calls at all." },
  { value: "both", label: "Both (engines + all AIs)", description: "BRITECH engine generates, then every available AI polishes in parallel; best valid polish wins." },
];
export function normalizeGenerationMode(value: unknown): GenerationMode {
  return value === "ai-only" || value === "engines-only" || value === "both" || value === "default" ? value : "default";
}
export function generationModeLabel(mode: GenerationMode): string {
  return GENERATION_MODES.find(m => m.value === mode)?.label ?? "Current default";
}
/** Plan for a mode. Only configured/available providers are ever used. */
export function generationModePlan(mode: GenerationMode) {
  switch (mode) {
    case "ai-only": return { mode, useEngineFirst: false, aiGenerateParallel: true, aiPolish: false, forceAllPolish: false, engineFallback: true };
    case "engines-only": return { mode, useEngineFirst: true, aiGenerateParallel: false, aiPolish: false, forceAllPolish: false, engineFallback: false };
    case "both": return { mode, useEngineFirst: true, aiGenerateParallel: false, aiPolish: true, forceAllPolish: true, engineFallback: false };
    default: return { mode: "default" as GenerationMode, useEngineFirst: true, aiGenerateParallel: false, aiPolish: true, forceAllPolish: false, engineFallback: false };
  }
}
/** Per-generation selection wins; otherwise the admin-saved default. */
export function resolveGenerationMode(selected: unknown, adminDefault: unknown): GenerationMode {
  if (selected === "ai-only" || selected === "engines-only" || selected === "both" || selected === "default") return selected;
  return normalizeGenerationMode(adminDefault);
}
export type AiPolishSettings = {
  polishEnabled: boolean;
  polishProvider: string; // "auto" or provider name (single mode)
  fallbackEnabled: boolean;
  /** all = every configured AI at the same time (default); single = one chosen; auto = sequential fallback */
  polishMode: AiPolishMode;
  /** Admin-saved default generation mode (site_settings). */
  generationMode: GenerationMode;
  /** max providers running concurrently in "all" mode (default: all 11) */
  concurrencyCap: number;
  /** per-provider timeout in ms */
  parallelTimeoutMs: number;
};
export const DEFAULT_AI_POLISH_SETTINGS: AiPolishSettings = {
  polishEnabled: true,
  polishProvider: "auto",
  fallbackEnabled: true,
  polishMode: "all",
  generationMode: "default",
  concurrencyCap: 11,
  parallelTimeoutMs: 25000,
};
export function normalizeAiPolishSettings(value: unknown): AiPolishSettings {
  const v = (value && typeof value === "object" ? value : {}) as Partial<AiPolishSettings>;
  return {
    polishEnabled: v.polishEnabled !== false,
    polishProvider: typeof v.polishProvider === "string" && v.polishProvider.trim() ? v.polishProvider.trim() : "auto",
    fallbackEnabled: v.fallbackEnabled !== false,
    polishMode: v.polishMode === "single" || v.polishMode === "auto" || v.polishMode === "all" ? v.polishMode : "all",
    generationMode: normalizeGenerationMode(v.generationMode),
    concurrencyCap: Math.max(1, Math.min(11, Math.floor(Number(v.concurrencyCap) || 11))),
    parallelTimeoutMs: Math.max(5000, Math.min(60000, Math.floor(Number(v.parallelTimeoutMs) || 25000))),
  };
}

/** Validate + score an AI polish against the BRITECH engine original. */
export function scoreAiPolish(original: string, polished: string, docType = ""): { valid: boolean; score: number; reasons: string[] } {
  const reasons: string[] = [];
  const count = (t: string, re: RegExp) => (t.match(re) || []).length;
  if (!polished.trim()) return { valid: false, score: 0, reasons: ["empty"] };
  const ratio = polished.length / Math.max(1, original.length);
  if (ratio < 0.6 || ratio > 1.8) reasons.push("length changed too much");
  const hO = count(original, /^#{1,4} /gm), hP = count(polished, /^#{1,4} /gm);
  if (hP < Math.max(1, hO - 2)) reasons.push("headings lost");
  const tO = count(original, /^\|.*\|$/gm), tP = count(polished, /^\|.*\|$/gm);
  if (tO > 0 && tP < tO * 0.8) reasons.push("table rows lost");
  const fO = count(original, /!\[[^\]]*\]\([^)]+\)/g), fP = count(polished, /!\[[^\]]*\]\([^)]+\)/g);
  if (fP < fO) reasons.push("figures lost");
  const marks = (t: string) => new Set([...t.matchAll(/(\d+)\s*marks?/gi)].map(m => m[1]));
  const mO = marks(original), mP = marks(polished);
  if ([...mO].some(m => !mP.has(m))) reasons.push("mark totals changed");
  if (/BY BRITECH/i.test(original) && !/BY BRITECH/i.test(polished)) reasons.push("BRITECH branding lost");
  if (/scheme|annual/i.test(docType) && original.includes("| WK |") && !polished.includes("| WK |")) reasons.push("scheme table header lost");
  if (/lesson notes/i.test(docType) && /COMPLETE.*NOTES.*BY BRITECH/i.test(original) && !/COMPLETE.*NOTES.*BY BRITECH/i.test(polished)) reasons.push("notes cover lost");
  if (/cat|exam|marking|past paper/i.test(docType) && /section a/i.test(original) && !/section a/i.test(polished)) reasons.push("assessment sections lost");
  if (/vyntex/i.test(polished) && !/vyntex/i.test(original)) reasons.push("foreign branding added");
  const score = Math.round(
    Math.min(25, hO ? (hP / hO) * 25 : 25) +
    Math.min(20, tO ? (tP / tO) * 20 : 20) +
    Math.min(15, fO ? (fP / fO) * 15 : 15) +
    Math.max(0, 15 - Math.max(0, 1 - ratio) * 25 - Math.max(0, ratio - 1.4) * 10) +
    Math.min(15, Math.max(0, (polished.split(/\s+/).length / Math.max(1, original.split(/\s+/).length) - 0.85)) * 30) +
    Math.min(10, count(polished, /==[^=]+==/g) + count(polished, /^- /gm) / 10)
  );
  return { valid: reasons.length === 0, score: reasons.length ? Math.min(score, 40) : score, reasons };
}
export type AiProviderInfo = {
  name: string;
  keyEnv: string;
  modelEnv: string;
  defaultModel: string;
  note: string;
};
export const AI_PROVIDER_CATALOG: AiProviderInfo[] = [
  { name: "Google Gemini", keyEnv: "GEMINI_API_KEY", modelEnv: "GEMINI_MODEL", defaultModel: "gemini-3.8-flash", note: "Google AI Studio" },
  { name: "Muse AI", keyEnv: "MUSE_API_KEY", modelEnv: "MUSE_MODEL", defaultModel: "Set MUSE_MODEL", note: "Meta Muse via OpenAI-compatible endpoint — set MUSE_API_KEY, MUSE_BASE_URL and MUSE_MODEL (needs key + endpoint)" },
  { name: "Groq", keyEnv: "GROQ_API_KEY", modelEnv: "GROQ_MODEL", defaultModel: "llama-3.3-70b-versatile", note: "Fast Llama inference" },
  { name: "DeepSeek", keyEnv: "DEEPSEEK_API_KEY", modelEnv: "DEEPSEEK_MODEL", defaultModel: "deepseek-chat", note: "DeepSeek API" },
  { name: "Mistral", keyEnv: "MISTRAL_API_KEY", modelEnv: "MISTRAL_MODEL", defaultModel: "mistral-small-latest", note: "Mistral AI" },
  { name: "Cohere", keyEnv: "COHERE_API_KEY", modelEnv: "COHERE_MODEL", defaultModel: "command-a-03-2025", note: "Cohere compatibility API" },
  { name: "Together", keyEnv: "TOGETHER_API_KEY", modelEnv: "TOGETHER_MODEL", defaultModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo", note: "Together AI" },
  { name: "Cerebras", keyEnv: "CEREBRAS_API_KEY", modelEnv: "CEREBRAS_MODEL", defaultModel: "llama-3.3-70b", note: "Cerebras inference" },
  { name: "SambaNova", keyEnv: "SAMBANOVA_API_KEY", modelEnv: "SAMBANOVA_MODEL", defaultModel: "Meta-Llama-3.3-70B-Instruct", note: "SambaNova Cloud" },
  { name: "OpenRouter", keyEnv: "OPENROUTER_API_KEY", modelEnv: "OPENROUTER_MODEL", defaultModel: "meta-llama/llama-3.3-70b-instruct:free", note: "OpenRouter gateway" },
  { name: "Hugging Face", keyEnv: "HUGGINGFACE_API_KEY", modelEnv: "HUGGINGFACE_MODEL", defaultModel: "meta-llama/Llama-3.3-70B-Instruct", note: "Hugging Face router" },
];
export const BRITECH_ENGINES = [
  "BRITECH Automatic Curriculum Engine (schemes)",
  "BRITECH Student Notes Engine (lesson notes)",
  "BRITECH Lesson Engine (lesson plans)",
  "BRITECH Assessment Engine (CATs, KNEC-format exams, marking schemes)",
  "BRITECH Built-in Document Engine (all other document types)",
];

/** Score a standalone AI-generated document (All AIs only mode), using the
 *  engine document only as a structural reference for validity. */
export function scoreAiGenerated(reference: string, candidate: string, docType = ""): { valid: boolean; score: number; reasons: string[] } {
  const base = scoreAiPolish(reference, candidate, docType);
  const reasons = [...base.reasons];
  if (candidate.trim().split(/\s+/).filter(Boolean).length < 120) reasons.push("too short");
  if (!/^#{1,3} /m.test(candidate)) reasons.push("no headings");
  return { valid: reasons.length === 0, score: reasons.length ? Math.min(base.score, 40) : base.score, reasons };
}
