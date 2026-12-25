import type { TeachingDocumentInput } from "./aiProviders";
import { sanitizeGeneratedContent, showTextbookPagesFromInstructions } from "../../shared/schemeContent";
import { doubleLessonRowLabel, doubleLessonsFromInstructions, doubleLessonsSummary } from "../../shared/doubleLessons";

type SchemeLesson = {
  week: number;
  lesson: number | string;
  strand: string;
  topic: string;
  outcome: string;
  inquiry: string;
  experiences: string;
  resources: string;
  assessment: string;
  remarks: string;
};

const clean = (value: string) => value.replace(/[|\r\n]+/g, " ").replace(/\s+/g, " ").trim();
const unique = (items: string[]) => items.map(clean).filter(Boolean).filter((item, index, all) => all.indexOf(item) === index);
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const FIELD_LABELS = [
  "Selected strands", "Selected topics/sub-strands", "Final topic to cover up to",
  "Additional curriculum scope", "Academic year", "Lessons per week", "Lesson duration",
  "Starting week", "Calendar dates", "Selected learning resources", "Selected textbook(s)",
  "Show reference textbook page automatically", "Textbook page(s)/reference range", "Auto-selected textbook pages by sub-strand", "In every lesson/week row", "Additional textbooks", "Extracted textbook table of contents",
  "Learning areas/sections", "Primary curriculum focus", "Term date range", "Teaching weeks", "Lesson frequency", "Schedule begins", "School events", "Calendar view",
  "Verified textbook reference data (internal only)",
  "Non-teaching weeks / breaks", "Reference scheme/template ID", "Additional available resources", "Preferred methodologies", "Assessment approaches",
  "Core competencies", "PCIs and values", "Layout", "Strand topic map", "Double lessons",
];

function extractField(text: string, label: string): string {
  const startPattern = new RegExp("(?:^|\\s)" + escapeRegExp(label) + ":\\s*", "i");
  const match = startPattern.exec(text);
  if (!match) return "";
  const start = match.index + match[0].length;
  const remainder = text.slice(start);
  const nextField = new RegExp("\\s+(?:" + FIELD_LABELS.map(escapeRegExp).join("|") + "):\\s*", "i").exec(remainder);
  return clean(remainder.slice(0, nextField ? nextField.index : undefined)).replace(/[.;]+$/, "").trim();
}

function extractList(text: string, label: string): string[] {
  // Planning details join list items with "; " — splitting on commas too
  // would shred topics such as "Fractions, decimals and percentages".
  return unique(extractField(text, label).split(/[;\n]+/));
}

function extractRawField(text: string, label: string): string {
  const startPattern = new RegExp("(?:^|\\s)" + escapeRegExp(label) + ":\\s*", "i");
  const match = startPattern.exec(text);
  if (!match) return "";
  const start = match.index + match[0].length;
  const remainder = text.slice(start);
  const nextField = new RegExp("\\s+(?:" + FIELD_LABELS.map(escapeRegExp).join("|") + "):\\s*", "i").exec(remainder);
  return remainder.slice(0, nextField ? nextField.index : undefined).trim();
}

type TextbookTocEntry = { chapter: string; topic: string; pages: string };

function parseTextbookToc(text: string): TextbookTocEntry[] {
  return text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
    const parts = line.split("|").map(part => part.trim());
    if (parts.length < 3) return null;
    const pages = parts[parts.length - 1].replace(/^(?:pp?\.?|pages?)\s*/i, "").trim();
    if (!/^\d+(?:\s*[-–—]\s*\d+)?(?:\s*,\s*\d+(?:\s*[-–—]\s*\d+)?)*$/.test(pages)) return null;
    if ([...pages.matchAll(/(\d+)\s*[-–—]\s*(\d+)/g)].some(range => Number(range[2]) < Number(range[1]))) return null;
    return { chapter: parts[0], topic: parts.slice(1, -1).join(" — "), pages };
  }).filter((entry): entry is TextbookTocEntry => Boolean(entry));
}

