import type { Request, Response } from "express";

// Load the Express app lazily so import failures become a controlled response
// instead of Vercel's opaque FUNCTION_INVOCATION_FAILED page.
const appPromise = import("../server/_core/app").then(({ createApp }) => createApp());

export default async function handler(req: Request, res: Response) {
  try {
    const app = await appPromise;
    return app(req, res);
  } catch (error) {
    console.error("[Vercel API] Failed to initialize application", error);
    return res.status(500).json({ error: "API initialization failed." });
  }
}
