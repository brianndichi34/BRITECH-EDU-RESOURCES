/**
 * Double-lesson settings shared by the workspace UI, the scheme engine
 * and any offline scheme path.
 *
 * A double lesson merges two consecutive timetable lessons in the same
 * week (e.g. lessons 1 and 2) into one teaching block. Pairs are stored
 * as "1-2" strings. A lesson may belong to at most one pair, and a pair
 * must lie within the teacher's lessons-per-week setting.
 */

export type DoubleLessonPair = { first: number; second: number; label: string };

const clampLessonsPerWeek = (value: unknown): number => {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(20, n) : 0;
};

/** Every selectable pair for a lessons-per-week value, e.g. 4 -> 1-2, 2-3, 3-4. */
export function doubleLessonOptions(lessonsPerWeek: unknown): string[] {
  const count = clampLessonsPerWeek(lessonsPerWeek);
  return Array.from({ length: Math.max(0, count - 1) }, (_, index) => `${index + 1}-${index + 2}`);
}

/**
 * Normalise a stored/selected value: keep only consecutive in-range
 * pairs, drop duplicates and any pair that overlaps an earlier pair,
 * and return them in lesson order.
 */
export function normalizeDoubleLessons(value: unknown, lessonsPerWeek: unknown): string[] {
  const count = clampLessonsPerWeek(lessonsPerWeek);
  if (!count || count < 2) return [];
  const raw: unknown[] = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[;,\n]+/)
      : [];
  const candidates: DoubleLessonPair[] = [];
  for (const item of raw) {
    const match = String(item ?? "").trim().match(/^(\d{1,2})\s*[-–—]\s*(\d{1,2})$/);
    if (!match) continue;
    const first = Number(match[1]);
    const second = Number(match[2]);
    if (second !== first + 1 || first < 1 || second > count) continue;
    candidates.push({ first, second, label: `${first}-${second}` });
  }
  candidates.sort((a, b) => a.first - b.first);
  const used = new Set<number>();
  const kept: string[] = [];
  for (const pair of candidates) {
    if (used.has(pair.first) || used.has(pair.second)) continue;
    used.add(pair.first);
    used.add(pair.second);
    kept.push(pair.label);
  }
  return kept;
}

export function parseDoubleLessonPairs(value: unknown, lessonsPerWeek: unknown): DoubleLessonPair[] {
  return normalizeDoubleLessons(value, lessonsPerWeek).map(label => {
    const [first, second] = label.split("-").map(Number);
    return { first, second, label };
  });
}

/**
 * Toggle one pair. Selecting a pair removes any overlapping pair, so the
 * setting can never contain e.g. both 1-2 and 2-3.
 */
export function toggleDoubleLesson(current: unknown, pair: string, lessonsPerWeek: unknown): string[] {
  const existing = normalizeDoubleLessons(current, lessonsPerWeek);
  if (existing.includes(pair)) return existing.filter(item => item !== pair);
  const [first, second] = pair.split("-").map(Number);
  const withoutOverlap = existing.filter(item => {
    const [a, b] = item.split("-").map(Number);
    return a !== first && a !== second && b !== first && b !== second;
  });
  return normalizeDoubleLessons([...withoutOverlap, pair], lessonsPerWeek);
}

/** Read "Double lessons: 1-2; 3-4." out of planning-details text. */
export function doubleLessonsFromInstructions(text: string, lessonsPerWeek: unknown): string[] {
  const match = (text || "").match(/Double lessons:\s*([^.]*)/i);
  if (!match || /none|no double/i.test(match[1])) return [];
  return normalizeDoubleLessons(match[1], lessonsPerWeek);
}

/** Planning-details fragment, always present so engines can rely on it. */
export function doubleLessonsPlanningText(value: unknown, lessonsPerWeek: unknown): string {
  const pairs = normalizeDoubleLessons(value, lessonsPerWeek);
  return `Double lessons: ${pairs.length ? pairs.join("; ") : "none"}.`;
}

/** Human summary, e.g. "Double lessons: 1–2 and 3–4 (80 minutes each)". */
export function doubleLessonsSummary(value: unknown, lessonsPerWeek: unknown, lessonDuration?: unknown): string {
  const pairs = normalizeDoubleLessons(value, lessonsPerWeek);
  if (!pairs.length) return "No double lessons";
  const duration = Math.floor(Number(lessonDuration));
  const minutes = Number.isFinite(duration) && duration > 0 ? ` (${duration * 2} minutes each)` : "";
  const labels = pairs.map(pair => pair.replace("-", "–"));
  const joined = labels.length === 1 ? labels[0] : `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
  return `Double lesson${pairs.length === 1 ? "" : "s"}: ${joined}${minutes}`;
}

/** Scheme-row label for a merged pair, e.g. "1–2 (Double lesson, 80 min)". */
export function doubleLessonRowLabel(pair: DoubleLessonPair, lessonDuration?: unknown): string {
  const duration = Math.floor(Number(lessonDuration));
  const minutes = Number.isFinite(duration) && duration > 0 ? `, ${duration * 2} min` : "";
  return `${pair.first}–${pair.second} (Double lesson${minutes})`;
}
