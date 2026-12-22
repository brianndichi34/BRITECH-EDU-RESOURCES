import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { getAIProviderStatus, generateTeachingDocument, runParallelPolish, getLastPolishRun } from "./_core/aiProviders";
import { AI_PROVIDER_CATALOG, normalizeAiPolishSettings, scoreAiPolish } from "../shared/aiPolish";

const keys = [...AI_PROVIDER_CATALOG.map(p => p.keyEnv), "MUSE_BASE_URL", "MUSE_MODEL"];
const saved = new Map<string, string | undefined>();
function clearKeys() { for (const k of keys) { saved.set(k, process.env[k]); delete process.env[k]; } }
afterEach(() => { for (const k of keys) { const v = saved.get(k); if (v === undefined) delete process.env[k]; else process.env[k] = v; } saved.clear(); vi.restoreAllMocks(); });

const original = "# Lesson Plan — BY BRITECH\n\n## Outcomes\n- Learners explain safety.\n\n## Activities\n| Stage | Time |\n|---|---|\n| Intro | 5 |\n\n![Lab](data:image/svg+xml,x)\n\nTotal: 30 marks\n";

describe("parallel AI ensemble polish (all AI at same time)", () => {
  it("default mode is all-at-same-time; status reflects parallel count, unconfigured skipped", () => {
    expect(normalizeAiPolishSettings(null).polishMode).toBe("all");
    clearKeys();
    process.env.GROQ_API_KEY = "test"; process.env.DEEPSEEK_API_KEY = "test"; process.env.MISTRAL_API_KEY = "test";
    const status: any = getAIProviderStatus();
    expect(status.polishMode).toBe("all");
    expect(status.parallelEnabled).toBe(true);
    expect(status.parallelCount).toBe(3);
    expect(status.configuredCount).toBe(3);
    expect(status.providers.find((p: any) => p.name === "Muse AI")?.configured).toBe(false);
  });

  it("scoreAiPolish validates structure, tables, figures, marks, branding", () => {
    expect(scoreAiPolish(original, original + "\n- Extra Kenyan example: school laboratory in Kisumu.\n", "Lesson Plans").valid).toBe(true);
    expect(scoreAiPolish(original, "# Short\n", "Lesson Plans").valid).toBe(false);
    expect(scoreAiPolish(original, original.replace("30 marks", "20 marks"), "Lesson Plans").valid).toBe(false);
    expect(scoreAiPolish(original, original.replace("BY BRITECH", "BY OTHER"), "Lesson Plans").valid).toBe(false);
  });

  it("runParallelPolish calls concurrently, isolates failure, picks best valid", async () => {
    let active = 0, maxActive = 0;
    const call = async (p: { name: string }) => {
      active++; maxActive = Math.max(maxActive, active);
      await new Promise(r => setTimeout(r, 30));
      active--;
      if (p.name === "Fail") throw new Error("HTTP 500");
      if (p.name === "Invalid") return "# Tiny\n";
      if (p.name === "Best") return original + "\n- ==Key point== Kenyan example with detail.\n- Another clear example for learners.\n- Safety reminder for the laboratory.\n";
      return original;
    };
    const { best, results } = await runParallelPolish(
      [{ name: "Good" }, { name: "Fail" }, { name: "Invalid" }, { name: "Best" }],
      call, original, "Lesson Plans", { concurrencyCap: 11, timeoutMs: 5000 },
    );
    expect(maxActive).toBeGreaterThanOrEqual(3); // truly parallel
    expect(best?.provider).toBe("Best");
    expect(results).toHaveLength(4);
    expect(results.find(r => r.provider === "Fail")?.success).toBe(false);
    expect(results.find(r => r.provider === "Invalid")?.valid).toBe(false);
  });

  it("generation: all configured providers run at same time, best polish applied, failure isolated", async () => {
    clearKeys();
    process.env.GROQ_API_KEY = "test"; process.env.DEEPSEEK_API_KEY = "test"; process.env.MISTRAL_API_KEY = "test";
    let active = 0, maxActive = 0; const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: any) => {
      urls.push(String(url)); active++; maxActive = Math.max(maxActive, active);
      await new Promise(r => setTimeout(r, 25)); active--;
      if (String(url).includes("mistral")) return { ok: false, status: 500, text: async () => "{}" };
      const prompt = JSON.parse(init.body).messages[1].content as string;
      const doc = prompt.split("--- DOCUMENT ---\n")[1];
      const content = String(url).includes("deepseek")
        ? doc + "\n- ==Remember== Kenyan classroom example added by polish.\n- Extra clear guidance for learners.\n"
        : doc;
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) };
    }));
    const result: any = await generateTeachingDocument({ level: "Junior School", grade: "Grade 7", subject: "Integrated Science", docType: "Lesson Plans", term: "Term 1", weeks: 1, teacher: "T", school: "S", additionalInstructions: "Selected strands: Scientific Investigations. Selected topics/sub-strands: Laboratory safety. Lessons per week: 3." });
    expect(urls).toHaveLength(3);
    expect(maxActive).toBeGreaterThanOrEqual(2);
    expect(result.provider).toContain("BRITECH"); // engine primary
    expect(result.polish.mode).toBe("all");
    expect(result.polish.applied).toBe(true);
    expect(result.polish.provider).toBe("DeepSeek");
    expect(result.polish.results).toHaveLength(3);
    expect(getLastPolishRun()?.winner).toBe("DeepSeek");
  });

  it("admin UI shows parallel mode, count and last run", () => {
    const admin = readFileSync(new URL("../client/src/pages/Admin.tsx", import.meta.url), "utf8");
    expect(admin).toContain("All AI at same time");
    expect(admin).toContain("AI running in parallel");
    expect(admin).toContain("Last AI polish run");
    expect(admin).toContain("Single provider");
    expect(admin).toContain("Auto fallback");
  });
});
