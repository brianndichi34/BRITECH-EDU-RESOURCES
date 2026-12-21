/**
 * Strand / sub-strand selection.
 *
 * Root bug this fixes: strands without a specific sub-strand list (most
 * Senior strands, e.g. Physics "Mechanics") all shared one identical
 * default sub-topic list. Selecting that strand — or one of its
 * sub-topics — therefore matched every strand, so all strands appeared
 * selected and generation included all of them. Default sub-topics are
 * now qualified by their strand, selection is tracked per strand, and a
 * manual selection always wins over automatic term coverage.
 */
export type TopicGroup = { strand: string; subtopics: string[] };

export function subtopicsForStrand(
  strand: string,
  subStrandOptions: Record<string, string[]>,
): string[] {
  const specific = subStrandOptions[strand];
  if (specific?.length) return [...specific];
  return (subStrandOptions.default ?? []).map(item => `${strand}: ${item}`);
}

export function topicGroupsForStrands(
  strands: readonly string[],
  subStrandOptions: Record<string, string[]>,
): TopicGroup[] {
  return strands.map(strand => ({ strand, subtopics: subtopicsForStrand(strand, subStrandOptions) }));
}

const ownersOf = (groups: readonly TopicGroup[], selectedSubStrands: readonly string[]) =>
  groups.filter(group => group.subtopics.some(item => selectedSubStrands.includes(item))).map(group => group.strand);

export function toggleSubStrandSelection(
  groups: readonly TopicGroup[],
  selectedSubStrands: readonly string[],
  subtopic: string,
  checked: boolean,
): { selectedStrands: string[]; selectedSubStrands: string[] } {
  const next = checked
    ? [...new Set([...selectedSubStrands, subtopic])]
    : selectedSubStrands.filter(item => item !== subtopic);
  return { selectedSubStrands: next, selectedStrands: ownersOf(groups, next) };
}

export function toggleStrandSelection(
  groups: readonly TopicGroup[],
  selectedSubStrands: readonly string[],
  strand: string,
  checked: boolean,
): { selectedStrands: string[]; selectedSubStrands: string[] } {
  const children = groups.find(group => group.strand === strand)?.subtopics ?? [];
  const next = checked
    ? [...new Set([...selectedSubStrands, ...children])]
    : selectedSubStrands.filter(item => !children.includes(item));
  return { selectedSubStrands: next, selectedStrands: ownersOf(groups, next) };
}

/**
 * What generation must use. Any manual sub-strand selection wins: only
 * its owning strand(s) and exactly those sub-strands are planned.
 * Automatic full-term coverage applies only when nothing was selected.
 */
export function resolvePlanTopics(input: {
  groups: readonly TopicGroup[];
  selectedStrands: readonly string[];
  selectedSubStrands: readonly string[];
}): { strands: string[]; topics: string[]; automatic: boolean } {
  const available = input.groups.map(group => group.strand);
  if (input.selectedSubStrands.length) {
    const owners = ownersOf(input.groups, input.selectedSubStrands);
    const strands = owners.length
      ? owners
      : input.selectedStrands.filter(item => available.includes(item));
    return {
      strands: strands.length ? strands : available.slice(0, 1),
      topics: [...input.selectedSubStrands],
      automatic: false,
    };
  }
  const chosenStrands = input.selectedStrands.filter(item => available.includes(item));
  if (chosenStrands.length) {
    return {
      strands: chosenStrands,
      topics: [...new Set(input.groups.filter(g => chosenStrands.includes(g.strand)).flatMap(g => g.subtopics))],
      automatic: false,
    };
  }
  return {
    strands: available,
    topics: [...new Set(input.groups.flatMap(g => g.subtopics))],
    automatic: true,
  };
}

/** True when a strand has its own sourced sub-strand list. */
export function hasSpecificSubtopics(
  strand: string,
  subStrandOptions: Record<string, string[]>,
): boolean {
  return Boolean(subStrandOptions[strand]?.length);
}

