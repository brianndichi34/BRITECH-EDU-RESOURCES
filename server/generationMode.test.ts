import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { GENERATION_MODES, generationModePlan, normalizeAiPolishSettings, normalizeGenerationMode, resolveGenerationMode } from "../shared/aiPolish";
import { generateTeachingDocument, getAIProviderStatus, runParallelAiGenerate } from "./_core/aiProviders";

const base = { level: "Junior School", grade: "Grade 7", subject: "Mathematics", docType: "Lesson Plans", term: "Term 1", weeks: 13, teacher: "T", school: "S", additionalInstructions: "Selected strands: Numbers. Selected topics/sub-strands: Whole numbers." };

describe("generation mode selector", () => {
  it("has the four modes with current default first", () => {
    expect(GENERATION_MODES.map(m => m.value)).toEqual(["default", "ai-only", "engines-only", "both"]);
    expect(GENERATION_MODES.map(m => m.label)).toEqual(["Current default", "All AIs only", "Generation engines only", "Both (engines + all AIs)"]);
  });
  it("normalizes and resolves admin default vs per-generation choice", () => {
    expect(normalizeGenerationMode("bogus")).toBe("default");
    expect(normalizeAiPolishSettings(null).generationMode).toBe("default");
    expect(normalizeAiPolishSettings({ generationMode: "both" }).generationMode).toBe("both");
    expect(resolveGenerationMode(undefined, "ai-only")).toBe("ai-only");
    expect(resolveGenerationMode("engines-only", "ai-only")).toBe("engines-only");
  });
  it("plans each mode correctly", () => {
    expect(generationModePlan("default")).toMatchObject({ useEngineFirst: true, aiPolish: true, forceAllPolish: false });
    expect(generationModePlan("ai-only")).toMatchObject({ aiGenerateParallel: true, engineFallback: true });
    expect(generationModePlan("engines-only")).toMatchObject({ useEngineFirst: true, aiPolish: false, aiGenerateParallel: false });
    expect(generationModePlan("both")).toMatchObject({ useEngineFirst: true, aiPolish: true, forceAllPolish: true });
  });
  it("status shows admin mode and only available (configured) providers count", () => {
    const status: any = getAIProviderStatus({ generationMode: "both" });
    expect(status.generationMode).toBe("both");
    expect(status.availableCount).toBe(status.configuredCount);
    expect(status.availableProviderNames).toHaveLength(status.configuredCount);
    expect(status.generationModes).toHaveLength(4);
  });
  it("engines-only makes no AI calls and returns engine document", async () => {
    const result: any = await generateTeachingDocument({ ...base, generationMode: "engines-only" });
    expect(result.generationMode).toBe("engines-only");
    expect(result.polish.applied).toBe(false);
    expect(result.polish.note).toMatch(/no AI providers were called/i);
    expect(result.content.length).toBeGreaterThan(200);
  });
  it("ai-only with no available providers falls back to engine with clear note", async () => {
    const saved = { ...process.env };
    for (const k of Object.keys(process.env)) if (/_API_KEY$/.test(k)) delete process.env[k];
    try {
      const result: any = await generateTeachingDocument({ ...base, generationMode: "ai-only" });
      expect(result.generationMode).toBe("ai-only");
      expect(result.polish.note).toMatch(/no AI provider is available.*fell back to BRITECH/i);
      expect(result.content.length).toBeGreaterThan(200);
    } finally { process.env = saved; }
  });
  it("parallel AI-only generation runs concurrently, isolates failure, best valid wins", async () => {
    const reference = "# Lesson Plans BY BRITECH\n\n## Introduction\n" + "word ".repeat(500);
    let active = 0, maxActive = 0;
    const providers = [{ name: "A" }, { name: "B" }, { name: "C" }];
    const { best, results } = await runParallelAiGenerate(providers, async p => {
      active++; maxActive = Math.max(maxActive, active);
      await new Promise(r => setTimeout(r, 20)); active--;
      if (p.name === "A") throw new Error("HTTP 500");
      if (p.name === "B") return "# Lesson Plans BY BRITECH\n\n## Introduction\n" + "short ".repeat(130);
      return "# Lesson Plans BY BRITECH\n\n## Introduction\n## Development\n## Assessment\n" + "- detailed learner activity with Kenyan example and assessment evidence\n".repeat(20) + "word ".repeat(350);
    }, reference, "Lesson Plans");
    expect(maxActive).toBeGreaterThanOrEqual(3);
    expect(results.find(r => r.provider === "A")?.success).toBe(false);
    expect(best).not.toBeNull();
  });
  it("Admin and Home expose selective mode buttons and save", () => {
    const admin = readFileSync(new URL("../client/src/pages/Admin.tsx", import.meta.url), "utf8");
    const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
    const routers = readFileSync(new URL("./routers.ts", import.meta.url), "utf8");
    expect(admin).toContain("Default generation mode (selective)");
    expect(admin).toContain("Save generation settings");
    expect(admin).toContain("AI providers available (configured API key)");
    expect(home).toContain('aria-label="Generation mode"');
    expect(home).toContain("Admin default");
    expect(home).toContain("only available AIs are used");
    expect(routers).toContain('generationMode: z.enum(["default", "ai-only", "engines-only", "both"])');
    expect(routers).toContain("Admin-uploaded notes respected");
  });
});