function defaultResourcesForTopic(topic: string, subject: string): string[] {
  const value = `${topic} ${subject}`.toLowerCase();
  if (/electric|circuit|bulb|wire|energy/i.test(value)) return ["dry cells", "connecting wires", "bulbs", "switches", "circuit diagrams/charts"];
  if (/safety|laboratory|lab|hazard|first aid/i.test(value)) return ["safety rules chart", "safety goggles", "protective gloves", "first-aid kit"];
  if (/cell|microscope|specimen|tissue/i.test(value)) return ["microscope", "prepared slides/specimens", "cell diagrams/charts", "exercise books"];
  if (/plant|crop|soil|seed|germination|farm|livestock/i.test(value)) return ["soil samples", "seeds or plant specimens", "hand tools", "watering can", "observation charts"];
  if (/integer|number|fraction|decimal|ratio|algebra|count|place value/i.test(value)) return ["number line", "number cards", "counters", "exercise books"];
  if (/angle|shape|geometry|measurement|perimeter|area|volume|length/i.test(value)) return ["ruler", "protractor", "geometry set", "measuring tape", "shape cards"];
  if (/map|location|direction|environment|weather|climate|landform|history|community/i.test(value)) return ["map or atlas", "photographs/charts", "local environment observations", "exercise books"];
  if (/reading|phonics|vocabulary|grammar|writing|story|poem|language/i.test(value)) return ["reader or storybook", "word cards", "dictionary", "exercise books"];
  return ["approved learner's book or curriculum design", "topic charts/diagrams", "exercise books", "board and markers"];
}

function lessonSpecificResources(topic: string, candidates: string[]): string[] {
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const ignored = new Set(["and", "the", "of", "in", "to", "for", "with", "an", "a", "from", "using", "use", "lesson", "learning"]);
  const topicWords = new Set(normalize(topic).split(" ").filter(word => word.length > 2 && !ignored.has(word)));
  const relevantPatterns: Array<{ topic: RegExp; aid: RegExp }> = [
    { topic: /integer|number line|whole number|fraction|decimal|ratio|algebra/i, aid: /number line|number cards?|counters?|fraction strips?|place value cards?|base ten blocks?/i },
    { topic: /angle|geometry|shape|measurement|perimeter|area|volume|length/i, aid: /ruler|protractor|compass|measuring tape|geometry set|measuring cylinder|measuring jug|measuring cup/i },
    { topic: /laboratory|scientific tool|measurement|temperature|heat|force|magnet|electric|mixture|substance|microscope|specimen/i, aid: /microscope|specimen|thermometer|stopwatch|spring balance|magnet|battery|bulb|wire|beaker|test tube|measuring cylinder|safety goggles|gloves/i },
    { topic: /plant|crop|soil|seed|livestock|farm|germination/i, aid: /seed|soil sample|hoe|watering can|potted plant|specimen|farm tool/i },
    { topic: /map|location|direction|environment|weather|climate|landform/i, aid: /map|atlas|globe|compass|weather instrument|photograph/i },
    { topic: /reading|phonics|vocabulary|grammar|writing|story|poem/i, aid: /reader|word cards?|letter cards?|flashcards?|dictionary|storybook/i },
  ];
  return unique(candidates).filter(candidate => {
    const label = normalize(candidate);
    if (!label || /learner.?s books?|textbooks?|curriculum design|general materials|locally available materials|digital resources|charts? and posters?/i.test(candidate)) return false;
    const words = label.split(" ").filter(word => word.length > 2 && !ignored.has(word));
    if (words.some(word => topicWords.has(word))) return true;
    return relevantPatterns.some(rule => rule.topic.test(topic) && rule.aid.test(candidate));
  });
}

