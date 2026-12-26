import { COOKIE_NAME } from "@shared/const";
import { extractTextbookContents } from "./_core/aiProviders";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { clearDiagnostics, listDiagnostics, recordDiagnostic } from "./_core/diagnostics";
import { generateTeachingDocument, getAIProviderStatus } from "./_core/aiProviders";
import { generateQualityTeachingDocument } from "./_core/documentQuality";
import { generateAutomaticScheme } from "./_core/automaticSchemeEngine";
import { z } from "zod";
import { attachMpesaTestCheckout, attachPurchaseCheckout, createDocumentPurchase, createMpesaTestTransaction, failMpesaTestInitiation, getMpesaTestTransaction, getPricingForDocument, getPurchaseStatus, getPurchaseEmailDetails, listMpesaTestTransactions, listPaymentSummary, listDocumentPrices, getSiteAppearance, saveSiteAppearance, getDashboardCardSettings, saveDashboardCardSettings, upsertDocumentPrice, getPurchaseEmailPreferences, savePurchaseEmailPreferences, getTeacherWalletDashboard, getUserSettings, saveUserSettings, resetUserSettings } from "./db";
import { getDownloadContent, getMpesaConfigurationStatus, initiateTillStkPush, isMpesaConfigured, queryStkPush } from "./_core/mpesa";
import { createPdfBuffer, createPdfBufferWithPhotos, safePdfFileName, purchasedDocumentPdfOptions, verifiedReceiptMarkdown } from "./_core/pdf";
import { deleteTeacherDocumentDraft, listAdminTeacherAccounts, listTeacherDocumentDrafts, saveTeacherDocumentDraft, listAdminMedia, saveAdminMedia } from "./db";
import { storagePutPublic } from "./storage";
import { listUploadedNotes, createUploadedNote, updateUploadedNote, deleteUploadedNote, getUploadedNote, findUploadedNotesForGeneration, getPreviewSettings, savePreviewSettings, storeGeneratedDocumentToken, getGeneratedDocumentByToken, getAiPolishSettings, saveAiPolishSettings } from "./db";
import { extractUploadedNotesText } from "./_core/uploadedNotesExtract";
import { listKnecPastPapers, listAdminKnecPapers, createKnecPaper, updateKnecPaper, deleteKnecPaper, getKnecPaper } from "./db";
import { KNEC_PAPER_LEVELS, isValidPaperUrl, knecSharedPreviewKey, knecDeterministicSeed, KNEC_FEATURES_23, enforceKnecYear, knecPaperTitle } from "../shared/knecPastPapers";
import { getKnecSharedPreview, storeKnecSharedPreview } from "./db";
import { searchPastPapersOnline } from "./_core/pastPaperSearch";
import { generateMarkingSchemeFromPaper, verifyPaperIdentity, identityMatches } from "./_core/knecMarkingScheme";
import { createHash } from "node:crypto";
import { engineMarkingScheme, extractPdfText } from "./_core/markingSchemeEngine";
import { sanitizeSearchForClient, fetchOfficialPdf, fetchOfficialKnecPdfs, truncatePdfPages } from "./_core/officialPaperPreview";
import { parseOfficialKnecSelection } from "../shared/knecPastPapers";
import { detectNotesMetadata, rebrandUploadedNotes, modifyUploadedNotes, truncatePreview, contentQuality, UPLOAD_FEATURES_50, normalizePreviewSettings } from "../shared/uploadedNotes";

async function gatePreview(fullContent: string, opts: { user?: { id: number; role: string } | null; documentType: string; grade: string; subject: string; title: string }) {
  const settings = await getPreviewSettings();
  const isAdmin = opts.user?.role === "admin";
  if (isAdmin && settings.adminFullPreview) return { content: fullContent, preview: { isPreview: false, percent: 100, lockedWords: 0, totalWords: fullContent.split(/\s+/).filter(Boolean).length, shownWords: fullContent.split(/\s+/).filter(Boolean).length, lockMessage: settings.lockMessage }, documentToken: null as string | null, source: undefined as string | undefined };
  const token = await storeGeneratedDocumentToken({ userId: opts.user?.id, documentType: opts.documentType, grade: opts.grade, subject: opts.subject, title: opts.title, content: fullContent });
  const truncated = truncatePreview(fullContent, settings.previewPercent, settings.lockMessage);
  return { content: truncated.content, preview: { isPreview: truncated.isPreview, percent: truncated.percent, lockedWords: truncated.lockedWords, totalWords: truncated.totalWords, shownWords: truncated.shownWords, lockMessage: settings.lockMessage }, documentToken: token, source: undefined as string | undefined };
}


