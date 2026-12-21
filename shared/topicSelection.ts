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