function estimateTopicWorkload(topic: string): number {
  const words = topic.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const demanding = (topic.match(/investigat|experiment|design|construct|analyse|analy[sz]e|evaluate|calculate|solve|demonstrat|project|fieldwork|practical|interpret|classif|measure|compose|model|apply|compare/gi) || []).length;
  const breadth = (topic.match(/(?:and|including|with|through)|[,/]/gi) || []).length;
  return 1 + Math.min(1.25, Math.max(0, words.length - 2) * 0.12) + Math.min(1.75, demanding * 0.35) + Math.min(0.8, breadth * 0.2);
}

function allocateTopicsByWorkload(topics: string[], lessonCount: number): string[] {
  if (!topics.length || lessonCount <= 0) return [];
  if (topics.length > lessonCount) {
    // Keep every selected sub-strand in scope by combining adjacent items when
    // the available lesson count is smaller than the selected curriculum scope.
    return Array.from({ length: lessonCount }, (_, index) => {
      const start = Math.floor(index * topics.length / lessonCount);
      const end = Math.floor((index + 1) * topics.length / lessonCount);
      return topics.slice(start, Math.max(start + 1, end)).join("; ");
    });
  }
  const weights = topics.map(estimateTopicWorkload);
  const remaining = lessonCount - topics.length;
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const exact = weights.map(weight => remaining * weight / totalWeight);
  const extras = exact.map(value => Math.floor(value));
  let unassigned = remaining - extras.reduce((sum, value) => sum + value, 0);
  const order = exact.map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let i = 0; i < unassigned; i++) extras[order[i].index]++;
  return topics.flatMap((topic, index) => Array(extras[index] + 1).fill(topic));
}

function matchTextbookTopic(topic: string, entries: TextbookTocEntry[]): TextbookTocEntry | undefined {
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const ignored = new Set(["and", "the", "of", "in", "to", "for", "with", "an", "a", "introduction"]);
  const target = normalize(topic);
  const targetWords = target.split(" ").filter(word => word.length > 2 && !ignored.has(word));
  if (!targetWords.length) return undefined;
  const ranked = entries.map(entry => {
    const label = normalize(entry.topic);
    const combined = normalize(entry.chapter + " " + entry.topic);
    const words = new Set(combined.split(" ").filter(word => word.length > 2 && !ignored.has(word)));
    const overlap = targetWords.filter(word => words.has(word)).length;
    const score = label.includes(target) || target.includes(label) ? 1 : overlap / targetWords.length;
    return { entry, score };
  }).filter(item => item.score >= (targetWords.length === 1 ? 1 : 0.6)).sort((a, b) => b.score - a.score);
  if (!ranked.length) return undefined;
  if (ranked.length > 1 && ranked[0].score === ranked[1].score && ranked[0].entry.pages !== ranked[1].entry.pages) return undefined;
  return ranked[0].entry;
}

function table(headers: string[], rows: string[][]) {
  return [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map(row => `| ${row.map(value => clean(value)).join(" | ")} |`),
  ].join("\n");
}

function lessonActivities(topic: string, subject: string, lesson: number, methodology: string[]) {
  const approach = methodology.length ? methodology[lesson % methodology.length].toLowerCase() : "guided group work";
  const sequences = [
    [
      `Teacher introduces ${topic.toLowerCase()} through a familiar Kenyan home, school or community example.`,
      `Learners share prior knowledge, ask questions and record what they already know about ${topic.toLowerCase()}.`,
      `Pairs identify new ideas and report one observation to the class.`,
    ],
    [
      `Teacher models an example or process connected to ${topic.toLowerCase()} and explains the key steps.`,
      `Learners observe, ask questions and practise the steps using locally available materials.`,
      `Learners explain their method to a partner and correct errors using feedback.`,
    ],
    [
      `Teacher organises ${approach} focused on ${topic.toLowerCase()}.`,
      `Learners investigate, sort information or complete a practical task and record evidence.`,
      `Groups present findings and respond to questions from classmates.`,
    ],
    [
      `Teacher presents a real-life problem that requires learners to apply ${topic.toLowerCase()}.`,
      `Learners suggest possible solutions, justify their choices and complete a guided application task.`,
      `Learners compare solutions and explain what they have learned.`,
    ],
    [
      `Teacher gives a short individual task to check understanding of ${topic.toLowerCase()}.`,
      `Learners complete the task independently, then use a checklist or peer discussion to review their work.`,
      `Teacher gives targeted feedback and learners record one area for improvement.`,
    ],
  ];
  return sequences[(lesson - 1) % sequences.length].map((item, index) => `${index + 1}. ${item}`).join("<br>");
}

