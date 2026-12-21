import { describe, expect, it } from "vitest";
import { createPdfBuffer, purchasedDocumentPdfOptions, verifiedReceiptMarkdown } from "./_core/pdf";

describe("BRITECH purchased PDF helpers", () => {
  it("keeps lesson notes in a standard portrait document", () => {
    const options = purchasedDocumentPdfOptions({ title: "Lesson Notes - Grade 7 - Mathematics", documentType: "Lesson Notes", grade: "Grade 7", subject: "Mathematics", content: "# Lesson Notes\n\nConcept explanation" });
    expect(options.variant).toBe("standard");
    expect(options.orientation).toBe("portrait");
    expect(options.title).toContain("Lesson Notes");
  });

  it("keeps schemes in the landscape scheme renderer", () => {
    const options = purchasedDocumentPdfOptions({ title: "Schemes of Work - Grade 7 - Mathematics", documentType: "Schemes of Work", grade: "Grade 7", subject: "Mathematics", content: "| WK | LSN |\n| --- | --- |\n| 1 | 1 |" });
    expect(options.variant).toBe("scheme");
    expect(options.orientation).toBe("landscape");
    expect(options.title).toBe("");
  });

  it("builds the same verified receipt content for either delivery path", () => {
    const input = { purchaseId: 42, customerName: "Teacher", amountKes: "150", mpesaReceipt: "ABC123", phoneNumber: "+254712345678", documentTitle: "Lesson Notes", grade: "Grade 7", subject: "Mathematics", verifiedAt: "2026-12-17T04:00:00.000Z" };
    const web = verifiedReceiptMarkdown(input);
    const email = verifiedReceiptMarkdown(input);
    expect(web).toBe(email);
    expect(createPdfBuffer({ title: "BRITECH Payment Receipt", subtitle: "Official verified payment record · BR-42", content: web, orientation: "portrait", variant: "receipt" }).toString("base64")).toBe(
      createPdfBuffer({ title: "BRITECH Payment Receipt", subtitle: "Official verified payment record · BR-42", content: email, orientation: "portrait", variant: "receipt" }).toString("base64"),
    );
  });

  it("renders a branded, framed and verified payment receipt", () => {
    const content = verifiedReceiptMarkdown({ purchaseId: 42, customerName: "Brian Ndichi", amountKes: "250", mpesaReceipt: "QWERTY1234", phoneNumber: "254712345678", documentTitle: "Lesson Notes", grade: "Grade 7", subject: "Mathematics", verifiedAt: "2026-12-17T04:00:00.000Z" });
    const pdf = createPdfBuffer({ title: "BRITECH Payment Receipt", subtitle: "Official verified payment record · BR-42", variant: "receipt", orientation: "portrait", content }).toString("latin1");
    expect(pdf).toContain("28 24 539 794 re S");
    expect(pdf).toContain("BRITECH ORIGINAL");
    expect(pdf).toContain("VERIFIED PAYMENT RECEIPT");
    expect(pdf).toContain("AMOUNT PAID: KSh 250");
    expect(pdf).toContain("PAYMENT STATUS: PAID");
    expect(pdf).toContain("QWERTY1234");
    expect(pdf).toContain("Brian Ndichi");
  });

  it("keeps the receipt stationery on every page", () => {
    const content = Array.from({ length: 90 }, (_, index) => `Receipt detail ${index + 1}: Verified payment record`).join("\n");
    const pdf = createPdfBuffer({ title: "BRITECH Payment Receipt", variant: "receipt", content }).toString("latin1");
    expect((pdf.match(/28 24 539 794 re S/g) ?? []).length).toBeGreaterThan(1);
    expect((pdf.match(/BRITECH ORIGINAL/g) ?? []).length).toBeGreaterThan(1);
  });
});
