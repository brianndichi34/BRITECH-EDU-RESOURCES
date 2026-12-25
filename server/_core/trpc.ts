import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    // Never leak internal DB/provider details to clients.
    if (error.code === "INTERNAL_SERVER_ERROR" && /database|sql|econn|enotfound|fetch failed|api[_ ]?key|secret|token|stack|undefined is not|cannot read/i.test(shape.message)) {
      return { ...shape, message: "Something went wrong on our side. Please try again." };
    }
    return shape;
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  // Temporary-password sessions may only set a permanent password / log out.
  if (ctx.user.mustChangePassword && opts.path !== "auth.changePassword") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Create your new password before continuing." });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (ctx.user?.mustChangePassword) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Create your new password before continuing." });
    }
    if (!ctx.user || ctx.user.role !== 'admin') {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);
