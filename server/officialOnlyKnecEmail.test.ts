import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { encodeOfficialKnecSelection, parseOfficialKnecSelection, officialKnecTitle } from "../shared/knecPastPapers";
const read = (f: string) => readFileSync(f, "utf8");
describe("official-only KNEC + email copy with receipt", () => {
  it("marker round-trips, rejects practice text", () => {
    const sel = { levelKey: "KJSEA", area: "Mathematics", year: "2025", mode: "papers" as const, bundle: true };
    expect(parseOfficialKnecSelection(encodeOfficialKnecSelection(sel))).toEqual(sel);
    expect(parseOfficialKnecSelection("KNEC PAST PAPER PRACTICE")).toBeNull();
    expect(officialKnecTitle(sel)).toContain("Official KNEC KJSEA 2025 Mathematics");
  });
  it("KNEC flow generates no practice and hides practice preview", () => {
    const home = read("client/src/pages/Home.tsx");
    const open = home.slice(home.indexOf("const openKnecExamItem"), home.indexOf("const openExamGeneratorItem"));
    expect(open).not.toContain("generateDocument.mutate");
    expect(open).toContain("OFFICIAL ONLY");
    expect(home).toContain('!(knecPreviewMode && previewOrigin === "knec") && <article');
    expect(home).not.toContain("practice fallback");
    expect(read("client/src/components/RealKnecPastPapers.tsx")).not.toContain("Generate BRITECH");
  });
  it("paid download + email attach official PDF with receipt; admin email option", () => {
    expect(read("server/routers.ts")).toContain("fetchOfficialKnecPdfs(officialSel)");
    expect(read("server/routers.ts")).toContain("emailCopy");
    const mpesa = read("server/_core/mpesa.ts");
    expect(mpesa).toContain("parseOfficialKnecSelection(markdown)");
    expect(mpesa).toContain("attachDocument: officialSel ? true");
    expect(mpesa).toContain("documentPdfs");
    expect(read("server/_core/emailAuth.ts")).toContain("sendOfficialKnecCopyEmail");
    expect(read("client/src/pages/Home.tsx")).toContain("Email me a copy");
    expect(read("client/src/pages/Home.tsx")).toContain("sent to your email together with your receipt");
  });
});