type OfficialPreviewValue = { title: string; contentBase64: string; mimeType: "application/pdf"; preview: { isPreview: boolean; percent: number; shownPages: number; totalPages: number } };
const mpesaReconcileAt = new Map<string, number>();
const officialPreviewCache = new Map<string, { expires: number; value: OfficialPreviewValue }>();

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(async opts => {
      // Sliding session: every visit with a valid login quietly renews the
      // persistent cookie for another year, so teachers remain signed in
      // until they explicitly log out (logout clears the cookie).
      if (opts.ctx.user) {
        try {
          const { sdk } = await import("./_core/sdk");
          const token = await sdk.createSessionToken(opts.ctx.user.openId, { name: opts.ctx.user.name ?? undefined });
          opts.ctx.res.cookie(COOKIE_NAME, token, getSessionCookieOptions(opts.ctx.req));
        } catch { /* existing session still valid; renewal is best-effort */ }
      }
      const u = opts.ctx.user;
      // Allowlist DTO only: never send password/reset hashes to the browser.
      return u ? { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, mustChangePassword: u.mustChangePassword } : null;
    }),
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

  userSettings: router({
    get: protectedProcedure.query(({ ctx }) => getUserSettings(ctx.user.id)),
    save: protectedProcedure.input(z.object({ settings: z.record(z.string(), z.unknown()), mergeLocal: z.record(z.string(), z.unknown()).optional() }))
      .mutation(({ ctx, input }) => saveUserSettings(ctx.user.id, input.settings, { mergeLocal: input.mergeLocal })),
    reset: protectedProcedure.mutation(({ ctx }) => resetUserSettings(ctx.user.id)),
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
    previewSettings: publicProcedure.query(async () => await getPreviewSettings()),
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


  adminNotes: router({
    list: adminProcedure.query(() => listUploadedNotes()),
    features: adminProcedure.query(() => [...UPLOAD_FEATURES_50, ...KNEC_FEATURES_23]),
    settings: adminProcedure.query(() => getPreviewSettings()),
    updateSettings: adminProcedure.input(z.object({
      previewPercent: z.number().min(10).max(90),
      lockMessage: z.string().min(1).max(500),
      adminFullPreview: z.boolean(),
      defaultNotesMode: z.enum(["original", "modified"]),
    })).mutation(({ input }) => savePreviewSettings(normalizePreviewSettings(input))),
    upload: adminProcedure.input(z.object({
      fileName: z.string().min(1).max(255), mimeType: z.string().max(120).default(""),
      dataBase64: z.string().min(10).max(28_000_000), sizeBytes: z.number().int().positive().max(20 * 1024 * 1024),
      rightsConfirmed: z.literal(true),
      grade: z.string().max(20).optional(), subject: z.string().max(120).optional(), term: z.string().max(20).optional(),
      mode: z.enum(["original", "modified"]).optional(),
    })).mutation(async ({ input, ctx }) => {
      const buffer = Buffer.from(input.dataBase64, "base64");
      if (buffer.length !== input.sizeBytes) throw new Error("The uploaded file is invalid or incomplete. Please try again.");
      const extracted = await extractUploadedNotesText({ fileName: input.fileName, mimeType: input.mimeType, buffer });
      if (extracted.text.trim().split(/\s+/).length < 50) throw new Error("Very little readable text was found in this file. Scanned/image-only PDFs need OCR first; try a text PDF, Word, ZIP, TXT or MD file.");
      const detected = detectNotesMetadata(input.fileName, extracted.text);
      const settings = await getPreviewSettings();
      const grade = input.grade?.trim() || detected.grade;
      const subject = input.subject?.trim() || detected.subject;
      const term = input.term?.trim() || detected.term;
      const quality = contentQuality(extracted.text);
      const created = await createUploadedNote({
        title: input.fileName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "Uploaded notes",
        fileName: input.fileName, format: extracted.format, level: detected.level, grade, subject, term,
        mode: input.mode ?? settings.defaultNotesMode, rightsConfirmed: true, content: extracted.text,
        wordCount: quality.words, qualityScore: quality.score, uploadedBy: ctx.user.id,
      });
      return { ...created, detected };
    }),
    update: adminProcedure.input(z.object({
      id: z.number().int().positive(), title: z.string().min(1).max(255).optional(),
      grade: z.string().max(20).optional(), level: z.string().max(40).optional(),
      subject: z.string().max(120).optional(), term: z.string().max(20).optional(),
      mode: z.enum(["original", "modified"]).optional(), enabled: z.boolean().optional(),
    })).mutation(({ input }) => updateUploadedNote(input.id, input)),
    remove: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ input }) => deleteUploadedNote(input.id)),
    preview: adminProcedure.input(z.object({ id: z.number().int().positive(), mode: z.enum(["original", "modified"]).optional() })).query(async ({ input }) => {
      const note = await getUploadedNote(input.id);
      if (!note) throw new Error("Uploaded notes not found.");
      const mode = input.mode ?? note.mode;
      const args = { content: note.content, grade: note.grade, subject: note.subject, term: note.term, level: note.level, title: note.title };
      const content = mode === "original" ? rebrandUploadedNotes(args) : modifyUploadedNotes(args);
      return { content, title: note.title, grade: note.grade, subject: note.subject, term: note.term, mode };
    }),
  }),

  knecPapers: router({
    // KNEC past papers: verified free external sources + enabled admin papers.
    // Paper text is never scraped/rehosted; external items link out to the free source.
    list: publicProcedure.query(async () => (await listKnecPastPapers()).map((p: any) => ({ ...p, sourceUrl: "", markingSchemeUrl: undefined }))),
    // Generate click: engine + all available AIs search online resources for
    // the official paper (allowlisted sources, link-out only, no rehosting).
    searchOnline: publicProcedure.input(z.object({
      levelKey: z.enum(["KJSEA", "KPSEA", "KCPE", "KCSE"]),
      area: z.string().trim().min(2).max(80),
      year: z.string().trim().regex(/^\d{4}$/),
      mode: z.enum(["papers", "answers"]).default("papers"),
    })).mutation(async ({ input }) => sanitizeSearchForClient(await searchPastPapersOnline(input))),
    // Official paper preview INSIDE BRITECH: server re-searches, proxies the
    // official PDF (allowlisted) and returns only preview pages. Source /
    // Drive URLs never reach the browser; no external download pointer.
    officialPreview: publicProcedure.input(z.object({
      levelKey: z.enum(["KJSEA", "KPSEA", "KCPE", "KCSE"]),
      area: z.string().trim().min(2).max(80),
      year: z.string().trim().regex(/^\d{4}$/),
      mode: z.enum(["papers", "answers"]).default("papers"),
    })).mutation(async ({ input, ctx }) => {
      const settings = await getPreviewSettings();
      const isAdmin = ctx.user?.role === "admin" && settings.adminFullPreview;
      // Cache prepared previews (30 min): a cold preview re-searches source
      // sites and downloads the scan, which took ~19s and looked broken on
      // phones. Admin-full and paid-gate previews are cached separately.
      const cacheKey = `v10|${input.levelKey}|${input.area}|${input.year}|${input.mode}|${isAdmin ? "full" : settings.previewPercent}`;
      const hit = officialPreviewCache.get(cacheKey);
      if (hit && hit.expires > Date.now()) return hit.value;
      // Deterministic search only here: AI ranking added seconds and the
      // official primary selection does not depend on it.
      const result = await searchPastPapersOnline(input, { useAi: false });
      const primary = result.primaryOfficial;
      if (!primary) throw new Error("No official KNEC paper verified yet for this selection.");
      // All papers (Paper 1/2/3) merged into one preview, even when only
      // one paper number was selected.
      const officials = result.primaryOfficials?.length ? result.primaryOfficials : [primary];
      const pdfs: Buffer[] = [];
      for (const official of officials) {
        // Try this official, then other official candidates, rejecting
        // mock/exam-series compilations mislabelled as KNEC papers.
        const candidates = [official, ...result.found.filter(f => f.official && f.documentKind === (input.mode === "answers" ? "marking-scheme" : "question-paper") && f.url !== official.url)]
          .sort((a, b) => Number(/arena\.co\.ke/.test(b.sourceName)) - Number(/arena\.co\.ke/.test(a.sourceName)));
        for (const candidate of candidates.slice(0, 3)) {
          try {
            const part = await fetchOfficialPdf(candidate.url);
            if (part.length > 14 * 1024 * 1024) continue; // compilations, not one paper
            const head = (await extractPdfText(part)).slice(0, 200000);
            if (/lasjet|mock examination|cluster exam|trial exam/i.test(head)) continue;
            // Text-layer papers must actually be this level+year: a 1995
            // compilation or mock series is never labelled official 2025.
            if (head.length > 100) {
              const headYears = [...head.matchAll(/\b(20\d{2}|19\d{2})\b/g)].map(m => m[1]);
              if (headYears.length && !headYears.includes(input.year)) continue;
              if (!new RegExp(input.levelKey, "i").test(head) && !/kenya national examinations council|kenya certificate|junior school education assessment|primary school education assessment/i.test(head)) continue;
            }
            // Identity gate: filename/context are never trusted. Text layer
            // must name this level+area, otherwise AI reads the cover and
            // a mismatch (e.g. KPSEA English labelled KJSEA Mathematics)
            // rejects the candidate permanently for this selection.
            const headNorm = head.toLowerCase();
            const textVerified = headNorm.includes(input.levelKey.toLowerCase()) && headNorm.includes(input.area.toLowerCase().replace(/ &.*/, ""));
            if (!textVerified && !/arena\.co\.ke/.test(candidate.sourceName)) {
              const hash = createHash("sha256").update(part).digest("hex").slice(0, 32);
              const idKey = `paper-identity|${hash}`;
              let identityJson = await getKnecSharedPreview(idKey).catch(() => null);
              if (!identityJson) {
                try {
                  const identity = await verifyPaperIdentity(part);
                  identityJson = JSON.stringify(identity);
                  await storeKnecSharedPreview(idKey, identityJson, 1).catch(() => undefined);
                } catch (e) {
                  // AI identity unavailable: only Arena's structured
                  // subject-row Drive links may pass; mislabelled direct
                  // files from collection blogs never do.
                  recordDiagnostic({ level: "warning", category: "ai", event: "paper-identity-ai-failed", message: e instanceof Error ? e.message : "identity AI failed" });
                  if (!/arena\.co\.ke/.test(candidate.sourceName)) continue;
                  identityJson = JSON.stringify({ level: input.levelKey, area: input.area, year: input.year, code: "" });
                }
              }
              if (!identityMatches(JSON.parse(identityJson), input.levelKey, input.area, input.year)) continue;
            }
            if (!pdfs.some(existing => Math.abs(existing.length - part.length) < 2048)) pdfs.push(part);
            break;
          } catch { /* try next candidate */ }
        }
      }
      if (!pdfs.length) throw new Error("Official preview pages could not be prepared safely. Retry shortly.");
      let pdf = pdfs[0];
      if (pdfs.length > 1) {
        const { PDFDocument } = await import("pdf-lib");
        const merged = await PDFDocument.create();
        for (const part of pdfs) {
          try { const doc = await PDFDocument.load(part, { ignoreEncryption: true }); (await merged.copyPages(doc, doc.getPageIndices())).forEach(page => merged.addPage(page)); } catch { /* skip unreadable part */ }
        }
        if (merged.getPageCount()) pdf = Buffer.from(await merged.save());
      }
      let value;
      if (isAdmin) value = { title: primary.title, contentBase64: pdf.toString("base64"), mimeType: "application/pdf" as const, preview: { isPreview: false, percent: 100, shownPages: 0, totalPages: 0 } };
      else {
        const limited = await truncatePdfPages(pdf, settings.previewPercent);
        if (limited && limited.totalPages > 45) throw new Error("No official KNEC paper verified yet for this selection.");
        if (!limited) throw new Error("Official preview pages could not be prepared safely. Retry, or choose another year/learning area.");
        value = { title: primary.title, contentBase64: limited.pdf.toString("base64"), mimeType: "application/pdf" as const,
          preview: { isPreview: limited.shownPages < limited.totalPages, percent: limited.totalPages ? Math.round(limited.shownPages / limited.totalPages * 100) : settings.previewPercent, shownPages: limited.shownPages, totalPages: limited.totalPages } };
      }
      if (officialPreviewCache.size > 24) officialPreviewCache.clear();
      officialPreviewCache.set(cacheKey, { expires: Date.now() + 30 * 60 * 1000, value });
      return value;
    }),
    // BRITECH marking scheme generated from the official question paper:
    // question (blue), answer (green), all acceptable answers, full maths
    // working, marks awarded. Preview gated; full PDF after payment/admin.
    generatedMarkingScheme: publicProcedure.input(z.object({
      levelKey: z.enum(["KJSEA", "KPSEA", "KCPE", "KCSE"]),
      area: z.string().trim().min(2).max(80),
      year: z.string().trim().regex(/^\d{4}$/),
    })).mutation(async ({ input, ctx }) => {
      const cacheKey = `britech-marking-scheme-v2|${input.levelKey}|${input.area}|${input.year}`;
      const cached = await getKnecSharedPreview(cacheKey);
      let content = cached?.content ?? "";
      if (!content) {
        const result = await searchPastPapersOnline({ ...input, mode: "papers" }, { useAi: false });
        const candidates = result.found.filter(f => f.official && f.documentKind === "question-paper")
          .sort((a, b) => Number(/arena\.co\.ke/.test(b.sourceName)) - Number(/arena\.co\.ke/.test(a.sourceName)));
        if (!candidates.length) throw new Error("No official KNEC question paper verified yet for this selection, so a marking scheme cannot be prepared from it.");
        // Identity-checked source only: Arena structured links first,
        // mislabelled blog files never feed the marking scheme.
        let pdf: Buffer | null = null;
        for (const candidate of candidates.slice(0, 3)) {
          try { const part = await fetchOfficialPdf(candidate.url); if (part.length <= 14 * 1024 * 1024) { pdf = part; break; } } catch { /* next */ }
        }
        if (!pdf) throw new Error("The official question paper could not be loaded to prepare a marking scheme. Retry shortly.");
        // Permanent engine automatically takes over if AI is not working.
        let aiOk = false;
        try {
          content = await generateMarkingSchemeFromPaper({ level: input.levelKey, area: input.area, year: input.year, pdf });
          aiOk = true;
        } catch (e) {
          recordDiagnostic({ level: "warning", category: "ai", event: "marking-scheme-ai-failed", message: e instanceof Error ? e.message : "AI marking scheme failed; permanent engine took over" });
          content = await engineMarkingScheme({ level: input.levelKey, area: input.area, year: input.year, pdf });
        }
        // Only cache AI schemes; engine fallback regenerates so a later
        // AI recovery automatically replaces it.
        if (aiOk) await storeKnecSharedPreview(cacheKey, content, 1);
      }
      const title = `BRITECH Marking Scheme — ${input.levelKey} ${input.year} ${input.area}`;
      const gated = await gatePreview(content, { user: ctx.user, documentType: "Marking Schemes", grade: input.levelKey, subject: input.area, title });
      return { title, content: gated.content, preview: gated.preview, documentToken: gated.documentToken };
    }),
    adminList: adminProcedure.query(() => listAdminKnecPapers()),
    addLink: adminProcedure.input(z.object({
      title: z.string().trim().min(3).max(255), level: z.enum(KNEC_PAPER_LEVELS),
      year: z.string().trim().min(4).max(20), subject: z.string().trim().min(2).max(120),
      sourceName: z.string().trim().min(2).max(160), sourceUrl: z.string().trim().max(2000),
      markingSchemeUrl: z.string().trim().max(2000).optional(),
      access: z.string().trim().max(160).default("Free at source"), note: z.string().max(1000).optional(),
    })).mutation(({ input, ctx }) => {
      if (!isValidPaperUrl(input.sourceUrl)) throw new Error("Enter a valid http(s) source link.");
      if (input.markingSchemeUrl && !isValidPaperUrl(input.markingSchemeUrl)) throw new Error("Enter a valid http(s) marking scheme link.");
      return createKnecPaper({ ...input, kind: "external-free", rightsConfirmed: true, uploadedBy: ctx.user.id });
    }),
    upload: adminProcedure.input(z.object({
      fileName: z.string().min(1).max(255), mimeType: z.string().max(120).default(""),
      dataBase64: z.string().min(10).max(28_000_000), sizeBytes: z.number().int().positive().max(20 * 1024 * 1024),
      rightsConfirmed: z.literal(true),
      title: z.string().trim().min(3).max(255), level: z.enum(KNEC_PAPER_LEVELS),
      year: z.string().trim().min(4).max(20), subject: z.string().trim().min(2).max(120),
      mode: z.enum(["original", "modified"]).default("original"),
    })).mutation(async ({ input, ctx }) => {
      const buffer = Buffer.from(input.dataBase64, "base64");
      if (buffer.length !== input.sizeBytes) throw new Error("The uploaded file is invalid or incomplete. Please try again.");
      const extracted = await extractUploadedNotesText({ fileName: input.fileName, mimeType: input.mimeType, buffer });
      if (extracted.text.trim().split(/\s+/).length < 50) throw new Error("Very little readable text was found. Scanned/image-only PDFs need OCR first; try a text PDF, Word, ZIP, TXT or MD file.");
      return createKnecPaper({
        title: input.title, level: input.level, year: input.year, subject: input.subject,
        sourceName: "Admin upload", sourceUrl: "", kind: "admin-upload",
        access: "Download after payment (admin free)", mode: input.mode, rightsConfirmed: true,
        content: extracted.text, fileName: input.fileName, format: extracted.format, uploadedBy: ctx.user.id,
      });
    }),
    update: adminProcedure.input(z.object({
      id: z.number().int().positive(), title: z.string().trim().min(3).max(255).optional(),
      level: z.enum(KNEC_PAPER_LEVELS).optional(), year: z.string().trim().max(20).optional(),
      subject: z.string().trim().max(120).optional(), sourceName: z.string().trim().max(160).optional(),
      sourceUrl: z.string().trim().max(2000).optional(), markingSchemeUrl: z.string().trim().max(2000).optional(),
      access: z.string().trim().max(160).optional(), note: z.string().max(1000).optional(),
      mode: z.enum(["original", "modified"]).optional(), enabled: z.boolean().optional(),
    })).mutation(({ input }) => {
      if (input.sourceUrl && !isValidPaperUrl(input.sourceUrl)) throw new Error("Enter a valid http(s) source link.");
      if (input.markingSchemeUrl && !isValidPaperUrl(input.markingSchemeUrl)) throw new Error("Enter a valid http(s) marking scheme link.");
      return updateKnecPaper(input.id, input);
    }),
    remove: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ input }) => deleteKnecPaper(input.id)),
    // Admin Preview with Original/Modified switch (full text, admin only).
    preview: adminProcedure.input(z.object({ id: z.number().int().positive(), mode: z.enum(["original", "modified"]).optional() })).query(async ({ input }) => {
      const paper = await getKnecPaper(input.id);
      if (!paper) throw new Error("Past paper not found.");
      if (!paper.content) return { content: "", title: paper.title, mode: input.mode ?? paper.mode, external: true, sourceUrl: paper.sourceUrl };
      const mode = input.mode ?? paper.mode;
      const args = { content: paper.content, grade: paper.level, subject: paper.subject, term: paper.year, level: paper.level, title: paper.title };
      return { content: mode === "original" ? rebrandUploadedNotes(args) : modifyUploadedNotes(args), title: paper.title, mode, external: false, sourceUrl: paper.sourceUrl };
    }),
    // Teacher download path for admin-uploaded papers: 75% preview, full text
    // held server-side behind a token; unlocks after payment or admin-free.
    prepareDownload: publicProcedure.input(z.object({ id: z.number().int().positive(), mode: z.enum(["original", "modified"]).optional() })).mutation(async ({ input, ctx }) => {
      const paper = await getKnecPaper(input.id);
      if (!paper || !paper.enabled || !paper.rightsConfirmed) throw new Error("This past paper is not available.");
      if (!paper.content) throw new Error("This paper is hosted at the free external source — open the source link instead.");
      const mode = input.mode ?? paper.mode;
      const args = { content: paper.content, grade: paper.level, subject: paper.subject, term: paper.year, level: paper.level, title: paper.title };
      const full = mode === "original" ? rebrandUploadedNotes(args) : modifyUploadedNotes(args);
      const gated = await gatePreview(full, { user: ctx.user, documentType: "KNEC Past Paper Practice", grade: paper.level, subject: paper.subject, title: paper.title });
      return { content: gated.content, preview: gated.preview, documentToken: gated.documentToken, title: paper.title, level: paper.level, subject: paper.subject, year: paper.year, mode };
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
    providerStatus: publicProcedure.query(async () => ({
      ...getAIProviderStatus(await getAiPolishSettings()),
    })),
    aiSettings: adminProcedure.query(() => getAiPolishSettings()),
    updateAiSettings: adminProcedure.input(z.object({
      polishEnabled: z.boolean(),
      polishProvider: z.string().min(1).max(60),
      fallbackEnabled: z.boolean(),
      polishMode: z.enum(["all", "single", "auto"]).default("all"),
      generationMode: z.enum(["default", "ai-only", "engines-only", "both"]).default("default"),
      concurrencyCap: z.number().int().min(1).max(11).default(11),
      parallelTimeoutMs: z.number().int().min(5000).max(60000).default(25000),
    })).mutation(({ input }) => saveAiPolishSettings(input)),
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
        generationMode: z.enum(["default", "ai-only", "engines-only", "both"]).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const settings = await getAiPolishSettings();
        const mode = input.generationMode ?? settings.generationMode;
        if (mode !== "engines-only") {
          const result = await generateQualityTeachingDocument({ ...input, generationMode: mode });
          const gated = await gatePreview(result.content, { user: ctx.user, documentType: input.docType, grade: input.grade, subject: input.subject, title: `${input.docType} - ${input.grade} - ${input.subject}` });
          return { ...result, content: gated.content, preview: gated.preview, documentToken: gated.documentToken };
        }
        const result = generateAutomaticScheme(input);
        const gated = await gatePreview(result.content, { user: ctx.user, documentType: input.docType, grade: input.grade, subject: input.subject, title: `${input.docType} - ${input.grade} - ${input.subject}` });
        return { ...result, generationMode: mode, polish: { applied: false, provider: null, mode: settings.polishMode, results: [], note: "Generation engines only: BRITECH Automatic Curriculum Engine used; no AI providers were called." }, content: gated.content, preview: gated.preview, documentToken: gated.documentToken };
      }),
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
        generationMode: z.enum(["default", "ai-only", "engines-only", "both"]).optional(),
        knecShared: z.object({ levelKey: z.string().max(20), area: z.string().max(120), year: z.string().regex(/^(19|20)\d{2}$/), forceRegenerate: z.boolean().optional() }).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        // Shared KNEC preview: same paper for everyone per level+area+year.
        const shared = input.knecShared && /knec|marking scheme/i.test(input.docType) ? input.knecShared : null;
        const sharedKey = shared ? knecSharedPreviewKey(shared.levelKey, shared.area, shared.year, input.docType) : null;
        const seed = sharedKey ? knecDeterministicSeed(sharedKey) : 0;
        const force = Boolean(shared?.forceRegenerate && ctx.user?.role === "admin"); // regenerate only admin/force
        if (sharedKey && !force) {
          const cached = await getKnecSharedPreview(sharedKey);
          if (cached?.content) {
            const corrected = enforceKnecYear(cached.content, shared!.year); if (corrected !== cached.content) await storeKnecSharedPreview(sharedKey, corrected, seed);
            const gated = await gatePreview(corrected, { user: ctx.user, documentType: input.docType, grade: input.grade, subject: input.subject, title: knecPaperTitle(shared!.levelKey, shared!.year, shared!.area, input.docType) });
            return { content: gated.content, preview: gated.preview, documentToken: gated.documentToken, provider: "BRITECH shared KNEC preview cache", model: `seed-${seed}`, generationMode: input.generationMode ?? "default", sharedPreview: { key: sharedKey, cached: true, seed }, quality: { score: 90, passed: 1, total: 1, repaired: false, checks: [{ label: "Shared preview", passed: true, detail: `${shared!.levelKey} ${shared!.year} ${shared!.area} — same preview for all users` }], note: "Reused shared preview for this level, learning area and year." } };
          }
        }
        if (/lesson notes/i.test(input.docType)) {
          const uploaded = await findUploadedNotesForGeneration(input.grade, input.subject, input.term);
          if (uploaded) {
            const args = { content: uploaded.content, grade: input.grade, subject: input.subject, term: input.term, level: input.level, title: uploaded.title };
            const full = uploaded.mode === "original" ? rebrandUploadedNotes(args) : modifyUploadedNotes(args);
            const gated = await gatePreview(full, { user: ctx.user, documentType: input.docType, grade: input.grade, subject: input.subject, title: `${input.docType} - ${input.grade} - ${input.subject}` });
            const settings = await getAiPolishSettings();
            return { content: gated.content, provider: uploaded.mode === "original" ? "BRITECH Uploaded Notes (Original)" : "BRITECH Uploaded Notes (Modified)", model: "admin-upload", generationMode: input.generationMode ?? settings.generationMode, polish: { applied: false, provider: null, mode: settings.polishMode, results: [], note: "Admin-uploaded notes respected for this grade/learning area in every generation mode." }, preview: gated.preview, documentToken: gated.documentToken, source: "uploaded-notes",
              quality: { score: uploaded.qualityScore ?? 90, passed: 1, total: 1, repaired: false, checks: [{ label: "Admin-uploaded notes", passed: true, detail: `${uploaded.grade} ${uploaded.subject} ${uploaded.term || ""} · ${uploaded.mode} mode` }], note: "Admin-uploaded notes matched this grade and learning area." } };
          }
        }
        const result = await generateQualityTeachingDocument(sharedKey ? { ...input, additionalInstructions: `Academic year: ${shared!.year}. Selected KNEC paper year is ${shared!.year} — use ${shared!.year} in title and header, never the current year.\n${input.additionalInstructions ?? ""}\nDeterministic seed ${seed} for ${shared!.levelKey} ${shared!.year} ${shared!.area}: generate the same paper every time for this seed.` } : input);
        if (sharedKey) { result.content = enforceKnecYear(result.content, shared!.year); await storeKnecSharedPreview(sharedKey, result.content, seed); }
        const gated = await gatePreview(result.content, { user: ctx.user, documentType: input.docType, grade: input.grade, subject: input.subject, title: shared ? knecPaperTitle(shared.levelKey, shared.year, shared.area, input.docType) : `${input.docType} - ${input.grade} - ${input.subject}` });
        return { ...result, content: gated.content, preview: gated.preview, documentToken: gated.documentToken, ...(sharedKey ? { sharedPreview: { key: sharedKey, cached: false, seed } } : {}) };
      }),
  }),

  documents: router({
    // PDF-format preview for ANY document type: renders the actual PDF
    // (same layout as the paid download) so previews never show abnormal
    // HTML arrangements. With a documentToken the full text stays
    // server-side and the 75% gate is re-applied here (admin full preview
    // per settings); without a token only the already-gated preview
    // content the client holds is rendered. This never unlocks download.
    previewPdf: publicProcedure.input(z.object({
      documentType: z.string().min(1).max(100),
      title: z.string().min(1).max(255),
      grade: z.string().max(30).optional(),
      subject: z.string().max(120).optional(),
      content: z.string().min(1).max(400000),
      documentToken: z.string().max(200).optional(),
    })).mutation(async ({ input, ctx }) => {
      let previewContent = input.content;
      let preview: { isPreview: boolean; percent: number } = { isPreview: false, percent: 100 };
      if (input.documentToken) {
        const stored = await getGeneratedDocumentByToken(input.documentToken);
        if (stored?.content) {
          const settings = await getPreviewSettings();
          if (ctx.user?.role === "admin" && settings.adminFullPreview) { previewContent = stored.content; }
          else { const t = truncatePreview(stored.content, settings.previewPercent, settings.lockMessage); previewContent = t.content; preview = { isPreview: t.isPreview, percent: t.percent }; }
        }
      }
      const pdf = await createPdfBufferWithPhotos(purchasedDocumentPdfOptions({ documentType: input.documentType, title: input.title, grade: input.grade, subject: input.subject, content: previewContent }));
      return { fileName: safePdfFileName(input.title), contentBase64: pdf.toString("base64"), mimeType: "application/pdf" as const, preview };
    }),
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
    initiate: protectedProcedure.input(z.object({ documentType: z.string().min(1).max(100), level: z.string().min(1).max(40), grade: z.string().min(1).max(20), pathway: z.string().max(50).optional(), subject: z.string().min(1).max(100), title: z.string().min(1).max(255), content: z.string().min(1).max(400000), documentToken: z.string().max(200).optional(), phoneNumber: z.string().min(9).max(20) })).mutation(async ({ input, ctx }) => {
      if (!ctx.user.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ctx.user.email)) throw new Error("Add a valid email address to your teacher account before paying. Your receipt will be sent there.");
      let fullContent = input.content;
      let pricedType = input.documentType;
      if (input.documentToken) {
        const stored = await getGeneratedDocumentByToken(input.documentToken);
        if (stored?.content) {
          fullContent = stored.content;
          // Price follows the stored document, not a client-chosen label.
          if (stored.documentType) pricedType = String(stored.documentType);
        }
      }
      // Official KNEC downloads must be priced as KNEC documents.
      if (parseOfficialKnecSelection(fullContent) && !/knec|past paper|marking/i.test(pricedType)) pricedType = "KNEC Past Paper Practice";
      const configuredPrice = await getPricingForDocument(pricedType);
      if (!configuredPrice?.isActive) throw new Error("This document type is not currently available for purchase.");
      const purchase = await createDocumentPurchase({ ...input, documentType: pricedType, content: fullContent, userId: ctx.user?.id, amountKes: configuredPrice.amountKes });
      try {
        const stk = await initiateTillStkPush({ purchaseId: purchase.purchaseId, amountKes: configuredPrice.amountKes, phoneNumber: input.phoneNumber });
        await attachPurchaseCheckout(purchase.purchaseId, stk.CheckoutRequestID!, stk.MerchantRequestID);
        return { ...purchase, checkoutRequestId: stk.CheckoutRequestID, message: stk.ResponseDescription ?? "Payment prompt sent." };
      } catch (error) {
        throw new Error(error instanceof Error ? error.message : "Unable to start the M-Pesa payment.");
      }
    }),
    status: publicProcedure.input(z.object({ purchaseId: z.number().int().positive(), checkoutRequestId: z.string().min(10).max(120) })).query(async ({ input }) => {
      const current = await getPurchaseStatus(input.purchaseId, input.checkoutRequestId);
      // Reconcile a pending purchase with Safaricom (throttled): covers a
      // callback whose verification query lagged behind the payment.
      if (current?.status === "pending") {
        const last = mpesaReconcileAt.get(input.checkoutRequestId) ?? 0;
        if (Date.now() - last > 15000) {
          mpesaReconcileAt.set(input.checkoutRequestId, Date.now());
          const verified = await queryStkPush(input.checkoutRequestId);
          if (verified !== "pending") {
            const { updatePurchaseFromCallback } = await import("./db");
            await updatePurchaseFromCallback({ checkoutRequestId: input.checkoutRequestId, status: verified, receipt: verified === "success" ? "Verified by Safaricom" : undefined }).catch(() => undefined);
            return getPurchaseStatus(input.purchaseId, input.checkoutRequestId);
          }
        }
      }
      return current;
    }),
    downloadPdf: publicProcedure.input(z.object({
      purchaseId: z.number().int().positive(),
      checkoutRequestId: z.string().min(10).max(120),
    })).mutation(async ({ input }) => {
      const payment = await getPurchaseStatus(input.purchaseId, input.checkoutRequestId);
      if (!payment || payment.status !== "success") throw new Error("The document becomes available after M-Pesa payment is verified.");
      const document = await getDownloadContent(input.purchaseId);
      if (!document?.content) throw new Error("The purchased document could not be found. Contact BRITECH support.");
      const officialSel = parseOfficialKnecSelection(document.content);
      if (officialSel) {
        const files = await fetchOfficialKnecPdfs(officialSel);
        return { fileName: files[0].fileName, contentBase64: files[0].pdf.toString("base64"), mimeType: "application/pdf" as const };
      }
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
      documentToken: z.string().max(200).optional(),
      emailCopy: z.boolean().optional(),
    })).mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") throw new Error("Admin free download is available to administrators only.");
      const officialSel = parseOfficialKnecSelection(input.content);
      if (officialSel) {
        const files = await fetchOfficialKnecPdfs(officialSel);
        let emailed = false;
        if (input.emailCopy && ctx.user.email) {
          const { sendOfficialKnecCopyEmail } = await import("./_core/emailAuth");
          await sendOfficialKnecCopyEmail({ to: ctx.user.email, title: input.title, pdfs: files.map(f => ({ filename: f.fileName, contentBase64: f.pdf.toString("base64") })) });
          emailed = true;
        }
        return { fileName: files[0].fileName, contentBase64: files[0].pdf.toString("base64"), mimeType: "application/pdf" as const, adminFree: true as const, emailed };
      }
      let fullContent = input.content;
      if (input.documentToken) { const stored = await getGeneratedDocumentByToken(input.documentToken); if (stored?.content) fullContent = stored.content; }
      const pdf = await createPdfBufferWithPhotos(purchasedDocumentPdfOptions({ documentType: input.documentType, title: input.title, grade: input.grade, subject: input.subject, content: fullContent }));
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
