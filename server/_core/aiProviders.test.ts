import { afterEach, describe, expect, it } from "vitest";
import { generateTeachingDocument } from "./aiProviders";

const providerKeys = [
  "GROQ_API_KEY", "GEMINI_API_KEY", "CEREBRAS_API_KEY",
  "SAMBANOVA_API_KEY", "OPENROUTER_API_KEY", "HUGGINGFACE_API_KEY",
] as const;
const saved = new Map<string, string | undefined>();

describe("built-in Lesson Notes generation", () => {
  afterEach(() => {
    for (const key of providerKeys) {
      const value = saved.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    saved.clear();
  });

  it("returns structured, topic-specific notes without an external AI key", async () => {
    for (const key of providerKeys) {
      saved.set(key, process.env[key]);
      delete process.env[key];
    }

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
