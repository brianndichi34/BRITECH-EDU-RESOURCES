import { describe, expect, it } from "vitest";
import { createPdfBuffer } from "./_core/pdf";

describe("BRITECH receipt PDF", () => {
  it("renders a branded, framed and verified payment receipt", () => {
    const pdf = createPdfBuffer({
      title: "BRITECH Payment Receipt",
      subtitle: "Official verified payment record · BR-42",
      variant: "receipt",
      orientation: "portrait",
      content: [
        "## PAYMENT CONFIRMATION",
        "PAYMENT STATUS: PAID · SUCCESSFULLY VERIFIED",
        "AMOUNT PAID: KSh 250",
        "| Receipt detail | Verified information |",
        "| --- | --- |",
        "| Receipt number | BR-42 |",
        "| M-Pesa receipt code | QWERTY1234 |",
        "| Customer | Brian Ndichi |",
        "| Payment phone | 254712345678 |",
        "",
        "## AUTHENTICITY AND RECORD",
        "BRITECH ORIGINAL · Keep this receipt for your records.",
      ].join("\n"),
    }).toString("latin1");

    expect(pdf).toContain("18 18 559 806 re S");
    expect(pdf).toContain("23 23 549 796 re S");
    expect(pdf).toContain("BRITECH ORIGINAL");
    expect(pdf).toContain("AUTHENTIC RECORD");
    expect(pdf).toContain("AMOUNT PAID: KSh 250");
    expect(pdf).toContain("PAID");
    expect(pdf).toContain("QWERTY1234");
    expect(pdf).toContain("BRIAN NDICHI");
  });

  it("keeps the receipt stationery on every page", () => {
    const content = Array.from({ length: 90 }, (_, index) => `Receipt detail ${index + 1}: Verified payment record`).join("\n");
    const pdf = createPdfBuffer({
      title: "BRITECH Payment Receipt",
      variant: "receipt",
      content,
    }).toString("latin1");

    expect((pdf.match(/18 18 559 806 re S/g) ?? []).length).toBeGreaterThan(1);
  });
});