/**
 * True when any strand falls back to the generic coverage steps
 * (Concept development, Guided practice, …). No sourced Senior
 * sub-strand data exists in this repo, so those steps are lesson
 * phases/coverage steps and the UI must label them as such, never as
 * official KICD sub-strands.
 */
export function usesGenericCoverageSteps(
  strands: readonly string[],
  subStrandOptions: Record<string, string[]>,
): boolean {
  return strands.some(strand => !hasSpecificSubtopics(strand, subStrandOptions));
}

/**
 * Automatic term-content selection (default in schemes).
 *
 * The year's sub-strands, in curriculum order, are split into three
 * sequential term workloads weighted by typical term length
 * (Term 1 ≈ 37%, Term 2 ≈ 37%, Term 3 ≈ 26%): Term 1 takes the first
 * block, Term 2 the next, Term 3 the remainder — never the same topics
 * every term. The block is also capped by teaching capacity
 * (weeks × lessons/week, at least ~3 lessons per sub-strand) so a
 * short term is not overloaded; surplus topics stay unselected for
 * the teacher to add. This is a preselection only: any manual
 * deselect/reselect wins until grade/subject/term changes.
 */
export function autoSelectTermContent(input: {
  groups: readonly TopicGroup[];
  term: string;
  weeks?: number;
  lessonsPerWeek?: number;
}): { strands: string[]; topics: string[] } {
  const ordered = input.groups.flatMap(group => group.subtopics.map(topic => ({ strand: group.strand, topic })));
  const unique = ordered.filter((item, index) => ordered.findIndex(other => other.topic === item.topic) === index);
  if (!unique.length) return { strands: [], topics: [] };
  const termIndex = /2/.test(input.term) ? 1 : /3/.test(input.term) ? 2 : 0;
  const weights = [0.37, 0.37, 0.26];
  const start = Math.round(unique.length * weights.slice(0, termIndex).reduce((sum, w) => sum + w, 0));
  const end = termIndex === 2 ? unique.length : Math.max(start + 1, Math.round(unique.length * weights.slice(0, termIndex + 1).reduce((sum, w) => sum + w, 0)));
  let block = unique.slice(Math.min(start, unique.length - 1), Math.max(end, Math.min(start, unique.length - 1) + 1));
  const capacity = Math.floor(((input.weeks || 13) * (input.lessonsPerWeek || 5)) / 3);
  if (capacity >= 1 && block.length > capacity) block = block.slice(0, capacity);
  return {
    strands: [...new Set(block.map(item => item.strand))],
    topics: block.map(item => item.topic),
  };
}

/**
 * First-arrival guard for automatic term selection.
 *
 * Bug: re-entering Step 4 with the same grade/subject/term as a restored
 * draft cleared the selection (resetCurriculumFocus) while
 * automaticTermCoverage was already true and grade/subject/term/strands
 * were unchanged — so the auto-select effect never re-ran and Step 4
 * showed "automatic … selected (0 sub-strands)" with Continue disabled.
 * The effect must therefore also react to the selection itself: while
 * automatic mode is on, an empty or stale selection is (re)filled with
 * the automatic term workload. Manual mode (automatic=false) is never
 * touched, so a teacher's reselect/clear always wins.
 */
export function automaticSelectionNeedsFill(input: {
  automatic: boolean;
  selectedSubStrands: readonly string[];
  autoTopics: readonly string[];
}): boolean {
  if (!input.automatic || !input.autoTopics.length) return false;
  if (!input.selectedSubStrands.length) return true;
  const selected = new Set(input.selectedSubStrands);
  return input.autoTopics.length !== selected.size || input.autoTopics.some(topic => !selected.has(topic));
}

/**
 * Automatic/manual state for a restored draft or saved preferences.
 * An explicit saved flag wins; a legacy draft with a non-empty
 * selection is a manual selection and is respected; a legacy draft
 * with an empty selection re-auto-selects (never dead-ends at 0).
 */
export function restoredAutomaticTermCoverage(input: {
  savedFlag?: unknown;
  selectedSubStrands?: readonly string[] | null;
}): boolean {
  if (typeof input.savedFlag === "boolean") return input.savedFlag;
  return !(input.selectedSubStrands?.length);
}
