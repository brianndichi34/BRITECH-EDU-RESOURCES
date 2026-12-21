import { generateLessonDocument } from "@shared/lessonEngine";
import { generateAssessmentDocument, isAssessmentDocumentType } from "@shared/assessmentEngine";

export type OfflineLessonInput = {
  pathway?: string;
  level: string;
  grade: string;
  subject: string;
  term: string;
  weeks: number;
  teacher: string;
  school: string;
  docType: string;
  additionalInstructions: string;
  lessonDuration?: number;
  lessonsPerWeek?: number;
};

const clean = (value: string) => value.replace(/\s+/g, " ").trim();
const titleCase = (value: string) => value.replace(/\b\w/g, letter => letter.toUpperCase());

function findTopics(details: string, subject: string): string[] {
  const match = details.match(/Selected topics\/sub-strands:\s*([^.]*)/i)
    ?? details.match(/Sub-strand\s+([^.;]*)/i);
  const candidates = (match?.[1] ?? "").split(";").map(clean).filter(Boolean);
  const filtered = candidates.filter(item => !/not specified|not supplied|none specified|cover the suitable/i.test(item));
  return filtered.length ? [...new Set(filtered)].slice(0, 8) : [subject + " concepts and applications"];
}

function diagramFor(subject: string, topics: string[]): string {
  const focus = topics[0] ?? "the concept";
  const s = subject.toLowerCase();
  if (/ concepts and applications$/i.test(focus)) {
    return [
      "CONNECT TO PRIOR KNOWLEDGE → EXPLORE THE IDEA",
      "                         ↓",
      "PRACTISE TOGETHER → APPLY IN A NEW CONTEXT → REFLECT"
    ].join("\n");
  }
  if (/biology|integrated science|science|chemistry|physics/.test(s)) {
    if (/food|ecolog|environment|living|organism|nutrition/i.test(focus)) {
      return [
        "SUNLIGHT → PRODUCERS → PRIMARY CONSUMERS → SECONDARY CONSUMERS",
        "                              ↘ DECOMPOSERS ↗",
        "Energy enters through producers; decomposers recycle nutrients into the environment."
      ].join("\n");
    }
    return [
      "🟦 OBSERVE → 🟨 ASK A QUESTION → 🟪 FORM A HYPOTHESIS",
      "                              ↓",
      "🟩 PLAN A FAIR TEST → 🟧 COLLECT EVIDENCE → 🟦 DRAW A CONCLUSION"
    ].join("\n");
  }
  if (/mathematics|math/.test(s)) {
    return [
      "UNDERSTAND THE PROBLEM → IDENTIFY THE GIVEN INFORMATION",
      "                              ↓",
      "CHOOSE A STRATEGY → WORK STEP BY STEP → CHECK THE ANSWER"
    ].join("\n");
  }
  if (/agriculture/.test(s)) {
    return [
      "IDENTIFY THE NEED → SELECT MATERIALS → PREPARE / PLANT",
      "                              ↓",
      "CARE AND MONITOR → OBSERVE RESULTS → REFLECT AND IMPROVE"
    ].join("\n");
  }
  return [
    "CONNECT TO PRIOR KNOWLEDGE → EXPLORE THE IDEA",
    "                         ↓",
    "PRACTISE TOGETHER → APPLY IN A NEW CONTEXT → REFLECT"
  ].join("\n");
}

const table = (headers: string[], rows: string[][]) => [
  `| ${headers.join(" | ")} |`,
  `| ${headers.map(() => "---").join(" | ")} |`,
  ...rows.map(row => `| ${headers.map((_, index) => String(row[index] ?? "").replace(/\|/g, "/").replace(/\n/g, " ")).join(" | ")} |`),
].join("\n");

const boundedWeeks = (value: number) => Math.max(1, Math.min(52, Number(value) || 13));
const topicLabel = (topics: string[]) => topics.slice(0, 4).join(", ");

function extractBreaks(details: string): string[] {
  const value = details.match(/Non-teaching weeks \/ breaks:\s*([\s\S]*?)(?:\. Reference scheme\/template ID:|$)/i)?.[1] || "";
  return value.split(/[;\n]+/).map(clean).filter(item => item && !/none specified/i.test(item));
}

