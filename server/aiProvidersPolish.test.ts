import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { getAIProviderStatus, generateTeachingDocument } from "./_core/aiProviders";
import { AI_PROVIDER_CATALOG } from "../shared/aiPolish";

const keys = [...AI_PROVIDER_CATALOG.map(p => p.keyEnv), "MUSE_BASE_URL", "MUSE_MODEL"];
const saved = new Map<string, string | undefined>();
function clearKeys() { for (const k of keys) { saved.set(k, process.env[k]); delete process.env[k]; } }
afterEach(() => { for (const k of keys) { const v = saved.get(k); if (v === undefined) delete process.env[k]; else process.env[k] = v; } saved.clear(); vi.restoreAllMocks(); });

describe("AI providers: 11 total, engines primary, AI polish backup", () => {
  it("catalogue has 11 providers including Muse AI, DeepSeek, Mistral, Cohere, Together", () => {
    expect(AI_PROVIDER_CATALOG).toHaveLength(11);
    expect(AI_PROVIDER_CATALOG.map(p => p.name)).toEqual(expect.arrayContaining(["Muse AI", "DeepSeek", "Mistral", "Cohere", "Together", "Google Gemini", "OpenRouter"]));
  });
  it("status shows engines primary and configured count", () => {
    clearKeys(); process.env.GEMINI_API_KEY = "test";
    const status = getAIProviderStatus();
    expect(status.totalProviders).toBe(11);
    expect(status.configuredCount).toBe(1);
    expect(status.provider).toContain("BRITECH Generator Engines (primary)");
    expect(status.polishProvider).toContain("All AI at same time");
    expect(status.providers.find(p => p.name === "Muse AI")?.configured).toBe(false);
  });
  it("Muse AI needs key + base URL + model (no fake endpoint)", () => {
    clearKeys(); process.env.MUSE_API_KEY = "test";
    expect(getAIProviderStatus().providers.find(p => p.name === "Muse AI")?.configured).toBe(false);
    process.env.MUSE_BASE_URL = "https://example.invalid/v1"; process.env.MUSE_MODEL = "muse-test";
    expect(getAIProviderStatus().providers.find(p => p.name === "Muse AI")?.configured).toBe(true);
  });
  it("engine generates first; AI polish failure keeps engine output", async () => {
    clearKeys(); process.env.GEMINI_API_KEY = "test";
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 500, text: async () => "{}" })));
    const result: any = await generateTeachingDocument({ level: "Junior School", grade: "Grade 7", subject: "Integrated Science", docType: "Lesson Plans", term: "Term 1", weeks: 1, teacher: "T", school: "S", additionalInstructions: "Selected strands: Scientific Investigations. Selected topics/sub-strands: Laboratory safety. Lessons per week: 3." });
    expect(result.provider).toContain("BRITECH");
    expect(result.polish.applied).toBe(false);
    expect(result.content.length).toBeGreaterThan(200);
  });
  it("admin UI lists engines primary, providers, polish controls", () => {
    const admin = readFileSync(new URL("../client/src/pages/Admin.tsx", import.meta.url), "utf8");
    expect(admin).toContain("Generation mode + BRITECH engines + AI providers");
    expect(admin).toContain("MUSE_API_KEY");
    expect(admin).toContain("Save generation settings");
    expect(admin).toContain("totalProviders ?? 11");
  });
});
