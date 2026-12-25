/**
 * BRITECH Lesson Engine — the dedicated, deterministic generator for
 * Lesson Plans and Lesson Notes.
 *
 * It is deliberately separate from the scheme-of-work engine: schemes
 * distribute coverage across a term, while this engine builds teachable
 * single lessons structured around
 * Kenya's Competency-Based Education (CBE) lesson format:
 *
 *   Pre-Primary (PP1–PP2) · Primary (Grades 1–6) ·
 *   Junior School (Grades 7–9) · Senior School (Grades 10–12,
 *   STEM / Social Sciences / Arts & Sports Science pathways)
 *
 * The engine needs no external AI key. When AI providers are configured
 * they may still be used for schemes; lesson plans/notes generated here
 * always work offline and include the teacher's selected textbook and
 * its required page reference verbatim — page numbers are never invented
 * and teacher-developed outcomes are never presented as official KICD
 * quotations.
 */

import { diagramFigure, photoFigure, photoFigures, preferredDiagramKey, preferredPhotoKey } from "./visualLearning";
import { detailedExpansion } from "./notesExpansion";
import { notesPackFor, type NotesPack } from "./notesDetail";

export type LessonEngineInput = {
  level: string;
  grade: string;
  pathway?: string;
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

export const CBE_CORE_COMPETENCIES = [
  "Communication and collaboration",
  "Critical thinking and problem solving",
  "Creativity and imagination",
  "Citizenship",
  "Digital literacy",
  "Learning to learn",
  "Self-efficacy",
] as const;

export const CBE_VALUES = [
  "Love",
  "Responsibility",
  "Respect",
  "Unity",
  "Peace",
  "Patriotism",
  "Social justice",
  "Integrity",
] as const;

const clean = (value: string) => value.replace(/\s+/g, " ").trim();
const titleCase = (value: string) =>
  value.replace(/\b\w+/g, (word, offset) =>
    offset > 0 && /^(and|or|of|the|in|on|to|a|an)$/i.test(word)
      ? word.toLowerCase()
      : word.charAt(0).toUpperCase() + word.slice(1));
const escapeCell = (value: string) => value.replace(/\|/g, "/").replace(/\n/g, " ");

const table = (headers: string[], rows: string[][]) =>
  [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map(row => `| ${headers.map((_, index) => escapeCell(row[index] ?? "")).join(" | ")} |`),
  ].join("\n");

/** Read a "Label: value." field out of the planning-details string. */
function field(details: string, label: string): string {
  const match = details.match(new RegExp(`${label}:\\s*([\\s\\S]*?)(?=\\. [A-Z][A-Za-z /()'-]{2,60}:|$)`, "i"));
  return clean(match?.[1] ?? "");
}

export type LessonContext = {
  strands: string[];
  topics: string[];
  competencies: string;
  values: string;
  methods: string;
  assessment: string;
  resources: string;
  textbooks: string[];
  textbookPages: string;
  additionalTextbooks: string[];
  breaks: string[];
  strandTopics: Array<{ strand: string; topics: string[] }>;
  startWeek: number;
  academicYear: string;
};

export function parseLessonContext(details: string, subject: string): LessonContext {
  const splitList = (value: string) =>
    [...new Set(value.split(/[;]+/).map(clean).filter(item => item && !/not specified|not supplied|none specified/i.test(item)))];
  const strands = splitList(field(details, "Selected strands"));
  let topics = splitList(field(details, "Selected topics/sub-strands"));
  if (!topics.length) {
    const focus = details.match(/Sub-strand\s+([^.;]*)/i);
    topics = splitList(focus?.[1] ?? "");
  }
  topics = topics.filter(topic => !/cover the suitable/i.test(topic));
  topics = topics.filter((topic, i) => topics.findIndex(t => t.toLowerCase() === topic.toLowerCase()) === i).slice(0, 40);
  if (!topics.length) topics = [`${subject} concepts and applications`];
  const strandTopics: Array<{ strand: string; topics: string[] }> = [];
  for (const pair of field(details, "Strand topic map").split(";;")) {
    const eq = pair.indexOf("=");
    if (eq < 0) continue;
    const strand = clean(pair.slice(0, eq));
    const mapped = splitList(pair.slice(eq + 1)).filter(topic =>
      !topics.length || topics.some(t => t.toLowerCase() === topic.toLowerCase()));
    if (strand && mapped.length && !strandTopics.some(g => g.strand.toLowerCase() === strand.toLowerCase()))
      strandTopics.push({ strand, topics: mapped });
  }
  const textbooks = splitList(field(details, "Selected textbook\\(s\\)"));
  const additionalTextbooks = splitList(field(details, "Additional textbooks"));
  return {
    strands,
    topics,
    competencies: field(details, "Core competencies") || CBE_CORE_COMPETENCIES.slice(0, 3).join("; "),
    values: field(details, "PCIs and values") || "Respect; responsibility; integrity",
    methods:
      field(details, "Preferred methodologies") ||
      "Inquiry, demonstration, discussion, guided practice and collaborative learning",
    assessment: field(details, "Assessment approaches") || "Formative assessment; observation; oral questioning; exit ticket",
    resources:
      field(details, "Selected learning resources") || "Board, learner materials and locally available teaching aids",
    textbooks,
    textbookPages: field(details, "Textbook page\\(s\\)/reference range"),
    additionalTextbooks,
    breaks: splitList(field(details, "Non-teaching weeks / breaks")),
    strandTopics,
    startWeek: Math.max(1, Math.min(52, Number(details.match(/Schedule begins at week\s*(\d+)/i)?.[1] || field(details, "Starting week") || 1))),
    academicYear: details.match(/Academic year:\s*(\d{4})/i)?.[1] || String(new Date().getFullYear()),
  };
}

/** The exact textbook reference line used in plans and notes. */
export function textbookReference(context: LessonContext): string {
  const books = [...context.textbooks, ...context.additionalTextbooks];
  if (!books.length) return "Learner's book / curriculum design for the grade (teacher to confirm the exact edition and approval)";
  const pages = context.textbookPages ? `, required page(s): ${context.textbookPages}` : "";
  return `${books.join("; ")}${pages}`;
}

export type LevelProfile = {
  band: "Early Years" | "Pre-Primary" | "Lower Primary" | "Upper Primary" | "Junior School" | "Senior School";
  organisation: string;
  languageNote: string;
};

export function levelProfile(level: string, grade: string, pathway?: string): LevelProfile {
  const g = grade.trim().toUpperCase();
  if (g === "PLAYGROUP")
    return {
      band: "Early Years",
      organisation: "Play-based, teacher-guided activity areas with very short activity bursts, songs, movement, routines and concrete materials. Keep instructions to one step at a time and follow the centre's own programme.",
      languageNote: "Use the language of the catchment area / familiar language alongside simple English and Kiswahili vocabulary.",
    };
  if (g === "PP1" || g === "PP2" || /pre-primary/i.test(level))
    return {
      band: "Pre-Primary",
      organisation: "Play-based, activity-area organisation with short, varied activity bursts, songs, movement and concrete materials. Keep instructions to one step at a time.",
      languageNote: "Use the language of the catchment area / familiar language alongside English and Kiswahili vocabulary, as provided for in the pre-primary curriculum.",
    };
  const number = Number(g.match(/(\d{1,2})/)?.[1] ?? NaN);
  if (number >= 1 && number <= 3)
    return {
      band: "Lower Primary",
      organisation: "Activity-based learning with concrete materials, talk partners and frequent movement breaks. Model every task before independent work.",
      languageNote: "Build early literacy and numeracy language explicitly; pre-teach new vocabulary with pictures, actions and examples.",
    };
  if (number >= 4 && number <= 6)
    return {
      band: "Upper Primary",
      organisation: "Guided inquiry and group tasks that move learners from concrete examples to written recording and explanation.",
      languageNote: "Introduce subject vocabulary in context and require learners to use it in full sentences, orally then in writing.",
    };
  if (number >= 7 && number <= 9)
    return {
      band: "Junior School",
      organisation: "Inquiry, practical investigation and project-linked tasks across the common learning areas, with explicit success criteria and portfolio evidence.",
      languageNote: "Use precise learning-area terminology and require evidence-based explanations.",
    };
  return {
    band: "Senior School",
    organisation: `Pathway-focused study${pathway ? ` (${pathway})` : ""} with deeper subject specialisation, practical/laboratory or studio work where the subject requires it, and preparation for pathway assessment.`,
    languageNote: "Use examination-appropriate subject terminology and require learners to justify, evaluate and apply — not only recall.",
  };
}

type SubjectProfile = {
  key: string;
  activity: (topic: string) => string;
  evidence: string;
  resource: string;
  vocabulary: string[];
  misconceptions: (topic: string) => string[];
  workedExample: (topic: string) => string[];
  diagram: (topic: string) => string;
};

const genericDiagram = () =>
  ["CONNECT TO PRIOR KNOWLEDGE → EXPLORE THE IDEA", "                         ↓", "PRACTISE TOGETHER → APPLY IN A NEW CONTEXT → REFLECT"].join("\n");

export function subjectProfile(subject: string): SubjectProfile {
  const s = subject.toLowerCase();
  if (/mathematical activities|mathematics|maths/.test(s))
    return {
      key: "mathematics",
      activity: topic => `Use a worked example on ${topic}, then give pairs graduated problems; learners explain the operation or strategy before solving independently and checking with estimation or the inverse operation.`,
      evidence: "correct method, accurate working, explanation of a choice and a checked answer",
      resource: "number line, counters or locally available objects, board and exercise books",
      vocabulary: ["estimate", "strategy", "working", "check", "explain your method"],
      misconceptions: topic => [
        `Applying a memorised procedure for ${topic} without checking whether it fits the question.`,
        "Confusing the sign/operation, place value or unit, then not noticing an unreasonable answer.",
      ],
      workedExample: topic => [
        `Write the problem on ${topic} and underline what is given and what is to be found.`,
        "Choose the strategy and say why it fits; show every step, not only the answer.",
        "Check the result by estimation or the inverse operation and state the answer with its unit where relevant.",
      ],
      diagram: () => ["UNDERSTAND THE PROBLEM → IDENTIFY THE GIVEN INFORMATION", "                              ↓", "CHOOSE A STRATEGY → WORK STEP BY STEP → CHECK THE ANSWER"].join("\n"),
    };
  if (/biology|chemistry|physics|integrated science|general science|science & technology|science and technology/.test(s))
    return {
      key: "science",
      activity: topic => `Present a local phenomenon related to ${topic}; learners observe, predict, investigate safely in groups, record evidence in a table or labelled drawing and justify a conclusion.`,
      evidence: "accurate observation, labelled record, safe procedure and evidence-based conclusion",
      resource: "safe local materials or laboratory apparatus as appropriate, chart or specimen, learner book and observation record",
      vocabulary: ["observe", "predict", "variable", "evidence", "conclusion"],
      misconceptions: topic => [
        `Describing ${topic} from memory instead of from what was actually observed or measured.`,
        "Treating a single observation as proof, or mixing up cause and effect.",
      ],
      workedExample: topic => [
        `State the question about ${topic} and the prediction, with a reason.`,
        "Carry out the fair, safe test or structured observation and record results accurately.",
        "Compare the evidence with the prediction and write a conclusion that the evidence actually supports.",
      ],
      diagram: topic =>
        /concepts and applications$/i.test(topic)
          ? genericDiagram()
          : /food|ecolog|environment|living|organism|nutrition/i.test(topic)
          ? ["SUNLIGHT → PRODUCERS → PRIMARY CONSUMERS → SECONDARY CONSUMERS", "                              ↘ DECOMPOSERS ↗", "Energy enters through producers; decomposers recycle nutrients into the environment."].join("\n")
          : ["🟦 OBSERVE → 🟨 ASK A QUESTION → 🟪 FORM A HYPOTHESIS", "                              ↓", "🟩 PLAN A FAIR TEST → 🟧 COLLECT EVIDENCE → 🟦 DRAW A CONCLUSION"].join("\n"),
    };
  if (/english|kiswahili|lugha|fasihi|literature|language activities|indigenous|arabic|french|german|mandarin/.test(s))
    return {
      key: "language",
      activity: topic => `Model the language feature in a meaningful text about ${topic}; learners identify examples, rehearse orally in pairs, produce their own response and give peer feedback against the success criteria.`,
      evidence: "accurate vocabulary or structure, clear communication and a purposeful written or oral product",
      resource: "short approved text, word cards, board and learner exercise books",
      vocabulary: ["audience", "purpose", "vocabulary", "structure", "draft and edit"],
      misconceptions: topic => [
        `Copying sentences about ${topic} without understanding or adapting them.`,
        "Confusing a grammar rule with its use in a real sentence, or translating word-for-word.",
      ],
      workedExample: topic => [
        `Read or listen to the model text on ${topic} and identify the target feature together.`,
        "Build a new example as a class, thinking aloud about word choice and structure.",
        "Learners produce their own version, then edit it against the success criteria before sharing.",
      ],
      diagram: genericDiagram,
    };
  if (/agriculture|home science/.test(s))
    return {
      key: "agriculture",
      activity: topic => `Use the school garden, home or community example to introduce ${topic}; learners identify the need, select materials, carry out the practical step safely, monitor results and record what changed.`,
      evidence: "safe practical procedure, accurate record of observations and a reasoned improvement",
      resource: "school garden or locally available materials, tools used safely, chart and learner book",
      vocabulary: ["prepare", "establish", "manage", "monitor", "record"],
      misconceptions: topic => [
        `Treating ${topic} as theory only, without observing the real plant, animal, food or material.`,
        "Skipping safety, hygiene or correct tool use during the practical step.",
      ],
      workedExample: topic => [
        `Identify the need and the materials required for ${topic}.`,
        "Demonstrate the practical step, naming each safety and quality check.",
        "Learners repeat the step in groups and record observations for follow-up.",
      ],
      diagram: () => ["IDENTIFY THE NEED → SELECT MATERIALS → PREPARE / PLANT", "                              ↓", "CARE AND MONITOR → OBSERVE RESULTS → REFLECT AND IMPROVE"].join("\n"),
    };
  if (/creative|arts|music|dance|theatre|film|fine arts|physical education|sports|recreation/.test(s))
    return {
      key: "creative-arts-sports",
      activity: topic => `Demonstrate the skill or technique in ${topic}; learners practise in short, coached repetitions, perform or present their work, and respond to feedback using the agreed criteria.`,
      evidence: "observable technique, safe participation, creative choices explained and improvement after feedback",
      resource: "safe open space or studio materials, demonstration model, music/equipment as appropriate and observation checklist",
      vocabulary: ["technique", "rhythm / composition", "perform", "appraise", "refine"],
      misconceptions: topic => [
        `Rushing to a final performance of ${topic} without mastering the basic technique safely.`,
        "Copying a model exactly instead of making and explaining creative choices.",
      ],
      workedExample: topic => [
        `Watch or listen to a model of ${topic} and name what makes it effective.`,
        "Break the skill into parts and practise each part with coaching.",
        "Combine the parts, perform or present, then refine one element from feedback.",
      ],
      diagram: genericDiagram,
    };
  if (/computer|ict|pre-technical|building|metal|woodwork|aviation|electricity|business/.test(s))
    return {
      key: "technical",
      activity: topic => `Set a practical problem involving ${topic}; learners plan the steps, use tools or software safely, test the product or solution, and document what worked and what they changed.`,
      evidence: "working product or solution, safe tool/software use, test results and documented improvements",
      resource: "computers or workshop tools used under supervision, materials, safety gear where required and learner record book",
      vocabulary: ["design", "process", "test", "troubleshoot", "evaluate"],
      misconceptions: topic => [
        `Starting ${topic} without a plan, measurements or safety check.`,
        "Assuming the first product/solution is correct without testing it against the brief.",
      ],
      workedExample: topic => [
        `Read the brief for ${topic} and list the requirements and constraints.`,
        "Demonstrate the key process step by step, including safety checks.",
        "Test the result against the brief and record one improvement.",
      ],
      diagram: genericDiagram,
    };
  if (/religious/.test(s))
    return {
      key: "religious-education",
      activity: topic => `Read or narrate the relevant text or story for ${topic}; learners identify the teaching, discuss its meaning respectfully in groups, and relate it to a real-life value or action.`,
      evidence: "accurate recall of the teaching, respectful discussion and a justified real-life application",
      resource: "approved religious text or learner book, chart, board and exercise books",
      vocabulary: ["teaching", "value", "respect", "apply", "reflect"],
      misconceptions: topic => [
        `Retelling ${topic} without identifying the value or teaching it carries.`,
        "Treating classmates' beliefs disrespectfully during discussion.",
      ],
      workedExample: topic => [
        `Read the passage or story on ${topic} together and clarify difficult words.`,
        "Identify the main teaching and the value it promotes, with evidence from the text.",
        "Discuss one realistic way to live out that value at school, home or in the community.",
      ],
      diagram: genericDiagram,
    };
  if (/environmental activities|social studies|history|geography|citizenship|community service/.test(s))
    return {
      key: "social",
      activity: topic => `Use a familiar community situation, map, picture or source to introduce ${topic}; learners interpret the evidence, discuss in groups, apply the idea to a case and present a reasoned response.`,
      evidence: "relevant facts, interpretation of evidence, respectful discussion and justified application",
      resource: "local map, picture, object or source, chart and learner book",
      vocabulary: ["evidence", "community", "responsibility", "cause and effect", "justify"],
      misconceptions: topic => [
        `Giving opinions about ${topic} without evidence from the source, map or observation.`,
        "Confusing a single example with the whole community, county or country.",
      ],
      workedExample: topic => [
        `Examine the source or example on ${topic} and list what it actually shows.`,
        "Connect the evidence to the key idea and to learners' own community.",
        "Present a reasoned conclusion or action, supported by the evidence.",
      ],
      diagram: genericDiagram,
    };
  return {
    key: "general",
    activity: topic => `Connect ${topic} to learners' experience, model the key process, then let groups practise and apply it to a new school, home or community situation.`,
    evidence: "accurate vocabulary, observable performance, explanation of reasoning and completed application task",
    resource: "board, approved learner materials, visual prompt and locally available teaching aid",
    vocabulary: ["key idea", "example", "apply", "explain", "evidence"],
    misconceptions: topic => [
      `Memorising a definition of ${topic} without being able to recognise or use it in an example.`,
      "Omitting an important step, or applying a rule in an unsuitable situation.",
    ],
    workedExample: topic => [
      `Introduce ${topic} with a familiar Kenyan example and name the key idea.`,
      "Work through the process in small steps, checking understanding after each step.",
      "Learners complete a similar example and explain their reasoning.",
    ],
    diagram: genericDiagram,
  };
}

const boundedWeeks = (value: number) => Math.max(1, Math.min(52, Number(value) || 13));

function breakWeeks(context: LessonContext): Set<number> {
  const weeks = new Set<number>();
  for (const item of context.breaks) for (const match of item.matchAll(/week\s*(\d+)/gi)) weeks.add(Number(match[1]));
  return weeks;
}

export type LessonSlot = { number: number; week: number; period: number; topic: string };

export function lessonSchedule(input: LessonEngineInput, context: LessonContext): LessonSlot[] {
  const weeks = boundedWeeks(input.weeks);
  const frequency = Math.max(1, Math.min(20, Number(input.lessonsPerWeek) || 5));
  const breaks = breakWeeks(context);
  const result: LessonSlot[] = [];
  let number = 0;
  const teachingWeeks = Array.from({ length: weeks }, (_, index) => context.startWeek + index).filter(week => !breaks.has(week));
  const totalSlots = Math.max(1, teachingWeeks.length * frequency);
  for (const week of teachingWeeks) {
    for (let period = 1; period <= frequency; period += 1) {
      number += 1;
      // Contiguous topic blocks (finish one sub-strand before the next),
      // not round-robin cycling between topics every lesson.
      const topicIndex = Math.min(context.topics.length - 1, Math.floor((number - 1) * context.topics.length / totalSlots));
      result.push({ number, week, period, topic: context.topics[topicIndex] });
    }
  }
  return result.length ? result : [{ number: 1, week: context.startWeek, period: 1, topic: context.topics[0] }];
}

/** Split a lesson into CBE phases whose minutes sum to the duration. */
export function lessonPhases(duration: number): Array<{ name: string; minutes: number }> {
  const total = Math.max(10, Math.min(240, Number(duration) || 40));
  const names = [
    "Introduction",
    "Lesson development — explain and explore",
    "Lesson development — guided practice",
    "Application",
    "Conclusion and reflection",
  ];
  const weights = [0.12, 0.28, 0.28, 0.2, 0.12];
  const minutes = weights.map(weight => Math.max(1, Math.floor(total * weight)));
  let remainder = total - minutes.reduce((sum, value) => sum + value, 0);
  for (let i = 0; remainder > 0; i = (i + 1) % minutes.length, remainder -= 1) minutes[i] += 1;
  while (minutes.reduce((sum, value) => sum + value, 0) > total) {
    const index = minutes.findIndex(value => value > 1);
    if (index < 0) break;
    minutes[index] -= 1;
  }
  return names.map((name, index) => ({ name, minutes: minutes[index] }));
}

function outcomes(topic: string, band: LevelProfile["band"]): string[] {
  const verb = band === "Senior School" ? "analyse, apply and justify" : band === "Pre-Primary" ? "name, match and use" : "identify, demonstrate and apply";
  return [
    `identify and correctly use the key idea and vocabulary in ${topic}`,
    `demonstrate the skill or process for ${topic} in a guided task`,
    `${verb.split(", ").slice(-1)[0]} ${topic} in a new example and explain the evidence or reasoning`,
  ];
}

function header(input: LessonEngineInput, context: LessonContext, isNotes: boolean, profile: LevelProfile): string {
  const breaks = context.breaks.length
    ? `\n## Term breaks and interruptions\n${context.breaks.map(item => `- ${item}`).join("\n")}\n\nBreak weeks are excluded from normal lesson delivery.\n`
    : "\n## Term breaks and interruptions\n- No breaks or interruptions were selected for this document.\n";
  const coverTitle = isNotes ? "COMPLETE NOTES — BY BRITECH" : "LESSON PLANS — BY BRITECH";
  const strandsCovered = (context.strands.length ? context.strands : context.topics).map((strand, i) => `${i + 1}. ${strand}`).join("\n");
  return `# ${coverTitle}
## ${input.grade.toUpperCase()} ${input.subject.toUpperCase()} · ${input.term.toUpperCase()} ${context.academicYear}
# ${input.docType}: ${titleCase(context.topics[0] || input.subject)}

## STRANDS COVERED
${strandsCovered}


**School:** ${input.school && !/^your school$/i.test(input.school.trim()) ? input.school : "________________"}  
**Teacher:** ${input.teacher && !/^your name$/i.test(input.teacher.trim()) ? input.teacher : "________________"}  
**Level / Grade:** ${input.level} · ${input.grade}${input.pathway ? ` · ${input.pathway} pathway` : ""} (${profile.band})  
**Learning area:** ${input.subject}  
**Strand(s):** ${context.strands.join("; ") || "As selected in the curriculum design"}  
**Sub-strand / topic focus:** ${context.topics.slice(0, 4).join(", ")}  
**Term:** ${input.term} · **Academic year:** ${context.academicYear}  
**Textbook reference:** ${textbookReference(context)}

> BRITECH Lesson Engine (${isNotes ? "notes maker" : "lesson plan generator"}). This editable draft follows Kenya's CBE lesson structure for ${profile.band}. Specific learning outcomes below are teacher-developed lesson outcomes — check them against the current KICD curriculum design for ${input.grade} ${input.subject} before use; they are not presented as official KICD quotations.
${breaks}`;
}

function lessonPlan(
  input: LessonEngineInput,
  context: LessonContext,
  slot: LessonSlot,
  total: number,
  duration: number,
  profile: LevelProfile,
  subject: SubjectProfile,
): string {
  const topic = slot.topic;
  const next = context.topics[slot.number % context.topics.length];
  const phases = lessonPhases(duration);
  const phaseRows = phases.map(phase => {
    const detail: Record<string, [string, string, string]> = {
      Introduction: [
        `Settle learners, review prior learning with a retrieval question, then connect ${topic} to a familiar Kenyan school, home or community context. State the learning intention and success criteria.`,
        "Respond to the warm-up, share prior knowledge and ask questions.",
        "Oral responses and a quick diagnostic task reveal prior knowledge and misconceptions.",
      ],
      "Lesson development — explain and explore": [
        `Model the essential concept or process for ${topic} using ${subject.resource}. Think aloud, pre-teach key vocabulary and address one likely misconception: ${subject.misconceptions(topic)[0]}`,
        "Observe, follow the model, answer targeted questions and record key points.",
        `Targeted questions check whether learners can explain the key step in ${topic}.`,
      ],
      "Lesson development — guided practice": [
        subject.activity(topic),
        "Practise in pairs/groups, explain choices and use teacher and peer feedback.",
        `Observation checklist: ${subject.evidence}.`,
      ],
      Application: [
        `Set an individual task on ${topic} with one core item and one transfer item. Confer with learners who need support; refer learners to ${textbookReference(context)}.`,
        "Complete the task independently and check their own work against the success criteria.",
        "Collect the task and judge it against the success criteria; record evidence for learner portfolios where appropriate.",
      ],
      "Conclusion and reflection": [
        `Summarise the key learning with learners, correct remaining misconceptions, preview ${next} and set a short follow-up task.`,
        "Share a solution, product or explanation and complete the exit ticket.",
        "Exit ticket: one idea learned, evidence of success and one question remaining.",
      ],
    };
    const [teacher, learner, evidence] = detail[phase.name];
    return [`${phase.minutes} min · ${phase.name}`, teacher, learner, evidence];
  });
  const strandName = context.strands[Math.min(context.strands.length - 1, Math.max(0, Math.floor(context.topics.indexOf(topic) * Math.max(1, context.strands.length) / Math.max(1, context.topics.length))))] || context.strands[0] || "As selected";
  return `## Lesson ${slot.number} of ${total} — LESSON PLAN ${input.term.toUpperCase()} ${context.academicYear} · NO: ${slot.number}
**${input.grade.toUpperCase()} ${input.subject.toUpperCase()}** · Week ${slot.week}, Period ${slot.period} of ${total} lessons

**DATE:** ________________  **TIME:** ________________  **ROLL:** ________________  
**SCHOOL:** ${input.school && !/^your school$/i.test(input.school.trim()) ? input.school : "________________________________________"}  
**TEACHER:** ${input.teacher && !/^your name$/i.test(input.teacher.trim()) ? input.teacher : "________________________________________"}  
**Duration:** ${duration} minutes

**STRAND:** ${strandName}  
**SUB-STRAND:** ${topic}  
**Next connection:** ${next}

### LESSON LEARNING OUTCOMES
By the end of the lesson, learners should be able to:
${outcomes(topic, profile.band).map((outcome, index) => `${index + 1}. ${outcome}.`).join("\n")}

### KEY INQUIRY QUESTION(S) — Key inquiry question
How can learners use or demonstrate ${topic.toLowerCase()} in a familiar home, school or community context?

### Success criteria
Learners can use the key vocabulary accurately, complete the core task with the expected method or process, and explain or apply their answer using relevant evidence.

### CORE COMPETENCIES — Core competencies, values and PCIs
- ${context.competencies.split(";").map(item => item.trim()).filter(Boolean).join("\n- ")}

### VALUES
- ${context.values.split(";").map(item => item.trim()).filter(Boolean).join("\n- ")}

### PERTINENT & CONTEMPORARY ISSUES (PCIs)
- Environmental, health, safety, inclusion and digital-citizenship links are addressed through the examples and tasks in this lesson; teacher to emphasise the PCI most relevant to ${topic.toLowerCase()}.

### LINK TO OTHER LEARNING AREAS
- Learners apply language, numeracy, digital and inquiry skills from other learning areas when explaining, recording and presenting their work on ${topic.toLowerCase()}.
- **Approach / methodologies:** ${context.methods}
- **Organisation:** ${profile.organisation}
- **Language note:** ${profile.languageNote}

### LEARNING RESOURCE(S)
- **Textbook:** ${textbookReference(context)}
- **Selected resources:** ${context.resources}
- **Lesson-specific aids:** ${subject.resource}

### ORGANISATION OF LEARNING — Lesson organisation

Learners work individually, in pairs and in small groups as directed in each phase below.

### LESSON DEVELOPMENT
${table(["Time / phase", "Teacher activity", "Learner activity", "Assessment evidence"], phaseRows)}

### Assessment
- **Assessment for learning:** questioning, observation and feedback during guided practice (${context.assessment}).
- **Assessment as learning:** learners check their work against the success criteria and complete the exit ticket.
- **Evidence to retain:** ${subject.evidence}; file or record it as required by school/CBE assessment policy.

### Differentiation and inclusion
- **Support:** pre-teach vocabulary, provide a worked first example, visual/physical materials, sentence starters or a partially completed response; allow additional processing time.
- **Core:** complete the expected task independently and explain the method or evidence.
- **Extension:** compare methods, solve a novel case or justify a conclusion using additional evidence.
- **Participation:** use pairs and groups deliberately; provide an accessible oral, written or practical way for every learner to demonstrate the outcome.

### Teacher reflection
- Learners who met the outcomes: ____________________
- Misconception or barrier observed: ____________________
- Learners requiring reteaching / enrichment: ____________________
- Adjustment before the next lesson: ____________________
`;
}

/* ------------------------------------------------------------------ */
/* Student notes (Lesson Notes)                                        */
/*                                                                     */
/* Written for the learner, like printed Agriculture notes: cover,     */
/* STRANDS COVERED checklist, STRAND 1 / 1.1 numbered headings, short  */
/* copyable bullet points, definitions, examples, a coloured figure,   */
/* Check yourself Q&A and an Assignment. One section per sub-strand —  */
/* never one repeated block per lesson, and no teacher-only sections.  */
/* ------------------------------------------------------------------ */

export type StudentNotesGroup = { strand: string; topics: string[] };

/** Group the selected sub-strands under their strands, deduplicated. */
export function studentNotesGroups(context: LessonContext, subject: string): StudentNotesGroup[] {
  const seen = new Set<string>();
  const take = (topics: string[]) =>
    topics.filter(topic => {
      const key = topic.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const groups: StudentNotesGroup[] = [];
  for (const group of context.strandTopics) {
    const topics = take(group.topics);
    if (topics.length) groups.push({ strand: group.strand, topics });
  }
  const remaining = take(context.topics);
  if (remaining.length) {
    const unmappedStrands = context.strands.filter(
      strand => !groups.some(group => group.strand.toLowerCase() === strand.toLowerCase()),
    );
    if (!groups.length && unmappedStrands.length > 1) {
      // No strand→topic map: share the sub-strands across the strands
      // in order, so every selected strand still gets its own section.
      unmappedStrands.forEach((strand, index) => {
        const start = Math.floor((index * remaining.length) / unmappedStrands.length);
        const end = Math.floor(((index + 1) * remaining.length) / unmappedStrands.length);
        const topics = remaining.slice(start, Math.max(start + 1, end));
        if (topics.length) groups.push({ strand, topics });
      });
      const placed = new Set(groups.flatMap(group => group.topics.map(t => t.toLowerCase())));
      const leftovers = remaining.filter(topic => !placed.has(topic.toLowerCase()));
      if (leftovers.length) groups[groups.length - 1].topics.push(...leftovers);
    } else {
      groups.push({ strand: unmappedStrands[0] || context.strands[0] || subject, topics: remaining });
    }
  }
  return groups.length ? groups : [{ strand: subject, topics: [`${subject} concepts and applications`] }];
}

const VOCAB_MEANINGS: Record<string, string> = {
  estimate: "A sensible guess close to the exact answer.",
  strategy: "The method you choose to solve a problem.",
  working: "The steps you write down to reach an answer.",
  check: "To test whether an answer is correct and sensible.",
  "explain your method": "Saying how you got your answer, step by step.",
  observe: "To look carefully and notice details.",
  predict: "To say what you think will happen, with a reason.",
  variable: "Something that can change in an investigation.",
  evidence: "Facts or results that support an idea.",
  conclusion: "What the evidence shows at the end.",
  audience: "The people who read or listen to your work.",
  purpose: "The reason for writing or speaking.",
  vocabulary: "The words used in a subject or text.",
  structure: "How parts are arranged to make a whole.",
  "draft and edit": "Write first, then improve your work.",
  prepare: "To get something ready before you start.",
  establish: "To set up or start something properly.",
  manage: "To care for and control something well.",
  monitor: "To check progress regularly.",
  record: "To write down what you observe or do.",
  technique: "A skill or way of doing something well.",
  "rhythm / composition": "The pattern of beats, or how parts are arranged.",
  perform: "To present a skill in front of others.",
  appraise: "To judge how good something is, with reasons.",
  refine: "To improve something by small changes.",
  design: "A plan for how something will be made.",
  process: "A series of steps that leads to a result.",
  test: "To try something to see if it works.",
  troubleshoot: "To find and fix a problem step by step.",
  evaluate: "To judge how well something worked.",
  teaching: "A lesson or message to learn from.",
  value: "Something good that guides how we behave.",
  respect: "Treating others and their beliefs with care.",
  apply: "To use an idea in a real situation.",
  reflect: "To think carefully about what you learned.",
  community: "People who live or work together in one place.",
  responsibility: "A duty you must take care of.",
  "cause and effect": "Why something happens, and what happens because of it.",
  justify: "To give reasons that support your answer.",
  "key idea": "The most important point to remember.",
  example: "Something that shows what an idea means.",
  explain: "To make an idea clear in your own words.",
};

function topicVocabulary(topic: string, subject: SubjectProfile, pack?: NotesPack | null): Array<[string, string]> {
  if (pack?.terms.length) {
    const extra = subject.vocabulary.filter(word => !pack.terms.some(([term]) => term.toLowerCase() === word.toLowerCase()));
    return [...pack.terms, ...extra.map(word => [word, VOCAB_MEANINGS[word] || `Use ${word} correctly when explaining ${topic.toLowerCase()}.`] as [string, string])].slice(0, 8);
  }
  const topicWords = [...new Set(topic.toLowerCase().split(/[^a-z]+/).filter(word => word.length > 3 && !/^(with|from|into|about|their|these|those)$/.test(word)))].slice(0, 4);
  const words = [...new Set([...topicWords, ...subject.vocabulary])].slice(0, 8);
  return words.map(word => [
    word,
    VOCAB_MEANINGS[word] || `In ${topic.toLowerCase()}, ${word} is a key idea to define, recognise in examples and use accurately in answers.`,
  ]);
}

/** Yellow-highlight marker for key points (rendered in preview/PDF/HTML). */
const hl = (text: string) => `==${text}==`;

const KENYAN_EXAMPLE: Record<string, string> = {
  mathematics: "buying and selling at the market, measuring a shamba, or sharing mangoes equally",
  science: "rain falling on a mabati roof, a jiko heating water, or plants growing in the school garden",
  language: "a conversation at the shop, a story told at home, or a notice on the school board",
  agriculture: "a maize and beans shamba, keeping chickens at home, or the school garden",
  "creative-arts-sports": "a school games day, a church choir, or drawing a Kenyan landscape",
  technical: "repairing a bicycle, using a phone safely, or making a stool in the workshop",
  "religious-education": "helping a neighbour, telling the truth, or caring for younger children",
  social: "your county, a local market, a river near home, or a community clean-up day",
  general: "home, school and the community around you",
};

function studentBullets(
  input: LessonEngineInput,
  topic: string,
  subject: SubjectProfile,
  band: LevelProfile["band"],
  vocabulary: Array<[string, string]> = [],
): string[] {
  const t = topic.toLowerCase();
  const example = KENYAN_EXAMPLE[subject.key] || KENYAN_EXAMPLE.general;
  const young = band === "Early Years" || band === "Pre-Primary" || band === "Lower Primary";
  // Bullets name this sub-strand's own key terms so sections do not
  // read as identical template lines; phrasing also rotates by topic.
  const terms = vocabulary.map(([word]) => word).filter(Boolean);
  const termList = terms.slice(0, 4).join(", ");
  const first = terms[0] ?? t;
  const second = terms[1] ?? first;
  const third = terms[2] ?? second;
  const rotate = [...t].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 3;
  const openers = [
    `${titleCase(topic)} in ${input.subject} (${input.grade}) is built on these key words: ${termList}.`,
    `For ${t}, first master the words ${termList} — every answer on this sub-strand uses them.`,
    `${titleCase(topic)} connects ${first}, ${second} and ${third}; learn how each one is used.`,
  ];
  const middles = [
    `Explain ${first} in your own words, then show how ${second} follows from it in ${t}.`,
    `Put the parts of ${t} in order, naming ${first} first and ${third} where it belongs.`,
    `Compare ${first} with ${second}: say what is the same, what is different, and why it matters in ${t}.`,
  ];
  const bullets = young
    ? [
        `${titleCase(topic)} is part of what we learn in ${input.subject}. New words: ${terms.slice(0, 3).join(", ")}.`,
        `Look at the picture below and name what you can see about ${t}.`,
        `Say ${first} and ${second} slowly, then use each word in a short sentence.`,
        `Think of ${example} when you think of ${t}.`,
        `Draw or write one thing you remember about ${t}.`,
      ]
    : [
        openers[rotate],
        middles[rotate],
        `Notice how ${first}, ${second} and ${third} work together in ${t} — do not learn them as separate facts only.`,
        `Connect ${t} to real life, for example ${example}; point out where ${first} appears in that example.`,
        `Give your own example of ${t} and explain, using ${second}, why it fits.`,
        `When answering questions on ${t}, use ${termList} and give a reason for your answer.`,
      ];
  if (band === "Senior School") {
    bullets.push(
      `Compare ${t} with a related idea and state the similarities and differences clearly, using ${first} and ${third}.`,
      `Judge how well ${t} works in a real situation, and support your judgement with evidence.`,
    );
  }
  return bullets;
}

function studentWorkedExample(topic: string, subject: SubjectProfile): string[] {
  const t = topic.toLowerCase();
  const example = KENYAN_EXAMPLE[subject.key] || KENYAN_EXAMPLE.general;
  switch (subject.key) {
    case "mathematics":
      return [
        `Write down what the question on ${t} gives you, and what you must find.`,
        "Choose your method and show every step of your working.",
        "Check your answer by estimating, or by using the opposite operation.",
        "Write the final answer clearly, with its unit where one is needed.",
      ];
    case "science":
      return [
        `Ask a question about ${t} and predict what will happen, with a reason.`,
        "Observe or test carefully and safely, changing only one thing at a time.",
        "Record your results in a table or a labelled drawing.",
        "Write a conclusion that your results truly support.",
      ];
    case "agriculture":
      return [
        `Look at a real example of ${t}, for example ${example}.`,
        "Name the materials or tools needed, and the safety rules to follow.",
        "Follow the steps in the correct order.",
        "Observe the result, record what changed, and say one way to improve it.",
      ];
    case "language":
      return [
        `Read or listen to a good example of ${t} and notice the key words and structure.`,
        "Copy the pattern to make your own sentence or paragraph.",
        "Read your work aloud and correct any mistakes.",
        "Share your final work and listen to helpful comments.",
      ];
    default:
      return [
        `Start with a familiar example of ${t}, for example ${example}.`,
        "Break the idea into small steps and follow them in order.",
        "Explain each step in your own words, using the key vocabulary.",
        "Try a new example on your own and check your answer.",
      ];
  }
}

/** Figures already shown in this document — each diagram/photo once. */
type NotesFigureState = {
  usedDiagramKeys: Set<string>;
  usedPhotoKeys: Set<string>;
  count: number;
  firstUse: Map<string, { number: number; section: string; title: string }>;
  recalled: Set<string>;
};

/* Reference-notes organisation (original BRITECH wording): definition,
 * Reasons/Importance, Methods/Types/Parts, lettered subtopics a/b/c/d
 * with dash-bullet explanations, materials, procedure, advantages and
 * safety — adapted by learning area. */
export function notesLevelLabel(level: string, grade: string): string {
  const g = grade.trim().toUpperCase();
  if (g === "PLAYGROUP") return "EARLY YEARS";
  if (g === "PP1" || g === "PP2" || /pre-primary/i.test(level)) return "PRE-PRIMARY";
  const n = Number(g.match(/(\d{1,2})/)?.[1] ?? NaN);
  if (n >= 1 && n <= 6) return "PRIMARY";
  if (n >= 7 && n <= 9) return "JUNIOR SECONDARY";
  if (n >= 10 && n <= 12) return "SENIOR SECONDARY";
  return level.toUpperCase();
}

type LetteredTopic = { title: string; points: string[] };

function letteredSubtopics(
  input: LessonEngineInput, topic: string, subject: SubjectProfile,
  vocabulary: Array<[string, string]>, pack?: NotesPack | null,
): LetteredTopic[] {
  if (pack?.subtopics.length) return pack.subtopics;
  const t = topic.toLowerCase();
  const example = KENYAN_EXAMPLE[subject.key] || KENYAN_EXAMPLE.general;
  if (/soil.*(conservation|erosion)|conservation of resources/.test(t)) return [
    { title: "Strip cropping", points: ["Crops that cover the ground well are planted in bands across the slope, alternating with crops that leave more soil bare.", "The covered bands slow down running water.", "Slow water drops the soil it was carrying instead of washing it away.", "Example: bands of sweet potato or grass between bands of maize on sloping land."] },
    { title: "Grassed waterways", points: ["A grassed waterway is a shallow channel planted with grass where excess rain water can flow safely.", "Grass stems slow the water down.", "Roots hold the soil in the channel so it is not cut into a gully.", "Keep the channel clear of rubbish and do not dig it up during cultivation."] },
    { title: "Stone lines and soil bunds", points: ["Stones or heaped soil are arranged in lines across the slope, following the contour.", "The line acts like a small wall that traps soil moving downhill.", "Water is held back for longer, so more of it soaks into the ground.", "Repair gaps after heavy rain so water does not break through at one point."] },
    { title: "Mulching and cover crops", points: ["Mulch is dry grass, leaves or crop remains spread over the soil surface.", "It protects topsoil from being beaten and carried away by rain.", "Mulch also keeps the soil moist and adds organic matter as it rots.", "Keep mulch a little away from young stems so they do not rot."] },
  ];
  if (/crop (production|establishment|management)|organic gardening|maize|bean|vegetable/.test(t)) return [
    { title: "Land preparation", points: ["Clear weeds and rubbish from the plot before planting.", "Dig or plough to loosen the soil so roots and water can enter easily.", "Break big soil lumps and level the seedbed.", "Add well-rotted manure or compost where available to feed the soil."] },
    { title: "Planting / crop establishment", points: ["Use clean, healthy seed of a variety suited to your area and season.", "Plant at the right spacing so each plant gets light, water and food.", "Plant at the correct depth: too deep delays emergence, too shallow dries out.", "Plant when soil moisture is enough for seeds to germinate."] },
    { title: "Crop management", points: ["Weed early and often so weeds do not steal water, light and nutrients.", "Water during dry spells, preferably early morning or late afternoon.", "Thin crowded seedlings and fill gaps where seeds failed to germinate.", "Watch for pests and diseases; remove badly affected plants and seek advice before spraying."] },
    { title: "Harvesting and storage", points: ["Harvest at the right maturity to get good quality and quantity.", "Handle produce gently to avoid bruises that invite rotting.", "Dry grains well before storing them in clean, dry containers.", "Keep stored produce off the floor and away from moisture and pests."] },
  ];
  if (/fraction/.test(t)) return [
    { title: "Meaning of a fraction", points: ["A fraction is part of a whole that has been divided into equal parts.", "The denominator (bottom number) shows into how many equal parts the whole is divided.", "The numerator (top number) shows how many of those parts are taken.", "Example: in 3/4, the whole is divided into 4 equal parts and 3 parts are taken."] },
    { title: "Equivalent fractions", points: ["Equivalent fractions have the same value but different numerators and denominators.", "Multiply or divide the numerator and denominator by the same number.", "Example: 1/2 = 2/4 = 3/6 because the shaded amount stays the same.", "Always check that the parts are equal before comparing fractions."] },
    { title: "Comparing and ordering fractions", points: ["First make the denominators the same, then compare the numerators.", "The fraction with the larger numerator is the larger fraction.", "A number line also helps: fractions further right are greater.", "Example: 3/4 is greater than 2/4 because 3 parts are more than 2 equal parts."] },
    { title: "Operations on fractions", points: ["Add or subtract only after the denominators are made the same.", "To multiply, multiply numerator by numerator and denominator by denominator.", "To divide, turn the second fraction upside down, then multiply.", "Simplify your final answer to its lowest terms and check if it is sensible."] },
  ];
  if (/cell/.test(t)) return [
    { title: "Cell membrane", points: ["The cell membrane is the thin layer surrounding the cell.", "It controls what enters and leaves the cell.", "It gives the cell its shape and protection.", "Remember: membrane = gatekeeper of the cell."] },
    { title: "Cytoplasm", points: ["Cytoplasm is the jelly-like substance inside the cell.", "Most chemical activities of the cell happen here.", "It holds the other cell parts in place.", "Food substances are broken down in the cytoplasm to release energy."] },
    { title: "Nucleus", points: ["The nucleus is the control centre of the cell.", "It contains genetic material that carries inherited characteristics.", "It controls growth, repair and reproduction of the cell.", "Without a nucleus, most cells cannot live for long."] },
    { title: "Parts found in plant cells", points: ["The cell wall is a strong outer layer that supports and protects plant cells.", "Chloroplasts contain chlorophyll, which traps sunlight for making food.", "A large vacuole stores cell sap and keeps the plant cell firm.", "Animal cells have no cell wall or chloroplasts."] },
  ];
  const terms = vocabulary.slice(0, 4);
  const frames: Record<string, Array<(word: string, meaning: string) => string[]>> = {
    mathematics: [
      (w, m) => [`${titleCase(w)}: ${m}`, `In ${t}, first identify where ${w} appears in the question.`, "Write the given values neatly before you start calculating."],
      (w, m) => [`${titleCase(w)}: ${m}`, "Choose the correct operation or formula and show every step.", "Keep units with your numbers where the question has units."],
      (w, m) => [`${titleCase(w)}: ${m}`, `Practise ${w} with easy numbers first, then with harder ones.`, "Explain your method aloud as if teaching a friend."],
      (w, m) => [`${titleCase(w)}: ${m}`, "Check the answer by estimating or using the opposite operation.", "If the answer looks unreasonable, find the step where the mistake began."],
    ],
    science: [
      (w, m) => [`${titleCase(w)}: ${m}`, `Observe ${w} carefully in ${t} before writing anything down.`, "Record exactly what you see, not what you expected."],
      (w, m) => [`${titleCase(w)}: ${m}`, "Change only one thing at a time so the test is fair.", "Repeat the observation to confirm the result."],
      (w, m) => [`${titleCase(w)}: ${m}`, "Present results in a table or a clearly labelled drawing.", "Compare the results with your prediction."],
      (w, m) => [`${titleCase(w)}: ${m}`, "Draw a conclusion that the evidence truly supports.", "State one way the investigation could be improved."],
    ],
    language: [
      (w, m) => [`${titleCase(w)}: ${m}`, `Notice how ${w} is used in a good example of ${t}.`, "Copy the pattern, then change the words to make it your own."],
      (w, m) => [`${titleCase(w)}: ${m}`, "Say your sentence aloud to hear whether it sounds correct.", "Check spelling, punctuation and capital letters."],
      (w, m) => [`${titleCase(w)}: ${m}`, `Use ${w} in a sentence about ${example}.`, "Ask a partner to read it and suggest one improvement."],
      (w, m) => [`${titleCase(w)}: ${m}`, "Edit your final work before presenting it.", "Keep a list of new words and their meanings in your book."],
    ],
    "religious-education": [
      (w, m) => [`${titleCase(w)}: ${m}`, `Find where ${w} appears in the teaching on ${t}.`, "Say the teaching in your own words."],
      (w, m) => [`${titleCase(w)}: ${m}`, "Discuss respectfully how the teaching guides daily choices.", "Listen to others without interrupting."],
      (w, m) => [`${titleCase(w)}: ${m}`, `Give an example of ${w} at home, at school or in the community.`, "Explain the good result of that action."],
      (w, m) => [`${titleCase(w)}: ${m}`, "Choose one action you will practise this week.", "Reflect at the end of the week on how it went."],
    ],
    "creative-arts-sports": [
      (w, m) => [`${titleCase(w)}: ${m}`, `Watch a good model of ${w} in ${t} and name what makes it effective.`, "Warm up and prepare your materials or space safely."],
      (w, m) => [`${titleCase(w)}: ${m}`, "Practise the basic technique slowly before adding speed or difficulty.", "Keep correct posture and safe spacing."],
      (w, m) => [`${titleCase(w)}: ${m}`, "Combine the parts and perform or present your work.", "Make your own creative choices and be ready to explain them."],
      (w, m) => [`${titleCase(w)}: ${m}`, "Listen to feedback and improve one element.", "Cool down, clean up and store materials properly."],
    ],
  };
  const frame = frames[subject.key] ?? [
    (w: string, m: string) => [`${titleCase(w)}: ${m}`, `This is a key part of ${t} in ${input.subject}.`, `Connect it to ${example}.`],
    (w: string, m: string) => [`${titleCase(w)}: ${m}`, "Learn the steps or parts in the correct order.", "Give one clear example and explain it."],
    (w: string, m: string) => [`${titleCase(w)}: ${m}`, `Compare ${w} with the other parts of ${t}.`, "State one similarity and one difference."],
    (w: string, m: string) => [`${titleCase(w)}: ${m}`, "Use the word correctly when answering questions.", "Revise it together with the figure labels in this section."],
  ];
  return terms.map(([word, meaning], index) => ({
    title: titleCase(word),
    points: [
      ...frame[index % frame.length](word, meaning),
      `Key point: ==**${word}** — ${meaning}==`,
      `In an exam, define ${word}, give an example from ${example}, and explain why it matters in ${t}.`,
    ],
  }));
}

function notesSectionLabels(subject: SubjectProfile, topic: string) {
  const t = titleCase(topic);
  switch (subject.key) {
    case "mathematics": return { methods: `Methods / steps used in ${t}`, materials: "Materials required", procedure: `Procedure followed when solving questions on ${t}`, advantages: `Advantages of a clear method in ${t}` };
    case "science": return { methods: `Parts / types / observations in ${t}`, materials: "Materials required", procedure: `Procedure followed when investigating ${t}`, advantages: `Importance / advantages of ${t}` };
    case "agriculture": return { methods: `Methods of ${t}`, materials: "Materials required", procedure: `Procedure followed when carrying out ${t}`, advantages: `Advantages of ${t}` };
    case "language": return { methods: `Rules and examples in ${t}`, materials: "Materials required", procedure: `Procedure followed when practising ${t}`, advantages: `Advantages of mastering ${t}` };
    case "religious-education": return { methods: `Teachings and lessons in ${t}`, materials: "Materials required", procedure: `Procedure followed when studying ${t}`, advantages: `Lessons / advantages from ${t}` };
    case "creative-arts-sports": return { methods: `Elements and steps in ${t}`, materials: "Materials / equipment required", procedure: `Procedure followed when practising ${t}`, advantages: `Advantages of ${t}` };
    default: return { methods: `Types / parts / methods of ${t}`, materials: "Materials required", procedure: `Procedure followed when working on ${t}`, advantages: `Advantages of ${t}` };
  }
}

function studentSubStrand(
  input: LessonEngineInput,
  context: LessonContext,
  strandNumber: number,
  subNumber: number,
  topic: string,
  profile: LevelProfile,
  subject: SubjectProfile,
  figures: NotesFigureState,
): { text: string; vocabulary: Array<[string, string]> } {
  const pack = notesPackFor(input.subject, topic);
  const vocabulary = topicVocabulary(topic, subject, pack);
  const young = profile.band === "Early Years" || profile.band === "Pre-Primary" || profile.band === "Lower Primary";
  const questions = young
    ? [
        `What is ${topic.toLowerCase()}? Say it in your own words.`,
        "Name two things you can see in the picture.",
        `Draw or write one example of ${topic.toLowerCase()}.`,
      ]
    : [
        `Define ${topic.toLowerCase()} in your own words, using ${vocabulary[0]?.[0] ?? "the first key word"} and ${vocabulary[1]?.[0] ?? "the second key word"}.`,
        `State the main parts, types or steps of ${topic.toLowerCase()} in the correct order, naming ${vocabulary[0]?.[0] ?? "the first key word"} and ${vocabulary[1]?.[0] ?? "the next key word"}.`,
        `Give one example of ${topic.toLowerCase()} from home, school or the community, and explain it.`,
        profile.band === "Senior School"
          ? `Evaluate how ${topic.toLowerCase()} is used in a real situation. Support your answer with evidence.`
          : `How can you use what you learned about ${topic.toLowerCase()} in daily life?`,
        `State two causes or factors behind ${topic.toLowerCase()} and two effects or results.`,
      ];
  const answers = young
    ? [
        `A good answer names the key idea of ${topic.toLowerCase()} in a short, clear sentence.`,
        "Any two correctly named labels from the picture.",
        "Any correct drawing or example that matches the topic.",
      ]
    : [
        `A good definition states the meaning of ${topic.toLowerCase()} and uses the key vocabulary correctly.`,
        `The parts or steps of ${topic.toLowerCase()} named in the notes above (${vocabulary.slice(0, 3).map(([word]) => word).join(", ")}), in the same order.`,
        "Any correct local example, with a clear explanation of how it shows the idea.",
        profile.band === "Senior School"
          ? "A balanced judgement: strengths, weaknesses and evidence for each point."
          : "Any realistic use at home, at school or in the community, explained in your own words.",
        pack ? `Causes/factors: ${pack.causes.slice(0, 2).join(" ")} Effects/results: ${pack.effects.slice(0, 2).join(" ")}` : "Any two causes/factors and two effects/results named in the notes above, explained in your own words.",
      ];
  // One diagram + at most one photo per section, never repeating a
  // figure already shown earlier in the document: a repeated preferred
  // diagram becomes the next relevant diagram or a concept map of this
  // section's terms, with a recall reference to the earlier figure.
  const sectionLabel = `${strandNumber}.${subNumber}`;
  const recallNotes: string[] = [];
  const preferredDiagram = preferredDiagramKey(input.subject, topic);
  const earlierDiagram = figures.firstUse.get(`diagram:${preferredDiagram}`);
  if (earlierDiagram && preferredDiagram !== "concept-map" && !figures.recalled.has(`diagram:${preferredDiagram}`)) {
    figures.recalled.add(`diagram:${preferredDiagram}`);
    recallNotes.push(`> **Recall Figure ${earlierDiagram.number}** (${earlierDiagram.title}) from section ${earlierDiagram.section} — it also helps you remember ${topic.toLowerCase()}. Cover its labels and name them from memory.`);
  }
  figures.count += 1;
  const diagram = diagramFigure(input.subject, topic, vocabulary.map(([word]) => word), {
    excludeKeys: figures.usedDiagramKeys,
    figureNumber: figures.count,
  });
  figures.usedDiagramKeys.add(diagram.key);
  if (!figures.firstUse.has(`diagram:${diagram.key}`)) {
    figures.firstUse.set(`diagram:${diagram.key}`, { number: figures.count, section: sectionLabel, title: diagram.title });
  }
  const figureBlocks = [diagram.markdown];
  const preferredPhoto = preferredPhotoKey(input.subject, topic);
  const earlierPhoto = preferredPhoto ? figures.firstUse.get(`photo:${preferredPhoto}`) : undefined;
  if (earlierPhoto && preferredPhoto && !figures.recalled.has(`photo:${preferredPhoto}`)) {
    figures.recalled.add(`photo:${preferredPhoto}`);
    recallNotes.push(`> **Recall Figure ${earlierPhoto.number}** (${earlierPhoto.title}) from section ${earlierPhoto.section} — picture it again as you read about ${topic.toLowerCase()}.`);
  }
  const photos = photoFigures(input.subject, topic, 2, {
    excludeKeys: figures.usedPhotoKeys,
    figureNumber: figures.count + 1,
  });
  for (const photo of photos) {
    figures.count += 1;
    figures.usedPhotoKeys.add(photo.key);
    figures.firstUse.set(`photo:${photo.key}`, { number: figures.count, section: sectionLabel, title: photo.title });
    figureBlocks.push(photo.markdown);
  }
  const termList = vocabulary.slice(0, 4).map(([word]) => word).join(", ");
  const labels = notesSectionLabels(subject, topic);
  const lettered = letteredSubtopics(input, topic, subject, vocabulary, pack);
  const example = KENYAN_EXAMPLE[subject.key] || KENYAN_EXAMPLE.general;
  const t = topic.toLowerCase();
  const importance = young ? [
    `It helps you understand ${t} using the words ${termList}.`,
    `You can talk about ${t} at home and in class.`,
    `The picture and key words make ${t} easy to remember.`,
  ] : [
    `It builds the key words of this sub-strand: ${termList}.`,
    `It helps you explain ${t} clearly instead of only memorising a definition.`,
    `It connects ${input.subject} to real life, for example ${example}.`,
    `It prepares you to answer questions on ${t} with correct terms, examples and reasons.`,
    profile.band === "Senior School"
      ? `It develops analysis and judgement: you compare, evaluate and support points with evidence.`
      : `It gives you a skill or idea you can use at home, at school and in the community.`,
  ];
  const materials: Record<string, string[]> = {
    mathematics: ["Exercise book and pencil.", "Ruler for straight lines, tables and diagrams.", "Counters, bottle tops or other locally available objects where needed.", "Calculator only where the question or examination rules allow it."],
    science: ["Exercise book for observations, tables and labelled drawings.", "Safe local materials or laboratory apparatus named for the activity.", "Protective gear where required, such as gloves or eye protection.", "Clean water and a cloth for cleaning up after the activity."],
    agriculture: ["Exercise book for records and labelled drawings.", "Tools named for the task, handled with care (for example jembe, panga, rake or watering can).", "Seeds, manure/compost, mulch or other farm inputs named in the activity.", "Gloves and closed shoes for safety and hygiene."],
    language: ["Exercise book and a good pen.", "A short approved text, story or passage to read.", "Dictionary or word list for new vocabulary.", "Word cards or a word wall for key terms."],
    "religious-education": ["Exercise book for notes and reflection.", "Approved religious text or learner book.", "Chart or picture linked to the teaching.", "A quiet, respectful discussion space."],
    "creative-arts-sports": ["Safe open space or studio/work area.", "Materials or equipment named for the skill, checked before use.", "Comfortable clothing and footwear for movement activities.", "Water for drinking during physical activities."],
    technical: ["Exercise book for plans, measurements and test results.", "Tools or computer named for the task, used under supervision.", "Materials to be measured, cut, joined or tested.", "Safety gear where required."],
    social: ["Exercise book for notes and sketches.", "Map, picture, object or source linked to the topic.", "Atlas or chart where available.", "Local examples from home, school and the community."],
    general: ["Exercise book and pen.", "Approved learner book or chart for the topic.", "Locally available materials named in the activity.", "A labelled picture or diagram to study."],
  };
  const safety: Record<string, string[]> = {
    agriculture: ["Wash hands after handling soil, manure or animals.", "Carry sharp tools pointing down and store them safely.", "Do not taste unknown plants, seeds or chemicals."],
    science: ["Follow safety instructions before touching any apparatus or chemical.", "Never taste substances in a science activity.", "Report breakages and spills at once and clean up safely."],
    "creative-arts-sports": ["Warm up before vigorous movement and cool down afterwards.", "Keep a safe distance from others during games and dance.", "Stop and rest if you feel pain or dizziness."],
    technical: ["Use tools and machines only with permission and supervision.", "Wear protective gear where required.", "Switch off and store equipment safely after use."],
    mathematics: ["Check units and signs before writing the final answer.", "Rule straight lines neatly so working is easy to follow."],
    language: ["Read the question twice before writing.", "Edit spelling, punctuation and paragraphing before handing in work."],
    "religious-education": ["Respect the beliefs and views of others during discussion.", "Support every point with the teaching studied."],
    social: ["Use evidence from the source, map or observation — not guesses.", "Respect people and places when giving examples."],
    general: ["Work neatly and check each step before moving on.", "Ask for help when a step is not clear."],
  };
  const workedSteps = pack?.worked?.length ? pack.worked : studentWorkedExample(topic, subject);
  const causes = pack?.causes?.length ? pack.causes : [
    `${titleCase(topic)} develops through ${termList}; each key word names one part of the process or idea.`,
    `Examples from ${example} show how ${vocabulary[0]?.[0] ?? t} begins and why it matters.`,
    `Careful observation, correct order and accurate use of ${vocabulary[1]?.[0] ?? t} prevent most errors in ${t}.`,
    `When ${vocabulary[2]?.[0] ?? t} is ignored or done wrongly, the result in ${t} is weak or unsafe.`,
  ];
  const effects = pack?.effects?.length ? pack.effects : [
    `Understanding ${t} helps you explain real situations, for example ${example}, with correct terms.`,
    `It improves practical skill and confidence in ${input.subject} at school and at home.`,
    `It prepares you for examination questions that ask you to define, explain, compare and apply ${t}.`,
    `Neglecting ${t} leads to common mistakes: ${subject.misconceptions(topic)[0]}`,
  ];
  const examTips = pack?.examTips?.length ? pack.examTips : [
    `In an exam, define ${t} using ${termList}, then give a local example.`,
    `Answer in the order of the lettered subtopics above; each named point can earn a mark.`,
    `Explain reasons with "because" instead of listing points without explanation.`,
  ];
  const definition = pack?.definition
    || `${titleCase(topic)} is the part of ${input.subject} built on these key words: ${termList}. Learn the meaning of ${vocabulary[0]?.[0] ?? t} first, then the main parts, types or methods of ${t}, then an example you can explain in your own words.`;
  const detailedBullets = [
    ...studentBullets(input, topic, subject, profile.band, vocabulary),
    `Causes and factors: ${causes[0]}`,
    `Effects and results: ${effects[0]}`,
    `Real-life link: in ${example}, point out ${vocabulary[0]?.[0] ?? t} and explain what happens if it is done well or badly.`,
    `Exam link: a strong answer on ${t} defines the term, names the parts (${lettered.map(item => item.title.toLowerCase()).join("; ")}), gives an example and explains the reason.`,
  ];
  const letteredText = lettered.map((item, index) => {
    const letter = String.fromCharCode(97 + index);
    const figureAfterFirst = index === 0
      ? `\n\n#### Look at the picture.\n\n${figureBlocks.join("\n\n")}${recallNotes.length ? `\n\n${recallNotes.join("\n\n")}` : ""}\n\n- Study the labels in the figure for ${t}: ${diagram.labels.join("; ")}.\n- Cover the labels and try to name each part from memory.\n- Draw the figure in your exercise book and label it neatly.`
      : "";
    return `#### ${letter}. ${item.title}.\n\n${item.points.map(point => `- ${point}`).join("\n")}${figureAfterFirst}`;
  }).join("\n\n");
  const text = `### ${strandNumber}.${subNumber}-${titleCase(topic)}.

**${titleCase(topic)}** — ${hl(definition)}

#### Key words to remember.

${vocabulary.slice(0, 6).map(([word, meaning]) => `- ${hl(`**${word}**`)} — ${meaning}`).join("\n")}

#### Reasons/Importance for ${titleCase(topic)}.

${importance.map(item => `• ${item}`).join("\n")}

#### Causes / factors and important ideas in ${titleCase(topic)}.

${causes.map(item => `• ${item}`).join("\n")}

#### Effects / results and applications of ${titleCase(topic)}.

${effects.map(item => `• ${item}`).join("\n")}

#### ${labels.methods}.

${lettered.map(item => `• ${item.title}.`).join("\n")}

${letteredText}

#### ${labels.materials}.

${(materials[subject.key] ?? materials.general).map(item => `• ${item}`).join("\n")}

#### ${labels.procedure}.

${workedSteps.map((step, index) => `${index + 1}. ${step}`).join("\n")}

#### ${labels.advantages}.

• You understand ${t} deeply because you can name its parts: ${termList}.
• You can give a real example, for example ${example}, and explain it.
• ${hl("Copy the highlighted key points, headings, bullets and labelled picture into your exercise book — highlighted points are the ones to revise first.")}
• You answer questions with correct terms and reasons instead of guessing.

#### Disadvantages / challenges, Common mistakes to avoid and safety.

${subject.misconceptions(topic).map(item => `• ${item}`).join("\n")}
${(safety[subject.key] ?? safety.general).map(item => `• ${hl(item)}`).join("\n")}

#### ${young ? "Teacher-guided activity notes" : "Detailed notes — read and copy"}.

${detailedBullets.map(bullet => `- ${bullet}`).join("\n")}
${young ? `
#### Observation checklist.

- Learner names or points to the key words during play and talk.
- Learner joins the activity safely and takes turns.
- Learner shows the idea with objects, movement, drawing or words.
` : `
#### Exam tips.

${examTips.map(item => `- ${hl(item)}`).join("\n")}
`}

#### Worked example.

${workedSteps.map((step, index) => `${index + 1}. ${step}`).join("\n")}

${detailedExpansion({ subject: input.subject, grade: input.grade, topic, strand: "", vocabulary, pack, diagramTitle: diagram.title, diagramLabels: diagram.labels, diagramHook: diagram.memoryHook, photoTitles: photos.map(photo => photo.title), example, young, senior: profile.band === "Senior School" })}

#### Summary.

> **Remember:** ${hl(`${titleCase(topic)} — ${diagram.memoryHook}`)} Key words: ${termList}.

**Check yourself**

${questions.map((question, index) => `${index + 1}. ${question}`).join("\n")}

*Answers — check after you have tried:*

${answers.map((answer, index) => `${index + 1}. ${answer}`).join("\n")}`;
  return { text, vocabulary };
}

/**
 * Complete student notes for the selected term content: one section
 * per strand/sub-strand, in the style of printed learner notes.
 */
export function generateStudentNotes(input: LessonEngineInput): string {
  const context = parseLessonContext(input.additionalInstructions || "", input.subject);
  const profile = levelProfile(input.level, input.grade, input.pathway);
  const subject = subjectProfile(input.subject);
  const groups = studentNotesGroups(context, input.subject);
  const young = profile.band === "Early Years" || profile.band === "Pre-Primary" || profile.band === "Lower Primary";
  const books = [...context.textbooks, ...context.additionalTextbooks];
  const figureState: NotesFigureState = { usedDiagramKeys: new Set(), usedPhotoKeys: new Set(), count: 0, firstUse: new Map(), recalled: new Set() };
  const revision: Array<{ question: string; answer: string }> = [];

  const strandSections = groups.map((group, strandIndex) => {
    const subSections = group.topics.map((topic, subIndex) => {
      const section = studentSubStrand(input, context, strandIndex + 1, subIndex + 1, topic, profile, subject, figureState);
      revision.push({
        question: `What is ${topic.toLowerCase()}? Give one example.`,
        answer: `State the meaning of ${topic.toLowerCase()} in your own words, then give a correct local example (see ${strandIndex + 1}.${subIndex + 1}).`,
      });
      return section.text;
    });
    const assignment = young
      ? [
          `Draw and label one picture about ${group.topics[0].toLowerCase()}.`,
          "Copy five key words from this strand and write a short sentence for each.",
          "Tell someone at home one thing you learned in this strand.",
        ]
      : [
          `Write short notes on ${group.topics.map(topic => topic.toLowerCase()).join(" and ")} in your exercise book.`,
          "Answer all the Check yourself questions in this strand without looking at the answers first.",
          `Find one real example of this strand at home or in the community and write a short paragraph about it.`,
          ...(profile.band === "Senior School"
            ? ["Write one examination-style question on this strand, with its answer, and exchange with a partner."]
            : []),
        ];
    return `## STRAND ${strandIndex + 1}-${group.strand.toUpperCase()}.

${subSections.join("\n\n---\n\n")}

**Assignment — Strand ${strandIndex + 1}**

${assignment.map((task, index) => `${index + 1}. ${task}`).join("\n")}`;
  });

  const coverStrands = groups.map(group => titleCase(group.strand) + ".").join("\n");
  return `# COMPLETE NOTES — BY BRITECH
## COMPETENCE BASED CURRICULUM
### ${notesLevelLabel(input.level, input.grade)} ${input.grade.toUpperCase()}
### ${input.subject.toUpperCase()}
### COMPLETE RATIONALISED NOTES
## ${input.grade.toUpperCase()} ${input.subject.toUpperCase()} · ${input.term.toUpperCase()} ${context.academicYear}${input.pathway ? ` · ${input.pathway.toUpperCase()} PATHWAY` : ""}

![BRITECH badge](/brand/britech-logo.png)

**BRITECH EDU RESOURCES**  
**BY BRITECH**

${coverStrands}

**BRITECH EDU RESOURCES**  
schemes.briantech.eu.cc

✓ Notes  
✓ Schemes of work  
✓ Lesson plans  
✓ CATs & Exams  
✓ Marking schemes  
✓ KNEC-format practice

---

**Name:** ______________________________  **Class:** ______________  
**School:** ${input.school && !/^your school$/i.test(input.school.trim()) ? input.school : "______________________________"}  
**Learning area:** ${input.subject} · **Grade:** ${input.grade} · **Term:** ${input.term} ${context.academicYear}${books.length ? `  \n**Read more in:** ${textbookReference(context)}` : ""}

> **How to use these notes:** Read each part slowly. Copy the highlighted key points first, then the headings, bullet points and labelled pictures into your exercise book. Answer **Check yourself** before you look at the answers. Tick each strand below when you finish it.
>
> Student notes for ${input.grade} ${input.subject}, ${input.term} ${context.academicYear} — BY BRITECH.

## STRANDS COVERED

${groups.map((group, index) => `- ☐ **Strand ${index + 1}: ${group.strand}** — ${group.topics.join("; ")}`).join("\n")}

---

${strandSections.join("\n\n---\n\n")}

---

## Revision questions

Answer these questions in your exercise book, then check your answers below.

${revision.map((item, index) => `${index + 1}. ${item.question}`).join("\n")}

**Revision answers**

${revision.map((item, index) => `${index + 1}. ${item.answer}`).join("\n")}

---

_BY BRITECH · BRITECH EDU RESOURCES_
`;
}

/**
 * Generate lesson plans — one per instructional lesson in the selected
 * term schedule, excluding breaks — or, for Lesson Notes, complete
 * student notes with one section per strand/sub-strand.
 */
export function generateLessonDocument(input: LessonEngineInput): string {
  if (/lesson notes/i.test(input.docType)) return generateStudentNotes(input);
  const context = parseLessonContext(input.additionalInstructions || "", input.subject);
  const profile = levelProfile(input.level, input.grade, input.pathway);
  const subject = subjectProfile(input.subject);
  const duration = Math.max(10, Math.min(240, Number(input.lessonDuration) || 40));
  const frequency = Math.max(1, Math.min(20, Number(input.lessonsPerWeek) || 5));
  const schedule = lessonSchedule(input, context);
  const total = schedule.length;
  const coverage = `\n## Scheme-linked lesson coverage\nThis document contains **${total} separate lesson plans**, one for each instructional lesson in the scheme: **${boundedWeeks(input.weeks)} weeks × ${frequency} lessons per week**, less the selected interruption weeks. Lesson numbers follow the scheme sequence; break weeks are not assigned normal lessons.\n\n## Visual overview — look, label, remember\n${diagramFigure(input.subject, context.topics[0], subject.vocabulary).markdown}\n\n${table(
    ["Lesson", "Scheme week", "Period", "Focus", "Progression purpose"],
    schedule.map(slot => [
      String(slot.number),
      String(slot.week),
      String(slot.period),
      slot.topic,
      slot.number === 1
        ? "Activate prior knowledge and establish the foundation"
        : slot.number === total
          ? "Consolidate, assess and apply the term learning"
          : "Build from the preceding lesson and prepare for the next",
    ]),
  )}\n`;
  const lessons = schedule
    .map(slot => lessonPlan(input, context, slot, total, duration, profile, subject))
    .join("\n---\n");
  return header(input, context, false, profile) + coverage + "\n" + lessons + "\n\n---\n\n_BY BRITECH · BRITECH EDU RESOURCES_\n";
}

export const isLessonDocumentType = (docType: string) => /lesson plans|lesson notes/i.test(docType);
