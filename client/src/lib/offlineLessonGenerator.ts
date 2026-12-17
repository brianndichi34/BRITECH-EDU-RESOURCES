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

export function generateOfflineLessonResource(input: OfflineLessonInput): string {
  const topics = findTopics(input.additionalInstructions, input.subject);
  const topic = topics.join(", ");
  const duration = Math.max(10, Math.min(240, Number(input.lessonDuration) || 40));
  const frequency = Math.max(1, Math.min(20, Number(input.lessonsPerWeek) || 5));
  const isNotes = /lesson notes/i.test(input.docType);
  const diagram = diagramFor(input.subject, topics);
  const competencies = input.additionalInstructions.match(/Core competencies:\s*([^.]*)/i)?.[1] || "Communication, collaboration, critical thinking and problem solving";
  const values = input.additionalInstructions.match(/PCIs and values:\s*([^.]*)/i)?.[1] || "Respect, responsibility, integrity and care for the environment";
  const methods = input.additionalInstructions.match(/Preferred methodologies:\s*([^.]*)/i)?.[1] || "Inquiry, demonstration, discussion, guided practice and collaborative learning";
  const resources = input.additionalInstructions.match(/Selected learning resources:\s*([^.]*)/i)?.[1] || "Board, learner materials and locally available teaching aids";
  const header = documentHeader(input, topics, "BRITECH Free Lesson Engine");
  const shared = `\n## Connect to prior knowledge\nBegin with a short question, example or demonstration that links **${topic}** to what learners already know. Invite learners to share prior experiences, identify familiar vocabulary and raise questions before introducing new ideas.\n\n## Learning intention\nLearners will develop understanding of **${topic}** and use the knowledge or skill in a familiar classroom, home or community situation.\n\n## Suggested specific learning outcomes\nBy the end of the learning experience, learners should be able to:\n1. **Identify and describe** the main ideas and essential vocabulary related to ${topics[0]}.\n2. **Explain or demonstrate** the process, rule or relationship using an example.\n3. **Apply** the learning to a new task and give a reason for their response.\n\n## Key vocabulary\n${topics.slice(0, 5).map(item => `- **${titleCase(item)}** — explain the term in the context of the lesson.`).join("\n")}\n\n## Core competencies and values\n- **Competencies:** ${clean(competencies)}.\n- **Values / pertinent issues:** ${clean(values)}.\n- **Teaching approaches:** ${clean(methods)}.\n\n## Concept diagram\n${diagram}\n\n## Worked / contextual example\nUse a familiar Kenyan context (school, home, farm, market or local environment) to demonstrate **${topics[0]}**. Model the steps aloud, invite learners to predict the next step, then compare the result with the evidence or accepted rule.\n\n## Assessment for learning\n1. Ask a recall question to check prerequisite knowledge.\n2. Observe learners completing a short individual or group task.\n3. Ask learners to explain one decision or step.\n4. Use an exit ticket: *What did I learn? What evidence shows I can do it? What do I still need to practise?*\n`;
  if (isNotes) {
    return header + shared + `\n## Teacher explanation and learner notes\n### 1. Build the idea\nBegin with what learners already know. Introduce **${topics[0]}** using a simple example, picture, object or short demonstration. Explain each new word before using it in a longer explanation.\n\n### 2. Explain the process or principle\nBreak the concept into small, logically ordered steps. Model one example, pause to ask learners what they notice, and explain why each step matters. Link the explanation to the concept diagram above.\n\n### 3. Guided example\nWork through one example with the class. Invite learners to predict, explain, draw or demonstrate the next step.\n\n### 4. Independent practice\nLearners complete a short task individually. Ask them to show their thinking, label a diagram or give evidence for their answer.\n\n## Learner practice\n1. State the meaning of **${topics[0]}** in your own words.\n2. Give one correct example and explain why it fits.\n3. Draw, label or describe the sequence shown in the concept diagram.\n4. Apply the idea to a different everyday situation.\n\n## Quick answer guide for the teacher\nLook for accurate use of vocabulary, a logically ordered explanation, a relevant example and a reason supported by evidence. Accept alternative correct methods where the learning outcome allows them.\n\n## Teacher preparation checklist\n- Check the current curriculum design and approved learner's book.\n- Prepare the listed visual / practical resources and accessible alternatives.\n- Anticipate vocabulary barriers and common misconceptions.\n- Plan how learners will demonstrate the outcome.\n`;
  }
  const engage = Math.max(1, Math.floor(duration * 0.12));
  const model = Math.max(1, Math.floor(duration * 0.23));
  const guided = Math.max(1, Math.floor(duration * 0.3));
  const independent = Math.max(1, Math.floor(duration * 0.23));
  const closure = duration - engage - model - guided - independent;
  return header + shared + `\n## Lesson preparation\n**Duration:** ${duration} minutes · **Lessons per week:** ${frequency}  \n**Resources:** ${clean(resources)}  \n**Prior knowledge:** learners should recall a related idea or skill. Use a short diagnostic question to identify gaps.\n\n## Teaching and learning sequence\n| Time | Teacher activities | Learner activities | Assessment evidence |\n|---|---|---|---|\n| ${engage} min · Engage | Present a local example, question, object or short challenge linked to ${topics[0]}. Share the learning intention. | Observe, predict, discuss prior knowledge and share ideas. | Oral responses reveal prior knowledge and misconceptions. |\n| ${model} min · Explain | Explain key vocabulary and model the concept step by step. Use the concept diagram and a worked example. | Listen actively, ask questions, annotate or reproduce the model. | Targeted questions and observation of explanations. |\n| ${guided} min · Practise | Facilitate paired or group activity; give prompts and feedback. | Complete a guided task, compare approaches and explain decisions. | Checklist: participation, accuracy, reasoning and collaboration. |\n| ${independent} min · Apply | Set an individual task that transfers learning to a new example. | Work independently and show working, labels or evidence. | Review learner work against the success criteria. |\n| ${closure} min · Reflect | Revisit the learning intention and give an exit ticket. | Summarise one key idea and identify one next step. | Exit ticket informs reteaching or progression. |\n\n## Success criteria\nLearners can explain the key idea using appropriate vocabulary, complete the task with increasing independence and support an answer with a relevant example or reason.\n\n## Differentiation\n- **Support:** provide a partially completed model, word bank, visual prompt, concrete materials and teacher/peer scaffolding.\n- **Core:** complete the expected task and explain the method.\n- **Extension:** transfer learning to a novel context or compare alternative solutions.\n\n## Reflection after the lesson\nWhat did learners demonstrate? Which part caused difficulty? Which teaching approach was effective? What will be retaught, extended or changed in the next lesson?\n`;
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
