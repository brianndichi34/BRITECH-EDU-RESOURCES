import { createApp } from "./server/_core/app";

// Vercel detects this default-exported Express app and runs it as a Function.
export default createApp();