function documentHeader(input: OfflineLessonInput, topics: string[], engineName: string) {
  const breaks = extractBreaks(input.additionalInstructions);
  const breakSection = breaks.length
    ? `\n## Term breaks and interruptions\n${breaks.map(item => `- ${item}`).join("\n")}\n\nThe break weeks above are excluded from normal lesson delivery and should be used for the stated interruption only.\n`
    : "\n## Term breaks and interruptions\n- No breaks or interruptions were selected for this document.\n";
  return `# ${input.docType.toUpperCase()} — BY BRITECH\n## ${input.grade.toUpperCase()} ${input.subject.toUpperCase()} · ${input.term.toUpperCase()}\n### ${input.docType}: ${titleCase(topics[0] || input.subject)}\n\n**School:** ${input.school && !/^your school$/i.test(input.school.trim()) ? input.school : "________________"}  \n**Teacher:** ${input.teacher && !/^your name$/i.test(input.teacher.trim()) ? input.teacher : "________________"}  \n**Level / Grade:** ${input.level} · ${input.grade}  \n**Learning area:** ${input.subject}  \n**Term:** ${input.term}  \n**Academic year:** ${input.additionalInstructions.match(/Academic year:\s*(\d{4})/i)?.[1] || new Date().getFullYear()}  \n**Focus:** ${topicLabel(topics)}\n\n> ${engineName}. This editable BRITECH draft uses the selected curriculum context and should be checked against the current KICD design and school policy before use.\n${breakSection}`;
}

function parseBreakWeeks(details: string): Set<number> {
  const breaks = extractBreaks(details);
  const weeks = new Set<number>();
  for (const item of breaks) {
    for (const match of item.matchAll(/week\s*(\d+)/gi)) weeks.add(Number(match[1]));
  }
  return weeks;
}

function lessonCount(input: OfflineLessonInput, breakWeeks: Set<number>): number {
  const weeks = boundedWeeks(input.weeks);
  const frequency = Math.max(1, Math.min(20, Number(input.lessonsPerWeek) || 5));
  const interrupted = [...breakWeeks].filter(week => week >= 1 && week <= weeks).length;
  return Math.max(1, (weeks - interrupted) * frequency);
}

function lessonSchedule(input: OfflineLessonInput): Array<{ number: number; week: number; period: number }> {
  const weeks = boundedWeeks(input.weeks);
  const frequency = Math.max(1, Math.min(20, Number(input.lessonsPerWeek) || 5));
  const breaks = parseBreakWeeks(input.additionalInstructions);
  const result: Array<{ number: number; week: number; period: number }> = [];
  let number = 0;
  for (let week = 1; week <= weeks; week += 1) {
    if (breaks.has(week)) continue;
    for (let period = 1; period <= frequency; period += 1) result.push({ number: ++number, week, period });
  }
  return result;
}

function subjectStrategy(subject: string, topic: string): { activity: string; evidence: string; resource: string } {
  const s = subject.toLowerCase();
  if (/math/.test(s)) return {
    activity: `Use a worked example on ${topic}, then give pairs graduated problems and ask learners to explain the operation or strategy before solving independently.`,
    evidence: "correct method, accurate working, explanation of a choice and a checked answer",
    resource: "number line, counters or locally available objects, board and exercise books",
  };
  if (/science|biology|chemistry|physics/.test(s)) return {
    activity: `Present a local phenomenon related to ${topic}; learners observe, predict, investigate safely in groups, record evidence and justify a conclusion.`,
    evidence: "accurate observation, labelled record, safe procedure and evidence-based conclusion",
    resource: "safe local materials, chart or specimen, learner book and observation record",
  };
  if (/english|language|kiswahili/.test(s)) return {
    activity: `Model the language feature in a meaningful text about ${topic}; learners identify examples, rehearse orally, produce their own response and give peer feedback.`,
    evidence: "accurate vocabulary or structure, clear communication and a purposeful written or oral product",
    resource: "short approved text, word cards, board and learner exercise books",
  };
  if (/social|history|geography|religious|business|agriculture/.test(s)) return {
    activity: `Use a familiar community situation to introduce ${topic}; learners interpret a source, discuss in groups, apply the idea to a case and present a reasoned response.`,
    evidence: "relevant facts, interpretation of evidence, respectful discussion and justified application",
    resource: "local map, picture, object or source, chart and learner book",
  };
  return {
    activity: `Connect ${topic} to learners' experience, model the key process, then let groups practise and apply it to a new school, home or community situation.`,
    evidence: "accurate vocabulary, observable performance, explanation of reasoning and completed application task",
    resource: "board, approved learner materials, visual prompt and locally available teaching aid",
  };
}

