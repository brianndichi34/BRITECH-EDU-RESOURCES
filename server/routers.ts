import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import { clearDiagnostics, listDiagnostics } from "./_core/diagnostics";
import { generateTeachingDocument, isDeepSeekConfigured } from "./_core/deepseek";
import { z } from "zod";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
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
      provider: "DeepSeek",
      model: process.env.DEEPSEEK_MODEL ?? "deepseek-chat",
      configured: isDeepSeekConfigured(),
    })),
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
        additionalInstructions: z.string().max(4000).optional(),
      }))
      .mutation(({ input }) => generateTeachingDocument(input)),
  }),

  // TODO: add feature routers here, e.g.
  // todo: router({
  //   list: protectedProcedure.query(({ ctx }) =>
  //     db.getUserTodos(ctx.user.id)
  //   ),
  // }),
});

export type AppRouter = typeof appRouter;
