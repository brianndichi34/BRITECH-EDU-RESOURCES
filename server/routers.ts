import { COOKIE_NAME } from "@shared/const";
import { extractTextbookContents } from "./_core/aiProviders";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { clearDiagnostics, listDiagnostics } from "./_core/diagnostics";
import { generateTeachingDocument, getAIProviderStatus } from "./_core/aiProviders";
import { generateQualityTeachingDocument } from "./_core/documentQuality";
import { generateAutomaticScheme } from "./_core/automaticSchemeEngine";
import { z } from "zod";
import { attachMpesaTestCheckout, attachPurchaseCheckout, createDocumentPurchase, createMpesaTestTransaction, failMpesaTestInitiation, getMpesaTestTransaction, getPricingForDocument, getPurchaseStatus, getPurchaseEmailDetails, listMpesaTestTransactions, listPaymentSummary, listDocumentPrices, getSiteAppearance, saveSiteAppearance, getDashboardCardSettings, saveDashboardCardSettings, upsertDocumentPrice, getPurchaseEmailPreferences, savePurchaseEmailPreferences, getTeacherWalletDashboard } from "./db";
import { getDownloadContent, getMpesaConfigurationStatus, initiateTillStkPush, isMpesaConfigured } from "./_core/mpesa";
import { createPdfBuffer, createPdfBufferWithPhotos, safePdfFileName, purchasedDocumentPdfOptions, verifiedReceiptMarkdown } from "./_core/pdf";
import { deleteTeacherDocumentDraft, listAdminTeacherAccounts, listTeacherDocumentDrafts, saveTeacherDocumentDraft, listAdminMedia, saveAdminMedia } from "./db";
import { storagePutPublic } from "./storage";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    changePassword: protectedProcedure.input(z.object({
      currentPassword: z.string().min(1).max(128),
      newPassword: z.string().min(8).max(128),
    })).mutation(async ({ ctx, input }) => {
      const { changeAccountPassword } = await import("./_core/emailAuth");
      return changeAccountPassword(ctx.user.openId, input.currentPassword, input.newPassword);
    }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  appearance: router({
    get: publicProcedure.query(async () => await getSiteAppearance()),
    update: adminProcedure.input(z.object({
      tabMode: z.enum(["specific", "rainbow", "gradual", "random"]),
      teacherColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      adminColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      registerColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      signInColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      resetColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      backgroundMode: z.enum(["gradient", "solid", "rainbow"]),
      backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      backgroundAccent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      cardColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    })).mutation(({ input }) => saveSiteAppearance(input)),
    dashboardCards: publicProcedure.query(async () => await getDashboardCardSettings()),
    updateDashboardCards: adminProcedure.input(z.object({
      animation: z.boolean(),
      speed: z.enum(["slow", "normal", "fast"]),
      theme: z.enum(["rainbow", "blue-teal", "warm", "pastel", "static"]),
    })).mutation(({ input }) => saveDashboardCardSettings(input)),
  }),

  media: router({
    list: adminProcedure.query(() => listAdminMedia()),
    upload: adminProcedure.input(z.object({
      title: z.string().trim().min(1).max(160), category: z.enum(["branding", "gallery", "teaching"]),
      altText: z.string().max(240).default(""), mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
      dataBase64: z.string().min(100).max(5_600_000), sizeBytes: z.number().int().positive().max(4 * 1024 * 1024),
    })).mutation(async ({ input }) => {
      const buffer = Buffer.from(input.dataBase64, "base64");
      if (buffer.length !== input.sizeBytes || buffer.length > 4 * 1024 * 1024) throw new Error("The uploaded image is invalid or exceeds the 4 MB limit.");
      const signatures: Record<string, number[]> = {
        "image/jpeg": [0xff,0xd8,0xff], "image/png": [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a],
        "image/webp": [0x52,0x49,0x46,0x46], "image/gif": [0x47,0x49,0x46,0x38],
      };
      if (!signatures[input.mimeType].every((byte,index) => buffer[index] === byte)) throw new Error("The file contents do not match the selected image type.");
      if (input.mimeType === "image/webp" && buffer.toString("ascii",8,12) !== "WEBP") throw new Error("This is not a valid WebP image.");
      const extension = input.mimeType.split("/")[1].replace("jpeg","jpg");
      const uploaded = await storagePutPublic(`media/${input.category}/${Date.now()}-${crypto.randomUUID()}.${extension}`, buffer, input.mimeType);
      return saveAdminMedia({ title: input.title, category: input.category, altText: input.altText, storageKey: uploaded.key, imageUrl: uploaded.url, mimeType: input.mimeType, sizeBytes: buffer.length });
    }),
  }),

  wallet: router({
    summary: protectedProcedure.query(({ ctx }) => getTeacherWalletDashboard(ctx.user.id)),
  }),

  administration: router({
    users: adminProcedure.query(() => listAdminTeacherAccounts()),
    purchaseEmailPreferences: adminProcedure.query(() => getPurchaseEmailPreferences()),
    updatePurchaseEmailPreferences: adminProcedure
      .input(z.object({ autoSendDocument: z.boolean() }))
      .mutation(({ input }) => savePurchaseEmailPreferences(input)),
  }),

  diagnostics: router({
    list: adminProcedure
      .input(z.object({ limit: z.number().int().min(1).max(200).default(100), category: z.string().optional() }).optional())
      .query(({ input }) => ({
        events: listDiagnostics(input?.limit ?? 100, input?.category),
        note: "Runtime memory log. Entries may reset when a serverless instance restarts.",
      })),
    clear: adminProcedure.mutation(() => ({ removed: clearDiagnostics() })),
  }),

  generation: router({
    providerStatus: publicProcedure.query(() => ({
      ...getAIProviderStatus(),
    })),
    extractTextbookToc: publicProcedure
      .input(z.object({
        bookTitle: z.string().max(240).optional(),
        images: z.array(z.object({
          mimeType: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
          data: z.string().min(100).max(6_000_000),
        })).min(1).max(5),
      }))
      .mutation(({ input }) => extractTextbookContents(input)),
    generateAutomaticScheme: publicProcedure
      .input(z.object({
        level: z.string().min(1).max(50),
        grade: z.string().min(1).max(30),
        pathway: z.string().max(60).optional(),
        subject: z.string().min(1).max(120),
        docType: z.enum(["Schemes of Work", "Annual Teaching Plans"]),
        term: z.string().min(1).max(30),
        weeks: z.number().int().min(1).max(52),
        teacher: z.string().max(120).optional(),
        school: z.string().max(160).optional(),
        additionalInstructions: z.string().max(20000).optional(),
      }))
      .mutation(({ input }) => generateAutomaticScheme(input)),
    generate: publicProcedure
      .input(z.object({
        level: z.string().min(1).max(50),
        grade: z.string().min(1).max(30),
        pathway: z.string().max(60).optional(),
        subject: z.string().min(1).max(120),
        docType: z.string().min(1).max(100),
        term: z.string().min(1).max(30),
        weeks: z.number().int().min(1).max(52),
        teacher: z.string().max(120).optional(),
        school: z.string().max(160).optional(),
        additionalInstructions: z.string().max(20000).optional(),
      }))
      .mutation(({ input }) => generateQualityTeachingDocument(input)),
  }),

  documents: router({
    list: protectedProcedure.query(({ ctx }) => listTeacherDocumentDrafts(ctx.user.id)),
    save: protectedProcedure.input(z.object({
      documentType: z.string().min(1).max(100),
      level: z.string().min(1).max(40),
      grade: z.string().min(1).max(20),
      pathway: z.string().max(50).optional(),
      subject: z.string().min(1).max(100),
      title: z.string().min(1).max(255),
      content: z.string().min(1).max(100000),
      metadata: z.record(z.string(), z.unknown()).optional(),
    })).mutation(({ ctx, input }) => saveTeacherDocumentDraft({ ...input, userId: ctx.user.id })),
    delete: protectedProcedure.input(z.object({ draftId: z.number().int().positive() }))
      .mutation(({ ctx, input }) => deleteTeacherDocumentDraft(ctx.user.id, input.draftId)),
  }),

  payments: router({
    price: publicProcedure.input(z.object({ documentType: z.string().min(1).max(100) })).query(({ input }) => getPricingForDocument(input.documentType)),
    listPrices: adminProcedure.query(() => listDocumentPrices()),
    configuration: publicProcedure.query(() => getMpesaConfigurationStatus()),
    initiate: protectedProcedure.input(z.object({ documentType: z.string().min(1).max(100), level: z.string().min(1).max(40), grade: z.string().min(1).max(20), pathway: z.string().max(50).optional(), subject: z.string().min(1).max(100), title: z.string().min(1).max(255), content: z.string().min(1), phoneNumber: z.string().min(9).max(20) })).mutation(async ({ input, ctx }) => {
      if (!ctx.user.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ctx.user.email)) throw new Error("Add a valid email address to your teacher account before paying. Your receipt will be sent there.");
      const configuredPrice = await getPricingForDocument(input.documentType);
      if (!configuredPrice?.isActive) throw new Error("This document type is not currently available for purchase.");
      const purchase = await createDocumentPurchase({ ...input, userId: ctx.user?.id, amountKes: configuredPrice.amountKes });
      try {
        const stk = await initiateTillStkPush({ purchaseId: purchase.purchaseId, amountKes: configuredPrice.amountKes, phoneNumber: input.phoneNumber });
        await attachPurchaseCheckout(purchase.purchaseId, stk.CheckoutRequestID!, stk.MerchantRequestID);
        return { ...purchase, checkoutRequestId: stk.CheckoutRequestID, message: stk.ResponseDescription ?? "Payment prompt sent." };
      } catch (error) {
        throw new Error(error instanceof Error ? error.message : "Unable to start the M-Pesa payment.");
      }
    }),
    status: publicProcedure.input(z.object({ purchaseId: z.number().int().positive(), checkoutRequestId: z.string().min(10).max(120) })).query(({ input }) => getPurchaseStatus(input.purchaseId, input.checkoutRequestId)),
    downloadPdf: publicProcedure.input(z.object({
      purchaseId: z.number().int().positive(),
      checkoutRequestId: z.string().min(10).max(120),
    })).mutation(async ({ input }) => {
      const payment = await getPurchaseStatus(input.purchaseId, input.checkoutRequestId);
      if (!payment || payment.status !== "success") throw new Error("The document becomes available after M-Pesa payment is verified.");
      const document = await getDownloadContent(input.purchaseId);
      if (!document?.content) throw new Error("The purchased document could not be found. Contact BRITECH support.");
      const pdf = await createPdfBufferWithPhotos(purchasedDocumentPdfOptions(document));
      return { fileName: safePdfFileName(document.title), contentBase64: pdf.toString("base64"), mimeType: "application/pdf" as const };
    }),
    // Admin-only free download: adminProcedure rejects non-admins server-side,
    // and the explicit adminFree flag must be set by the admin toggle.
    downloadAdminFreePdf: adminProcedure.input(z.object({
      adminFree: z.literal(true),
      documentType: z.string().min(1).max(100),
      title: z.string().min(1).max(255),
      grade: z.string().max(20).optional(),
      subject: z.string().max(100).optional(),
      content: z.string().min(1).max(400000),
    })).mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") throw new Error("Admin free download is available to administrators only.");
      const pdf = await createPdfBufferWithPhotos(purchasedDocumentPdfOptions({ documentType: input.documentType, title: input.title, grade: input.grade, subject: input.subject, content: input.content }));
      return { fileName: safePdfFileName(input.title), contentBase64: pdf.toString("base64"), mimeType: "application/pdf" as const, adminFree: true as const };
    }),
    downloadReceiptPdf: publicProcedure.input(z.object({ purchaseId: z.number().int().positive(), checkoutRequestId: z.string().min(10).max(120) })).mutation(async ({ input }) => {
      const payment = await getPurchaseStatus(input.purchaseId, input.checkoutRequestId);
      if (!payment || payment.status !== "success") throw new Error("Your receipt is available after M-Pesa payment verification.");
      const details = await getPurchaseEmailDetails(input.purchaseId);
      if (!details) throw new Error("The verified payment receipt could not be found.");
      const receiptText = verifiedReceiptMarkdown({ purchaseId: input.purchaseId, customerName: String(details.customerName || "Teacher"), amountKes: String(details.amountKes), mpesaReceipt: String(details.mpesaReceipt || "Verified"), phoneNumber: String(details.phoneNumber || "—"), documentTitle: String(details.documentTitle || "Teaching resource"), grade: String(details.grade || "—"), subject: String(details.subject || "—"), verifiedAt: details.verifiedAt as string | Date | null });
      const pdf = createPdfBuffer({ title: "BRITECH Payment Receipt", subtitle: "Official verified payment record · BR-" + input.purchaseId, content: receiptText, orientation: "portrait", variant: "receipt" });
      return { fileName: "BRITECH-receipt-" + input.purchaseId + ".pdf", contentBase64: pdf.toString("base64"), mimeType: "application/pdf" as const };
    }),
    adminSummary: adminProcedure.query(() => listPaymentSummary()),
    testSummary: adminProcedure.query(() => listMpesaTestTransactions()),
    testStatus: adminProcedure.input(z.object({ testId: z.number().int().positive() })).query(({ input }) => getMpesaTestTransaction(input.testId)),
    testInitiate: adminProcedure.input(z.object({
      amountKes: z.string().regex(/^[1-9]\d*$/).refine(value => Number.isSafeInteger(Number(value)), "Enter a valid whole-shilling amount."),
      phoneNumber: z.string().min(9).max(20),
    })).mutation(async ({ input, ctx }) => {
      if (!isMpesaConfigured()) throw new Error("M-Pesa Daraja credentials or callback URL are not configured.");
      const test = await createMpesaTestTransaction({ adminUserId: ctx.user.id, amountKes: input.amountKes, phoneNumber: input.phoneNumber });
      try {
        const stk = await initiateTillStkPush({
          purchaseId: test.id,
          amountKes: input.amountKes,
          phoneNumber: input.phoneNumber,
          accountReference: `BRITEST${test.id}`,
          transactionDesc: "BRITECH live payment test",
        });
        if (!stk.CheckoutRequestID) throw new Error("Safaricom did not return a checkout request ID.");
        await attachMpesaTestCheckout({ testId: test.id, checkoutRequestId: stk.CheckoutRequestID, merchantRequestId: stk.MerchantRequestID });
        return { ...test, checkoutRequestId: stk.CheckoutRequestID, message: stk.ResponseDescription ?? "Live test payment prompt sent." };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unable to start the live test payment.";
        await failMpesaTestInitiation(test.id, message);
        throw new Error(message);
      }
    }),
    updatePrice: adminProcedure.input(z.object({ documentType: z.string().min(1).max(100), amountKes: z.string().regex(/^[1-9]\d*$/).refine(value => Number.isSafeInteger(Number(value)), "Enter a valid whole-shilling amount."), isActive: z.boolean() })).mutation(({ input }) => upsertDocumentPrice(input.documentType, input.amountKes, input.isActive)),
  }),

  // TODO: add feature routers here, e.g.
  // todo: router({
  //   list: protectedProcedure.query(({ ctx }) =>
  //     db.getUserTodos(ctx.user.id)
  //   ),
  // }),
});

export type AppRouter = typeof appRouter;
