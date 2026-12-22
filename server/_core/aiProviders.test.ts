import { afterEach, describe, expect, it, vi } from "vitest";
import { generateTeachingDocument } from "./aiProviders";
import { AI_PROVIDER_CATALOG } from "../../shared/aiPolish";

// Hermetic: clear EVERY provider key (all 11 in the catalogue, incl. Cohere/
// DeepSeek/Mistral/Together/Muse) plus Muse endpoint/model and any other
// *_API_KEY present in the build environment (e.g. Vercel, where real keys
// are configured), so this test can never call a real AI provider.
const providerKeys = [
  ...AI_PROVIDER_CATALOG.map(provider => provider.keyEnv),
  "MUSE_BASE_URL", "MUSE_MODEL",
  ...Object.keys(process.env).filter(key => /_API_KEY$/.test(key)),
];
const saved = new Map<string, string | undefined>();

describe("built-in Lesson Notes generation", () => {
  afterEach(() => {
    for (const key of providerKeys) {
      const value = saved.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    saved.clear();
    vi.restoreAllMocks();
  });

  it("returns structured, topic-specific notes without an external AI key", async () => {
    for (const key of providerKeys) {
      saved.set(key, process.env[key]);
      delete process.env[key];
    }

    // Belt and braces: any network call would fail the test loudly.
    const fetchSpy = vi.fn(async () => { throw new Error("network call in hermetic test"); });
    vi.stubGlobal("fetch", fetchSpy);

    const result = await generateTeachingDocument({
      level: "Junior School",
      grade: "Grade 8",
      subject: "Mathematics",
      docType: "Lesson Notes",
      term: "Term 1",
      weeks: 1,
      teacher: "Teacher",
      school: "Sample JSS",
      additionalInstructions: "Selected strands: Numbers. Selected topics/sub-strands: Integers. Lessons per week: 5.",
    });

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result.provider).toBe("BRITECH Student Notes Engine");
    expect(result.content).toMatch(/Integers/);
    expect(result.content).toContain("COMPLETE RATIONALISED NOTES");
    expect(result.content).toContain("COMPLETE NOTES — BY BRITECH");
    expect(result.content).toContain("#### Worked example.");
    expect(result.content).toContain("Check yourself");
    expect(result.content).toContain("Assignment — Strand 1");
    expect(result.content).not.toMatch(/learning outcomes|core competencies|teacher activity/i);
    expect(result.content).toMatch(/number|calculation|operation/i);
    expect(result.content).not.toMatch(/Definition to be completed|Insert content here|Record misconceptions observed/);
    expect(result.content.trim().split(/\s+/).length).toBeGreaterThan(160);
  });
});
