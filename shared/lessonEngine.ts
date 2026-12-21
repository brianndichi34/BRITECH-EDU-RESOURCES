/**
 * BRITECH Lesson Engine — the dedicated, deterministic generator for
 * Lesson Plans and Lesson Notes.
 *
 * It is deliberately separate from the scheme-of-work engine: schemes
 * distribute coverage across a term, while this engine builds teachable
 * single lessons (and the notes that support them) structured around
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

import { diagramFigure, visualFiguresMarkdown } from "./visualLearning";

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
const titleCase = (value: string) => value.replace(/\b\w/g, letter => letter.toUpperCase());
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
  topics = topics.filter(topic => !/cover the suitable/i.test(topic)).slice(0, 12);
  if (!topics.length) topics = [`${subject} concepts and applications`];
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
    startWeek: Math.max(1, Math.min(52, Number(details.match(/Schedule begins at week\s*(\d+)/i)?.[1] || field(details, "Starting week") || 1))),
    academicYear: details.match(/Academic year:\s*(\d{4})/i)?.[1] || String(new Date().getFullYear()),
  };
}

/** The exact textbook reference line used in plans and notes. */
export function textbookReference(context: LessonContext): string {
  const books = [...context.textbooks, ...context.additionalTextbooks];
  if (!books.length) return "Approved learner's book / curriculum design for the grade (teacher to confirm the exact edition)";
  const pages = context.textbookPages ? `, required page(s): ${context.textbookPages}` : "";
  return `${books.join("; ")}${pages}`;
}

export type LevelProfile = {
  band: "Pre-Primary" | "Lower Primary" | "Upper Primary" | "Junior School" | "Senior School";
  organisation: string;
  languageNote: string;
};