function planMinutes(duration: number): string[][] {
  const weights = [0.12, 0.23, 0.3, 0.23, 0.12];
  const names = ["Engage", "Explain", "Practise", "Apply", "Reflect"];
  const minutes = weights.map(weight => Math.max(1, Math.floor(duration * weight)));
  let remainder = duration - minutes.reduce((sum, value) => sum + value, 0);
  for (let i = 0; remainder > 0; i = (i + 1) % minutes.length, remainder -= 1) minutes[i] += 1;
  while (minutes.reduce((sum, value) => sum + value, 0) > duration) {
    const index = minutes.findIndex(value => value > 1);
    if (index < 0) break;
    minutes[index] -= 1;
  }
  return names.map((name, index) => [String(minutes[index]), name]);
}

function measurableOutcomes(topic: string, lesson: number): string[] {
  return [
    `identify and correctly use the key idea or vocabulary in ${topic}`,
    `demonstrate the skill or process for ${topic} in a guided task`,
    `apply ${topic} to a new example and explain the evidence or reasoning`,
  ].map(item => `By the end of lesson ${lesson}, learners should be able to ${item}.`);
}

/**
 * Lesson Plans and Lesson Notes are produced by the dedicated BRITECH
 * Lesson Engine (shared/lessonEngine.ts) — its own CBE-structured
 * generator, shared with the server fallback so both paths agree.
 */
export function generateOfflineLessonResource(input: OfflineLessonInput): string {
  return generateLessonDocument(input);
}

/**
 * Free local engines for every document type other than Schemes of Work and Annual Teaching Plans.
 * Each branch produces an editable, useful document without an API key or external AI provider.
 */
