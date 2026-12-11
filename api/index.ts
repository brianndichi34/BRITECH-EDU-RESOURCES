import { createApp } from "../server/_core/app";

// Vercel invokes the Express app as a serverless function for /api/* routes.
const app = createApp();

export default function handler(req: Parameters<typeof app>[0], res: Parameters<typeof app>[1]) {
  return app(req, res);
}