export function levelProfile(level: string, grade: string, pathway?: string): LevelProfile {
  const g = grade.trim().toUpperCase();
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

function lessonNotes(
  input: LessonEngineInput,
  context: LessonContext,
  slot: LessonSlot,
  total: number,
  profile: LevelProfile,
  subject: SubjectProfile,
  showFigure = true,
): string {
  const topic = slot.topic;
  const topicWords = [...new Set(topic.toLowerCase().split(/[^a-z]+/).filter(word => word.length > 3))].slice(0, 4);
  const vocabulary = [...new Set([...topicWords, ...subject.vocabulary])].slice(0, 8);
  const strandIndex = Math.min(Math.max(0, context.strands.length - 1), Math.max(0, Math.floor(context.topics.indexOf(topic) * Math.max(1, context.strands.length) / Math.max(1, context.topics.length))));
  const strandName = context.strands[strandIndex] || "Foundation concepts";
  const subIndex = Math.max(0, context.topics.indexOf(topic)) + 1;
  return `## STRAND ${strandIndex + 1}: ${strandName.toUpperCase()}
### ${strandIndex + 1}.${subIndex} ${titleCase(topic)} — Lesson ${slot.number} of ${total} (Week ${slot.week}, Period ${slot.period})

**Learning area:** ${input.subject} · **Grade:** ${input.grade}${input.pathway ? ` · ${input.pathway} pathway` : ""} · **Term:** ${input.term}  
**Textbook reference:** ${textbookReference(context)}

### Learning outcomes
By the end of this lesson, learners should be able to:
${outcomes(topic, profile.band).map((outcome, index) => `${index + 1}. ${outcome}.`).join("\n")}

### Key vocabulary
${table(["Word / phrase", "Meaning in this lesson", "Use it in a sentence about " + topic.toLowerCase()], vocabulary.map(word => [word, `A key term for explaining ${topic.toLowerCase()} accurately`, `Learners say it, write it, then use “${word}” in their own example.`]))}

### Notes
**Key idea.** ${titleCase(topic)} is learned through a clear example, guided practice and application. Learners should be able to explain not only the answer but also the reason or evidence behind it. Connect the idea to a familiar Kenyan home, school or community example before introducing formal language.

**Main explanation.**
- Identify the important features, parts or steps in ${topic.toLowerCase()} and name them using the key vocabulary.
- Explain each feature in a clear sequence, showing how the parts are connected.
- Distinguish the main idea from examples that look similar but are different.
- Connect the explanation to prior learning and to a practical use in everyday life.

**Look at the picture — coloured diagram${showFigure ? " and photo where relevant" : ""}.**
${showFigure ? visualFiguresMarkdown(input.subject, topic, vocabulary) : `Study the labelled diagram for ${topic.toLowerCase()} from the first lesson on this topic, then cover the labels and name each part from memory.`}

**Worked / contextual example.**
${subject.workedExample(topic).map((step, index) => `${index + 1}. ${step}`).join("\n")}

Ask while working: *What do we notice? What is the first step? Why is that step appropriate? How can we check the result?*

### Learner activity
1. State the key idea of ${topic.toLowerCase()} in your own words.
2. Complete one familiar example with a partner.
3. Apply the idea to a new situation from school, home or the community.
4. Explain the evidence, method or reasoning you used.

### Common misconceptions and correction
${subject.misconceptions(topic).map(item => `- ${item} Correct it with a counter-example, demonstration or guided practice, then ask learners to explain the corrected idea.`).join("\n")}

### Summary box
> **Remember:** ${titleCase(topic)} — meaning: state the key idea in your own words · features/steps: name them in order · example: give one familiar Kenyan example · check: explain how you know your answer or conclusion is correct.
>
> Learners should now be able to describe the concept, recognise a suitable example and use the knowledge in a related task. Refer back to ${textbookReference(context)} for the class textbook treatment.

### Questions and answers — Check for understanding / short assessment
1. Explain ${topic.toLowerCase()} in your own words, using at least two key vocabulary words.
2. State two important features, stages or rules involved.
3. Give one relevant example from everyday life and explain how it demonstrates the concept.
4. Apply the idea to a new question or situation.

**Answer guide for the teacher:** Accept an alternative correct method where it meets the outcome. Look for accurate vocabulary, a logical sequence, observable evidence and increasing independence. Record the exact error or misconception rather than only a score.

### Revision questions (with answer pointers)
1. What is the key idea of ${topic.toLowerCase()}, stated in your own words? *(Pointer: definition plus the main feature — see Key idea and Main explanation above.)*
2. List the features, stages or steps in the correct order. *(Pointer: the numbered sequence in Main explanation; order matters.)*
3. Work through one new example and show every step. *(Pointer: follow the Worked / contextual example, then check the result.)*
4. Which common misconception is most likely here, and how is it corrected? *(Pointer: ${subject.misconceptions(topic)[0]})*
5. How is ${topic.toLowerCase()} used at home, at school or in the community? *(Pointer: one realistic application with evidence, not only an opinion.)*

### Homework / extension
Write one original example, complete one additional question, or observe one real-life case of ${topic.toLowerCase()} and bring a short written or oral report to the next lesson. Provide a school-based alternative where home resources are limited.
`;
}

/**
 * Generate a full set of lesson plans or lesson notes — one per
 * instructional lesson in the selected term schedule, excluding breaks.
 */
export function generateLessonDocument(input: LessonEngineInput): string {
  const isNotes = /lesson notes/i.test(input.docType);
  const context = parseLessonContext(input.additionalInstructions || "", input.subject);
  const profile = levelProfile(input.level, input.grade, input.pathway);
  const subject = subjectProfile(input.subject);
  const duration = Math.max(10, Math.min(240, Number(input.lessonDuration) || 40));
  const frequency = Math.max(1, Math.min(20, Number(input.lessonsPerWeek) || 5));
  const schedule = lessonSchedule(input, context);
  const total = schedule.length;
  const coverage = `\n## Scheme-linked lesson coverage\nThis document contains **${total} separate ${isNotes ? "lesson notes" : "lesson plans"}**, one for each instructional lesson in the scheme: **${boundedWeeks(input.weeks)} weeks × ${frequency} lessons per week**, less the selected interruption weeks. Lesson numbers follow the scheme sequence; break weeks are not assigned normal lessons.\n\n## Visual overview — look, label, remember\n${diagramFigure(input.subject, context.topics[0], subject.vocabulary).markdown}\n\n${table(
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
  const seenTopics = new Set<string>();
  const lessons = schedule
    .map(slot => {
      // One clear coloured figure (plus a real photo where relevant) at
      // the first lesson of each topic/strand section; later lessons on
      // the same topic point back to it for recall practice.
      const firstOfTopic = !seenTopics.has(slot.topic);
      seenTopics.add(slot.topic);
      return isNotes
        ? lessonNotes(input, context, slot, total, profile, subject, firstOfTopic)
        : lessonPlan(input, context, slot, total, duration, profile, subject);
    })
    .join("\n---\n");
  return header(input, context, isNotes, profile) + coverage + "\n" + lessons + "\n\n---\n\n_BY BRITECH · BRITECH EDU RESOURCES_\n";
}

export const isLessonDocumentType = (docType: string) => /lesson plans|lesson notes/i.test(docType);