function objectiveFor(topic: string, lesson: number, grade: string, subject: string, isIntegers: boolean) {
  if (isIntegers) {
    const outcomes = [
      "identify integers in different situations",
      "represent integers on a number line in different situations",
      "carry out addition and subtraction of integers on a number line in real-life situations",
      "compare and order integers using a number line",
      "solve contextual problems involving addition and subtraction of integers",
      "use print or digital resources to extend learning about integers and reflect on their use in daily life",
    ];
    return [
      "By the end of the lesson, the learner should be able to:",
      `1. ${outcomes[(lesson - 1) % outcomes.length]}.`,
      "2. explain the steps used and communicate mathematical reasoning.",
      "3. apply the concept to an appropriate real-life situation.",
    ].join("<br>");
  }
  const verbs = ["identify and describe", "explain and illustrate", "demonstrate", "apply", "compare and justify"];
  return [
    "By the end of the lesson, the learner should be able to:",
    `1. ${verbs[(lesson - 1) % verbs.length]} ${topic.toLowerCase()} using relevant subject vocabulary.`,
    `2. demonstrate understanding of ${topic.toLowerCase()} through a guided task or example.`,
    `3. apply the knowledge or skill to a familiar ${grade.toLowerCase()} ${subject.toLowerCase()} context.`,
  ].join("<br>");
}

