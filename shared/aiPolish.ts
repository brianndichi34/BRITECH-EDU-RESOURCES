export type AiPolishSettings = {
  polishEnabled: boolean;
  polishProvider: string; // "auto" or provider name
  fallbackEnabled: boolean;
};
export const DEFAULT_AI_POLISH_SETTINGS: AiPolishSettings = {
  polishEnabled: true,
  polishProvider: "auto",
  fallbackEnabled: true,
};
export function normalizeAiPolishSettings(value: unknown): AiPolishSettings {
  const v = (value && typeof value === "object" ? value : {}) as Partial<AiPolishSettings>;
  return {
    polishEnabled: v.polishEnabled !== false,
    polishProvider: typeof v.polishProvider === "string" && v.polishProvider.trim() ? v.polishProvider.trim() : "auto",
    fallbackEnabled: v.fallbackEnabled !== false,
  };
}
export type AiProviderInfo = {
  name: string;
  keyEnv: string;
  modelEnv: string;
  defaultModel: string;
  note: string;
};
export const AI_PROVIDER_CATALOG: AiProviderInfo[] = [
  { name: "Google Gemini", keyEnv: "GEMINI_API_KEY", modelEnv: "GEMINI_MODEL", defaultModel: "gemini-2.0-flash", note: "Google AI Studio" },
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
