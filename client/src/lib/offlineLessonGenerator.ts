export type OfflineLessonInput = {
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
  ...rows.map(row => `| ${headers.map((_, index) => row[index] ?? "").join(" | ")} |`),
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
  return `# ${input.docType}: ${titleCase(topics[0] || input.subject)}\n\n**School:** ${input.school || "________________"}  \n**Teacher:** ${input.teacher || "________________"}  \n**Level / Grade:** ${input.level} · ${input.grade}  \n**Learning area:** ${input.subject}  \n**Term:** ${input.term}  \n**Academic year:** ${new Date().getFullYear()}  \n**Focus:** ${topicLabel(topics)}\n\n> ${engineName}. This editable BRITECH draft uses the selected curriculum context and should be checked against the current KICD design and school policy before use.\n${breakSection}`;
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

export function generateOfflineLessonResource(input: OfflineLessonInput): string {
  const topics = findTopics(input.additionalInstructions, input.subject);
  const duration = Math.max(10, Math.min(240, Number(input.lessonDuration) || 40));
  const frequency = Math.max(1, Math.min(20, Number(input.lessonsPerWeek) || 5));
  const isNotes = /lesson notes/i.test(input.docType);
  const breaks = parseBreakWeeks(input.additionalInstructions);
  const schedule = lessonSchedule(input);
  const total = lessonCount(input, breaks);
  const competencies = clean(input.additionalInstructions.match(/Core competencies:\s*([^.]*)/i)?.[1] || "Communication, collaboration, critical thinking and problem solving");
  const values = clean(input.additionalInstructions.match(/PCIs and values:\s*([^.]*)/i)?.[1] || "Respect, responsibility, integrity and care for the environment");
  const methods = clean(input.additionalInstructions.match(/Preferred methodologies:\s*([^.]*)/i)?.[1] || "Inquiry, demonstration, discussion, guided practice and collaborative learning");
  const selectedResources = clean(input.additionalInstructions.match(/Selected learning resources:\s*([^.]*)/i)?.[1] || "Board, learner materials and locally available teaching aids");
  const header = documentHeader(input, topics, `BRITECH Free ${isNotes ? "Lesson Notes" : "Lesson Plan"} Engine`);
  const diagram = diagramFor(input.subject, topics);
  const progression = `\n## Scheme-linked lesson coverage\nThis document contains **${total} separate ${isNotes ? "lesson notes" : "lesson plans"}**, one for each instructional lesson in the scheme: **${boundedWeeks(input.weeks)} weeks × ${frequency} lessons per week**, less the selected interruption weeks. Lesson numbers follow the scheme sequence; break weeks are not assigned normal lessons.\n\n## Concept pathway\n${diagram}\n\n${table(["Lesson", "Scheme week", "Period", "Focus", "Progression purpose"], schedule.map(item => [String(item.number), String(item.week), String(item.period), topics[(item.number - 1) % topics.length], item.number === 1 ? "Activate prior knowledge and establish the foundation" : item.number === total ? "Consolidate, assess and apply the term learning" : "Build from the preceding lesson and prepare for the next"])).replace(/\n/g, "\n")}`;
  const lessons = schedule.map(item => {
    const topic = topics[(item.number - 1) % topics.length];
    const previous = topics[(item.number - 2 + topics.length) % topics.length];
    const next = topics[item.number % topics.length];
    const strategy = subjectStrategy(input.subject, topic);
    const outcomes = measurableOutcomes(topic, item.number);
    const timeline = planMinutes(duration);
    const timelineRows = timeline.map(([minutes, phase]) => {
      const details: Record<string, [string, string]> = {
        "Engage": [`Review lesson ${Math.max(1, item.number - 1)} through a retrieval question, then connect ${topic} to a familiar Kenyan school, home or community context.`, "Oral responses, quick diagnostic task and learner questions reveal prior knowledge."],
        "Explain": [`State the learning intention and model the essential concept or process for ${topic} using ${strategy.resource}. Think aloud and address one likely misconception.`, `Targeted questions check whether learners can explain the key step in ${topic}.`],
        "Practise": [strategy.activity, `Teacher observation checklist: ${strategy.evidence}.`],
        "Apply": [`Set an individual task with one core item and one transfer item on ${topic}; confer with learners who need support.`, `Collect the task and judge it against the success criteria.`],
        "Reflect": [`Learners share a solution, practical product or explanation, then preview ${next} and state one next step.`, "Exit ticket: one idea learned, evidence of success and one question remaining."],
      };
      const [teacher, evidence] = details[phase];
      return [minutes + " min · " + phase, teacher, `Learners ${phase.toLowerCase()}; explain choices, practise the skill and use feedback.`, evidence];
    });
    const common = `\n## Lesson ${item.number} of ${total} — Week ${item.week}, Period ${item.period}\n**Strand / sub-strand focus:** ${topic}\n**Duration:** ${duration} minutes\n**Previous learning:** ${item.number === 1 ? "Prerequisite knowledge identified through the diagnostic warm-up." : `Lesson ${item.number - 1}: ${previous}`}\n**Next connection:** ${next}\n\n### Learning outcomes\n${outcomes.map(outcome => `- ${outcome}`).join("\n")}\n\n### Competencies, values and approach\n- **Core competencies:** ${competencies}\n- **Values / PCIs:** ${values}\n- **Approach:** ${methods}\n- **Resources:** ${selectedResources}; ${strategy.resource}\n\n### Success criteria\nLearners can use the key vocabulary accurately, complete the core task with the expected method or process, and explain or apply their answer using relevant evidence.\n\n### Teaching and learning sequence\n${table(["Time / phase", "Teacher activity", "Learner activity", "Assessment evidence"], timelineRows)}\n\n### Differentiation and inclusion\n- **Support:** pre-teach vocabulary, provide a worked first example, visual/physical materials, sentence starters or a partially completed response; allow additional processing time.\n- **Core:** complete the expected task independently and explain the method or evidence.\n- **Extension:** compare methods, solve a novel case or justify a conclusion using additional evidence.\n- **Participation:** use pairs and groups deliberately; provide an accessible oral, written or practical way for every learner to demonstrate the outcome.\n\n### Reflection after the lesson\n### Teacher reflection and next action\n- Learners who met the outcomes: ____________________\n- Misconception or barrier observed: ____________________\n- Learners requiring reteaching / enrichment: ____________________\n- Adjustment before lesson ${item.number + 1}: ____________________\n`;
    if (!isNotes) return common;
    return common + `\n### Teacher explanation and learner notes\n### Lesson notes for teaching and learner reference\n**Key idea:** ${topic} is learned through a clear example, guided practice and application; learners should be able to explain not only the answer but also the reason or evidence behind it.\n\n**Teacher explanation:** Introduce the vocabulary in context, demonstrate the process in small steps, pause after each step for a checking question, and connect the example to learners' experience. Do not move to independent work until learners can explain the model or demonstrate the prerequisite skill.\n\n**Guided example:** Work through one carefully chosen example on ${topic}. Ask: *What do we notice? What is the first step? Why is that step appropriate? How can we check the result?*\n\n**Learner practice:** 1. State the key idea in your own words. 2. Complete one familiar example. 3. Apply it to a new situation. 4. Explain the evidence, method or reasoning.\n\n**Quick answer guide for the teacher:** Accept an alternative correct method where it meets the outcome. Look for accurate vocabulary, a logical sequence, observable evidence and increasing independence. Record the exact error or misconception rather than only a score.\n`;
  }).join("\n---\n");
  return header + progression + "\n" + lessons;
}

/**
 * Free local engines for every document type other than Schemes of Work and Annual Teaching Plans.
 * Each branch produces an editable, useful document without an API key or external AI provider.
 */
export function generateOfflineDocumentResource(input: OfflineLessonInput): string {
  if (/lesson plans|lesson notes/i.test(input.docType)) return generateOfflineLessonResource(input);
  const topics = findTopics(input.additionalInstructions, input.subject);
  const weeks = boundedWeeks(input.weeks);
  const focus = topicLabel(topics);
  const header = documentHeader(input, topics, `BRITECH Free ${input.docType} Engine`);
  const weekRows = Array.from({ length: Math.min(weeks, 16) }, (_, index) => {
    const week = index + 1;
    const topic = topics[index % topics.length];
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