export function generateAutomaticScheme(input: TeachingDocumentInput) {
  const details = input.additionalInstructions || "";
  // The workspace sends "Lesson frequency: N per week" and "Schedule
  // begins at week N, lesson M"; older callers send the explicit labels.
  const lessonsPerWeek = Math.max(1, Math.min(20, Number(
    extractField(details, "Lessons per week")
    || details.match(/Lesson frequency:\s*(\d+)\s*per week/i)?.[1]
    || 5,
  )));
  const startWeek = Math.max(1, Math.min(52, Number(
    extractField(details, "Starting week")
    || details.match(/Schedule begins at week\s*(\d+)/i)?.[1]
    || 1,
  )));
  const selectedStrands = extractList(details, "Selected strands");
  const selectedTopics = extractList(details, "Selected topics/sub-strands");
  const scopeValue = extractField(details, "Additional curriculum scope");
  const scopeTopics = scopeValue && !/teacher to confirm|complete term coverage/i.test(scopeValue)
    ? unique(scopeValue.split(/[;,\n]+/))
    : [];
  const finalTopic = extractField(details, "Final topic to cover up to");
  const strands = selectedStrands.length
    ? selectedStrands
    : [`Teacher-selected ${input.subject} strand (confirm against the current curriculum design)`];
  const topics = unique([
    ...selectedTopics,
    ...scopeTopics,
    ...(finalTopic && !/teacher to specify|final topic for this term|let britech determine/i.test(finalTopic) ? [finalTopic] : []),
  ]);
  const topicSequence = topics.length
    ? topics
    : [`${input.subject} curriculum focus (select the exact sub-strands in the curriculum step)`];
  const resources = extractList(details, "Selected learning resources");
  const assessments = extractList(details, "Assessment approaches");
  const textbooks = unique([...extractList(details, "Selected textbook(s)"), ...extractList(details, "Additional textbooks")]);
  // Teacher toggle: when off, no page data is read at all, so rows list
  // textbook titles and lesson materials only.
  const showTextbookPages = showTextbookPagesFromInstructions(details);
  const rawPages = showTextbookPages ? extractField(details, "Textbook page(s)/reference range") : "";
  const pageMatch = rawPages.match(/(?:pp?\.?|pages?)\s*\d+(?:\s*[-\u2013\u2014]\s*\d+)?/i);
  const pages = pageMatch ? pageMatch[0].replace(/\s+/g, " ") : "";
  const autoSelectedPages: TextbookTocEntry[] = (showTextbookPages ? extractField(details, "Auto-selected textbook pages by sub-strand") : "").split(/\.?\s+In every lesson\/week row/i)[0]
    .split(";")
    .map(part => part.trim())
    .map(part => {
      const match = /^(.+?):\s*(?:pp?\.?|pages?)\s*(\d+(?:\s*[-\u2013\u2014]\s*\d+)?)$/i.exec(part);
      return match ? { chapter: "", topic: match[1].trim(), pages: match[2].replace(/\s+/g, "") } : null;
    })
    .filter((entry): entry is TextbookTocEntry => Boolean(entry));
  const tocText = (extractRawField(details, "Verified textbook reference data (internal only)")
    || extractRawField(details, "Extracted textbook table of contents"))
    .split(/\.?\s+Use it only to verify/i)[0]
    .trim();
  const tocEntries = showTextbookPages ? parseTextbookToc(tocText) : [];
  const additionalResources = extractField(details, "Additional available resources");
  const methodologies = extractList(details, "Preferred methodologies");
  const calendar = extractField(details, "Calendar dates");
  const nonTeachingBreaks = extractField(details, "Non-teaching weeks / breaks");
  const breakWeeks = new Map<number, string>();
  for (const match of calendar.matchAll(/(?:Week|Wk)\s*(\d+)\s*:\s*([^;,]+)/gi)) {
    const weekNumber = Number(match[1]);
    if (Number.isInteger(weekNumber) && weekNumber >= startWeek && weekNumber < startWeek + input.weeks) {
      breakWeeks.set(weekNumber, clean(match[2]));
    }
  }
  for (const match of nonTeachingBreaks.matchAll(/(?:^|[;\n])\s*(?:(?:Week|Wk)\s*)?(\d+)\s*[:\-]\s*([^;\n]+)|([^;\n]+?)\s*\(\s*(?:Week|Wk)\s*(\d+)\s*,\s*([^\)]+)\)/gi)) {
    const weekNumber = Number(match[1] || match[4]);
    const label = clean(match[2] || `${match[3] || "Term interruption"} (${match[5] || "break"})`);
    if (Number.isInteger(weekNumber) && weekNumber >= startWeek && weekNumber < startWeek + input.weeks) breakWeeks.set(weekNumber, label);
  }
  // Also accept "Week 7 (mid-term break)" free-text form.
  for (const match of nonTeachingBreaks.matchAll(/(?:Week|Wk)\s*(\d+)\s*\(([^)]+)\)/gi)) {
    const weekNumber = Number(match[1]);
    if (Number.isInteger(weekNumber) && weekNumber >= startWeek && weekNumber < startWeek + input.weeks)
      breakWeeks.set(weekNumber, clean(match[2]));
  }
  const teachingWeekCount = input.weeks - breakWeeks.size;
  const plannedTeachingLessons = teachingWeekCount * lessonsPerWeek;
  const topicLessonSchedule = allocateTopicsByWorkload(topicSequence, plannedTeachingLessons);
  const academicYear = extractField(details, "Academic year") || String(new Date().getFullYear());
  // "Strand topic map: Numbers=Fractions, decimals;; Measurement=Length"
  const strandByTopic = new Map<string, string>();
  for (const pair of extractRawField(details, "Strand topic map").split(";;")) {
    const eq = pair.indexOf("=");
    if (eq < 1) continue;
    const strandName = clean(pair.slice(0, eq));
    for (const topicName of pair.slice(eq + 1).split(";")) {
      const key = clean(topicName).toLowerCase();
      if (key && strandName) strandByTopic.set(key, strandName);
    }
  }
  const isIntegers = input.grade === "Grade 8" && input.subject.toLowerCase() === "mathematics" && topicSequence.some(topic => /integer/i.test(topic));
  const lessons: SchemeLesson[] = [];
  let globalIndex = 0;

  for (let weekIndex = 0; weekIndex < input.weeks; weekIndex++) {
    const week = startWeek + weekIndex;
    const interruption = breakWeeks.get(week);
    if (interruption) {
      lessons.push({ week, lesson: "", strand: "", topic: interruption.toUpperCase(), outcome: "", inquiry: "", experiences: "", resources: "", assessment: "", remarks: "" });
      continue;
    }
    for (let lessonIndex = 0; lessonIndex < lessonsPerWeek; lessonIndex++) {
      const topic = topicLessonSchedule[globalIndex] || topicSequence[0];
      const topicIndex = Math.max(0, topicSequence.indexOf(topic.split("; ")[0]));
      const strandIndex = Math.min(strands.length - 1, Math.floor(topicIndex * strands.length / topicSequence.length));
      const lessonNumber = lessonIndex + 1;
      const matchedToc = matchTextbookTopic(topic, tocEntries) || matchTextbookTopic(topic, autoSelectedPages);
      const textbookReferences = textbooks.map((book, index) => {
        if (index === 0 && matchedToc) return `${book}, pp. ${matchedToc.pages}`;
        if (index === 0 && pages) return `${book}, ${pages}`;
        return book;
      });
      const specificAids = lessonSpecificResources(topic, [
        ...resources,
        ...additionalResources.split(/[;,\\n]+/),
      ]);
      const suggestedAids = textbookReferences.length || specificAids.length
        ? defaultResourcesForTopic(topic, input.subject).filter(aid => !/learner.?s book|curriculum design/i.test(aid)).slice(0, 3)
        : [];
      const resourceList = unique([...textbookReferences, ...specificAids, ...suggestedAids]);
      lessons.push({
        week,
        lesson: lessonNumber,
        strand: strandByTopic.get(topic.split("; ")[0].toLowerCase()) || strands[strandIndex] || strands[0],
        topic,
        outcome: objectiveFor(topic, globalIndex + 1, input.grade, input.subject, isIntegers),
        inquiry: `How can ${topic.toLowerCase()} help us understand or solve a question in ${input.subject.toLowerCase()} and everyday life?`,
        experiences: lessonActivities(topic, input.subject, lessonNumber, methodologies),
        resources: unique(resourceList).join("<br>"),
        assessment: [
          "Observation of learner participation and practical performance",
          assessments.join(", ") || "Oral questions and a short written or practical task",
          `Review learner responses and work for evidence of ${topic.toLowerCase()}.`,
        ].map((item, index) => `${index + 1}. ${item}`).join("<br>"),
        remarks: "",
      });
      globalIndex++;
    }
  }

  // Double lessons: merge each selected consecutive pair in a week into
  // ONE scheme row covering both lesson slots, without losing either
  // lesson's topic, objectives, activities or assessment.
  const lessonDuration = Number(details.match(/lesson duration:\s*(\d+)/i)?.[1] || extractField(details, "Lesson duration")) || 0;
  const doublePairs = doubleLessonsFromInstructions(details, lessonsPerWeek);
  const pairByFirst = new Map(doublePairs.map(label => { const [first, second] = label.split("-").map(Number); return [first, { first, second, label }] as const; }));
  const joinUnique = (a: string, b: string, separator = "<br>") => unique([...a.split(/<br>/), ...b.split(/<br>/)]).join(separator);
  const mergedLessons: SchemeLesson[] = [];
  for (let index = 0; index < lessons.length; index++) {
    const current = lessons[index];
    const next = lessons[index + 1];
    const pair = typeof current.lesson === "number" ? pairByFirst.get(current.lesson) : undefined;
    if (pair && next && next.week === current.week && next.lesson === pair.second) {
      mergedLessons.push({
        week: current.week,
        lesson: doubleLessonRowLabel(pair, lessonDuration || undefined),
        strand: unique([current.strand, next.strand]).join("; "),
        topic: unique([current.topic, next.topic]).join(" + "),
        outcome: `${current.outcome}<br><strong>Second part of double lesson:</strong><br>${next.outcome}`,
        inquiry: unique([current.inquiry, next.inquiry]).join("<br>"),
        experiences: `<strong>Part 1 (lesson ${pair.first}):</strong><br>${current.experiences}<br><strong>Part 2 (lesson ${pair.second}):</strong><br>${next.experiences}`,
        resources: joinUnique(current.resources, next.resources),
        assessment: `<strong>Part 1:</strong><br>${current.assessment}<br><strong>Part 2:</strong><br>${next.assessment}`,
        remarks: "",
      });
      index++;
    } else {
      mergedLessons.push(current);
    }
  }
  lessons.length = 0;
  lessons.push(...mergedLessons);
  const doubleRowCount = lessons.filter(item => typeof item.lesson === "string" && item.lesson.includes("Double lesson")).length;
  const actualLessons = lessons.filter(item => item.lesson !== "");
  const headers = ["WK", "LSN", "STRAND", "SUB-STRAND", "OBJECTIVES", "ACTIVITIES", "KEY INQUIRY Q.", "Learning Resources", "ASSESSMENT", "REMARKS"];
  const rows = lessons.map(row => [
    String(row.week), String(row.lesson), row.strand, row.topic, row.outcome,
    row.experiences, row.inquiry, row.resources, row.assessment, row.remarks,
  ]);
  const termLabel = input.term.replace(/^Term\s*/i, "TERM ");
  const content = [
    input.docType === "Annual Teaching Plans" ? "# ANNUAL TEACHING PLAN" : "# SCHEME OF WORK",
    `**${input.subject.toUpperCase()}**`,
    `**${input.grade.toUpperCase()}  ${academicYear}**`,
    `**${termLabel.toUpperCase()}**`,
    `**${(input.school && !/^your school$/i.test(input.school.trim()) ? input.school : "SCHOOL NAME").toUpperCase()}**`,
    "",
    `_Teacher: ${input.teacher && !/^your name$/i.test(input.teacher.trim()) ? input.teacher : "____________________"}_`,
    "",
    table(headers, rows),
    "",
    "## Planning summary",
    `- Specific learning outcomes: stated per lesson in the OBJECTIVES column.`,
    `- Key inquiry questions: stated per lesson in the KEY INQUIRY Q. column.`,
    `- Learner experiences: stated per lesson in the ACTIVITIES column.`,
    `- Core competencies: ${extractList(details, "Core competencies").join(", ") || "Communication and collaboration; critical thinking and problem solving; creativity and imagination; digital literacy"}.`,
    `- PCIs and values: ${extractList(details, "PCIs and values").join(", ") || "Safety and environmental awareness; integrity, respect and responsibility"}.`,
    `- Assessment evidence: observation, oral questions and learner work reviewed per lesson (ASSESSMENT column).`,
    `- Lesson structure: ${doublePairs.length ? `${doubleLessonsSummary(doublePairs, lessonsPerWeek, lessonDuration || undefined)} — each pair is one merged scheme row covering both lesson slots.` : "Single lessons throughout; no double lessons selected."}`,
    showTextbookPages
      ? `- Learning resources: selected textbook(s) with exact pages where available, plus lesson aids (Learning Resources column).`
      : `- Learning resources: selected textbook(s) and lesson aids (Learning Resources column).`,
    "",
    "## Teacher reflection (end of term)",
    "- Coverage completed / not completed: ________________________________________",
    "- Learner achievement and evidence: ________________________________________",
    "- Challenges and support needed: ________________________________________",
    "- Next term priorities: ________________________________________",
    "",
    `_Teaching plan: ${input.weeks} weeks · ${lessonsPerWeek} lessons per week · ${plannedTeachingLessons} lesson slots in ${actualLessons.length} scheme rows${doublePairs.length ? ` · ${doubleLessonsSummary(doublePairs, lessonsPerWeek, lessonDuration || undefined)} (${doubleRowCount} merged double-lesson rows)` : ""} · ${breakWeeks.size} interruption week(s). School calendar: ${calendar || "Teacher to confirm actual dates and interruptions"}._`,
    "",
    "_BY BRITECH · BRITECH EDU RESOURCES. Automatically prepared by BRITECH EDU RESOURCES. Review learning outcomes against the current approved curriculum design before classroom use._",
  ].join("\n");
  const cleanContent = sanitizeGeneratedContent(content, { showTextbookPages });

  if (!cleanContent.trim() || cleanContent.length < 500 || actualLessons.length === 0) {
    throw new Error("BRITECH could not build a complete scheme because no teaching lessons were allocated. Check the number of teaching weeks and remove any calendar entries that mark every week as a break, then try again.");
  }

  const checks = [
    { label: "Non-empty scheme content", passed: cleanContent.trim().length > 500 && actualLessons.length > 0, detail: `${cleanContent.length} characters and ${actualLessons.length} teaching lessons` },
    { label: "Every teaching week allocated", passed: new Set(lessons.map(item => item.week)).size === input.weeks && actualLessons.length === plannedTeachingLessons - doubleRowCount, detail: `${teachingWeekCount} teaching weeks × ${lessonsPerWeek} lessons (${plannedTeachingLessons} slots in ${actualLessons.length} rows), with ${breakWeeks.size} interruption week(s)` },
    { label: "Selected topics distributed by workload", passed: topicSequence.length > 0 && actualLessons.every(item => Boolean(item.topic)) && topicSequence.every(topic => actualLessons.some(item => item.topic.split("; ").includes(topic))), detail: `${topicSequence.length} curriculum topic(s) allocated across ${actualLessons.length} lessons using estimated scope complexity; multiple sub-strands are combined when lesson capacity is lower than scope` },
    { label: "Strands mapped to lessons", passed: strands.length > 0 && actualLessons.every(item => Boolean(item.strand)), detail: `${strands.length} strand(s) available for lesson mapping` },
    { label: "Learning activities included", passed: actualLessons.every(item => item.experiences.length > 40), detail: "Teacher and learner actions appear in every lesson" },
    { label: "Assessment included", passed: actualLessons.every(item => item.assessment.length > 20), detail: "Assessment evidence appears in every lesson" },
    { label: "Teacher remarks left blank", passed: lessons.every(item => item.remarks === ""), detail: "Remarks cells are intentionally empty for teacher completion" },
    { label: "Textbook page preference respected", passed: showTextbookPages || !/\bpp?\.\s*\d|\bpages?\s+\d/i.test(cleanContent), detail: showTextbookPages ? "Exact textbook pages cited where available" : "No textbook page numbers shown, as selected by the teacher" },
    { label: "Double lessons merged as selected", passed: doubleRowCount === doublePairs.length * teachingWeekCount, detail: doublePairs.length ? `${doubleLessonsSummary(doublePairs, lessonsPerWeek, lessonDuration || undefined)}; ${doubleRowCount} merged row(s)` : "No double lessons selected" },
    { label: "Objectives use the required lesson wording", passed: actualLessons.every(item => item.outcome.startsWith("By the end of the lesson, the learner should be able to:")), detail: "Each lesson has measurable learner-centred objectives" },
  ];
  const passed = checks.filter(check => check.passed).length;
  return {
    content: cleanContent,
    provider: "BRITECH Automatic Curriculum Engine",
    model: "curriculum-sequencer-v2",
    quality: {
      score: Math.round((passed / checks.length) * 100),
      passed,
      total: checks.length,
      repaired: false,
      note: checks.every(check => check.passed)
        ? "A complete lesson-by-lesson scheme was prepared. Teacher review of official curriculum wording remains required."
        : "The scheme did not pass every completeness check. Review the highlighted checks and complete the curriculum selections before use.",
      checks,
    },
  };
}
