import { randomUUID } from "node:crypto";

export type DiagnosticLevel = "error" | "warning" | "info";
export type DiagnosticCategory = "auth" | "email" | "ai" | "payment" | "api" | "system";
export type DiagnosticEvent = {
  id: string;
  time: string;
  level: DiagnosticLevel;
  category: DiagnosticCategory;
  event: string;
  message: string;
  code?: string;
  status?: number;
  path?: string;
};

const MAX_EVENTS = 300;
const events: DiagnosticEvent[] = [];

function safeText(value: unknown, max = 220): string {
  return String(value ?? "").replace(/[\r\n\t]+/g, " ").replace(/(bearer\s+)[^\s]+/ig, "$1[redacted]").replace(/(api[_-]?key|password|token|secret|authorization)=?\s*[:=]?\s*[^\s,;]+/ig, "$1=[redacted]").slice(0, max);
}

export function recordDiagnostic(input: Omit<DiagnosticEvent, "id" | "time">) {
  const event: DiagnosticEvent = {
    id: randomUUID(),
    time: new Date().toISOString(),
    level: input.level,
    category: input.category,
    event: safeText(input.event, 80),
    message: safeText(input.message),
    ...(input.code ? { code: safeText(input.code, 80) } : {}),
    ...(input.status ? { status: input.status } : {}),
    ...(input.path ? { path: safeText(input.path, 120) } : {}),
  };
  events.unshift(event);
  if (events.length > MAX_EVENTS) events.length = MAX_EVENTS;
  if (event.level !== "info") console.warn("[BRITECH_DIAGNOSTIC]", event);
}

export function listDiagnostics(limit = 100, category?: string) {
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  return events.filter(event => !category || category === "all" || event.category === category).slice(0, safeLimit);
}

export function clearDiagnostics() {
  const removed = events.length;
  events.length = 0;
  return removed;
}