export function generateOfflineDocumentResource(input: OfflineLessonInput): string {
  if (/lesson plans|lesson notes/i.test(input.docType)) return generateOfflineLessonResource(input);
  // CATs, KNEC-format exams, marking schemes and past-paper-style
  // practice have their own deterministic assessment engine.
  if (isAssessmentDocumentType(input.docType)) return generateAssessmentDocument(input);
  const topics = findTopics(input.additionalInstructions, input.subject);
  const weeks = boundedWeeks(input.weeks);
  const focus = topicLabel(topics);
  const header = documentHeader(input, topics, `BRITECH Free ${input.docType} Engine`);
  const weekRows = Array.from({ length: weeks }, (_, index) => {
    const week = index + 1;
    const topic = topics[Math.min(topics.length - 1, Math.floor(index * topics.length / weeks))];
    return [String(week), topic, "Planned classroom evidence", "Learner work, observation or product", "Record coverage and next action"];
  });
  const taskRows = Array.from({ length: 6 }, (_, index) => [String(index + 1), `${titleCase(topics[index % topics.length])} — task ${index + 1}`, "Knowledge, skill or application", "Short response, practical product or explanation", "Review and give feedback"]);
  const normalized = input.docType.toLowerCase();
  if (/records of work|annual teaching plans|termly teaching reports|departmental work plans/.test(normalized)) {
    return header + `\n## Planning purpose\nUse this editable term record to track coverage of **${focus}**, learner evidence, gaps and the next action.\n\n## Coverage record\n${table(["Week", "Strand / sub-strand", "Planned coverage", "Evidence collected", "Remarks / next action"], weekRows)}\n\n## Term review\n- Coverage completed: ____________________\n- Learning outcomes requiring reteaching: ____________________\n- Resources or support required: ____________________\n- Teacher / department action for the next period: ____________________\n`;
  }
  if (/assessment rubrics/.test(normalized)) {
    const rows = ["Knowledge and understanding", "Application of skills", "Reasoning and problem solving", "Communication and collaboration", "Creativity, values and responsibility"].map((criterion, index) => [criterion, `${4 - Math.min(index, 2)} — Accurate, independent and well explained`, "Mostly accurate with minor support", "Partial understanding; needs guidance", "Limited evidence; requires targeted support"]);
    return header + `\n## Assessment rubric\nUse the criteria below with the selected task or project on **${focus}**. Add learner-specific evidence in the feedback column after scoring.\n\n${table(["Criterion", "Level 4 — Exceeds", "Level 3 — Meets", "Level 2 — Developing", "Level 1 — Beginning"], rows)}\n\n## Feedback record\n${table(["Learner", "Strength shown", "Criterion to improve", "Next learning action"], Array.from({ length: 6 }, () => ["", "", "", ""]))}\n`;
  }
  if (/cats|exams|question banks/.test(normalized)) {
    return header + `\n## Assessment paper\n**Time allowed:** __________  **Total marks:** __________  **Instructions:** Answer all compulsory questions and show working where appropriate.\n\n${table(["No.", "Question / prompt", "Skill assessed", "Marks", "Teacher key / notes"], taskRows.map(row => [row[0], row[1], row[2], "____", ""] ))}\n\n## Balance and moderation check\n- Knowledge and understanding: ____ marks\n- Application and problem solving: ____ marks\n- Practical / performance evidence: ____ marks\n- Reviewed by: ____________________  Date: ____________________\n`;
  }
  if (/marking schemes/.test(normalized)) {
    return header + `\n## Marking guide\nUse this answer and scoring guide with the related assessment on **${focus}**. Accept equivalent correct responses where the learning outcome allows them.\n\n${table(["No.", "Expected answer / evidence", "Award marks for", "Max marks", "Common error / feedback"], taskRows.map(row => [row[0], `A correct response demonstrates ${row[2].toLowerCase()}.`, "Accuracy, method and justification", "____", ""]))}\n\n## General marking notes\nRecord accepted alternatives, apply the same standard consistently and note items requiring moderation before returning work.\n`;
  }
  if (/assessment tools|cbe assessment records/.test(normalized)) {
    return header + `\n## Competency evidence tool\nCapture observable evidence for **${focus}** during classwork, practical activity, discussion or a project.\n\n${table(["Learner", "Task / context", "Evidence observed", "Competency or value", "Level / judgement", "Next action"], Array.from({ length: 8 }, () => ["", focus, "", "Communication / collaboration / critical thinking", "", ""]))}\n\n## Teacher checklist\n- Evidence is dated and linked to the selected learning outcome.\n- The judgement is based on observed work rather than unsupported assumptions.\n- Learners receive a clear next step for improvement.\n`;
  }
  if (/progress reports|intervention reports|individual support plans|remedial teaching plans/.test(normalized)) {
    return header + `\n## Learner support and progress plan\n**Learner name:** ____________________  **Date:** __________  **Review date:** __________\n\n| Area | Current evidence / need | Target outcome | Strategy and resource | Evidence of progress |\n|---|---|---|---|---|\n| ${focus} | ____________________ | Learner will ____________________ | Guided practice, concrete examples and accessible materials | ____________________ |\n| Communication / participation | ____________________ | Learner will ____________________ | Pair support, vocabulary prompts and structured response time | ____________________ |\n| Independent application | ____________________ | Learner will ____________________ | Modelled example followed by gradual release | ____________________ |\n\n## Review notes\n- Strengths observed: ____________________\n- Barrier or misconception: ____________________\n- Adjustment for the next session: ____________________\n- Teacher / parent / learner follow-up: ____________________\n`;
  }
  if (/practical activity guides|project-based learning guides|enrichment activities/.test(normalized)) {
    return header + `\n## Activity brief\n**Driving question:** How can learners apply **${focus}** to a familiar school, home or community context?\n\n## Preparation and safety\n- Materials: ${input.additionalInstructions.match(/Selected learning resources:\s*([^.]*)/i)?.[1] || "locally available materials, charts, learner books and exercise books"}\n- Safety / inclusion check: ____________________\n- Group roles: facilitator, recorder, materials manager, reporter\n\n## Activity sequence\n${table(["Stage", "Teacher facilitation", "Learner action", "Evidence / assessment"], [["Launch", "Present the question and success criteria", "Ask questions and predict", "Prior-knowledge responses"], ["Explore", "Provide materials and prompts", "Investigate, design or practise", "Observation and learner record"], ["Create / apply", "Coach without taking over", "Produce, demonstrate or solve", "Product or performance"], ["Share", "Guide explanation and peer feedback", "Present reasoning and respond", "Communication and collaboration"], ["Reflect", "Review outcomes and next steps", "Identify what changed and why", "Exit reflection"]])}\n`;
  }
  if (/timetables/.test(normalized)) {
    return header + `\n## Weekly teaching timetable\n${table(["Day", "Period 1", "Period 2", "Period 3", "Period 4", "Period 5"], [["Monday", "", "", "", "", ""], ["Tuesday", "", "", "", "", ""], ["Wednesday", "", "", "", "", ""], ["Thursday", "", "", "", "", ""], ["Friday", "", "", "", "", ""]])}\n\n## Timetabling checks\n- Lessons per week for ${input.subject}: ${input.lessonsPerWeek || "____"}\n- Rooms / apparatus required: ____________________\n- Teacher load and double lessons checked: ____________________\n- Breaks, assemblies and school events included: ____________________\n`;
  }
  if (/homework|revision/.test(normalized)) {
    return header + `\n## Home practice and revision plan\n${table(["Week", "Focus", "Practice task", "Support / resource", "Evidence to bring"], weekRows.map(row => [row[0], row[1], `Complete a short practice task on ${row[1]}. Explain one answer.`, "Learner book, exercise book and family-safe example", "Completed work or oral explanation"]))}\n\n## Learner guidance\nWork independently where possible, ask for help when a step is unclear and bring questions to the next lesson. Provide a school-based alternative when home resources are limited.\n`;
  }
  if (/resource lists/.test(normalized)) {
    return header + `\n## Teaching resource preparation list\n${table(["Resource", "Purpose in the lesson", "Quantity / source", "Ready?", "Accessible alternative"], [["Approved learner book / curriculum design", `Reference for ${focus}`, "", "", "Teacher-prepared summary"], ["Charts / diagrams", "Make the concept visible", "", "", "Board sketch or printed picture"], ["Practical or local materials", "Support observation and application", "", "", "Safe everyday objects"], ["Worksheets / exercise books", "Capture learner evidence", "", "", "Oral response and board work"]])}\n\n## Preparation check\nConfirm that materials are safe, inclusive, available in sufficient quantity and linked to the intended learning outcome.\n`;
  }
  if (/attendance registers/.test(normalized)) {
    return header + `\n## Class attendance register\n${table(["No.", "Learner name", "Mon", "Tue", "Wed", "Thu", "Fri", "Remarks"], Array.from({ length: 15 }, (_, index) => [String(index + 1), "", "", "", "", "", "", ""]))}\n\n**Week:** ______  **Class teacher signature:** ____________________\n`;
  }
  if (/reflection journals/.test(normalized)) {
    return header + `\n## Weekly teacher reflection\n${table(["Week", "Learning focus", "What worked?", "Evidence of learning", "What needs changing?", "Next action"], weekRows.map(row => [row[0], row[1], "", "", "", ""]))}\n\n## Term reflection\nThe strongest evidence of learner progress was: ____________________\nThe most important adjustment for the next term is: ____________________\n`;
  }
  if (/observation forms|classroom observation reports/.test(normalized)) {
    return header + `\n## Classroom observation record\n**Observer:** ____________________  **Date:** __________  **Lesson:** ${focus}\n\n${table(["Observation area", "Evidence observed", "Strength", "Suggested next step"], [["Learning intention and success criteria", "", "", ""], ["Learner participation and inclusion", "", "", ""], ["Questioning and feedback", "", "", ""], ["Use of learning resources", "", "", ""], ["Assessment evidence and closure", "", "", ""]])}\n\n## Follow-up conversation\nAgreed action: ____________________  Review date: __________  Observer signature: ____________________\n`;
  }
  if (/professional portfolio|teacher pd plans|co-curricular plans/.test(normalized)) {
    return header + `\n## Professional and activity action plan\n${table(["Priority / activity", "Objective", "Action / evidence", "Date / responsibility", "Review note"], [[`Improve practice in ${focus}`, "Strengthen learner outcomes", "Lesson evidence, peer observation or resource developed", "", ""], ["Inclusive participation", "Remove barriers to learning", "Adapted materials and learner feedback", "", ""], ["Professional reflection", "Use evidence to plan next steps", "Reflection entry and improvement target", "", ""]])}\n\n## Evidence checklist\n- Planning or teaching artefact attached: __________\n- Learner or colleague feedback recorded: __________\n- Reflection and next action completed: __________\n`;
  }
  return header + `\n## ${input.docType} working document\nThis free BRITECH engine has prepared an editable structure for **${focus}**. Complete each section with evidence from your class and adapt it to your school context.\n\n${table(["Section", "Purpose", "Working notes / evidence"], [["Curriculum focus", "Link the document to the selected strand and sub-strand", focus], ["Planned action", "State what the teacher and learners will do", ""], ["Evidence", "Record learner work, observation or product", ""], ["Review", "Identify progress, gap and next step", ""]])}\n\n## Implementation notes\n- Use the current approved curriculum design and learner materials.\n- Include accessible alternatives where a resource is unavailable.\n- Record evidence rather than unsupported judgements.\n`;
}
