/**
 * BRITECH Assessment Engine — deterministic CATs, KNEC-format exam
 * practice papers, marking schemes and past-paper-style practice.
 *
 * Honesty rules:
 * - Every question is original BRITECH practice written in a format
 *   modelled on KNEC papers. Nothing here is an official KNEC past
 *   paper, and no past-paper year, question or answer is reproduced or
 *   invented as if official.
 * - Format figures are subject-appropriate approximations modelled on
 *   published KNEC formats (KPSEA Grade 6: all multiple-choice, no
 *   calculators; KJSEA Grade 9: multiple-choice plus structured
 *   questions). Teachers must check the current KNEC guidelines for
 *   the exact paper structure in the year of assessment.
 * - Senior School papers are labelled "KNEC-format" only; no official
 *   Senior examination name is invented.
 */

import { parseLessonContext, subjectProfile, type LessonEngineInput } from "./lessonEngine";
import { diagramFigure, photoFigure, type VisualFigure } from "./visualLearning";

export type AssessmentKind = "cat" | "exam" | "marking-scheme" | "past-paper-practice";

export type AssessmentQuestion = {
  number: number;
  section: string;
  topic: string;
  skill: string;
  marks: number;
  prompt: string;
  options?: string[];
  expected: string;
  /** Coloured diagram / real photo this question is based on. */
  figure?: VisualFigure;
  figureNumber?: number;
};

export const KNEC_PAPER_CODES: Record<string,string> = {
  "English":"901/1","Kiswahili":"902/1","Mathematics":"903/1","Integrated Science":"905/1",
  "Agriculture & Nutrition":"906/1","Agriculture":"906/1","Pre-Technical Studies":"912/1",
};
export type AssessmentPaper = {
  paperCode: string;
  kind: AssessmentKind;
  title: string;
  formatLabel: string;
  timeLabel: string;
  totalMarks: number;
  instructions: string[];
  questions: AssessmentQuestion[];
  formatNote: string;
};

const clean = (value: string) => value.replace(/\s+/g, " ").trim();
const titleCase = (value: string) => value.replace(/\b\w/g, letter => letter.toUpperCase());
const escapeCell = (value: string) => value.replace(/\|/g, "/").replace(/\n/g, " ");
const table = (headers: string[], rows: string[][]) =>
  [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map(row => `| ${headers.map((_, index) => escapeCell(row[index] ?? "")).join(" | ")} |`),
  ].join("\n");

export function assessmentKindForDocType(docType: string): AssessmentKind | null {
  const value = docType.toLowerCase();
  if (/past paper/.test(value)) return "past-paper-practice";
  if (/marking scheme/.test(value)) return "marking-scheme";
  if (/^cats?$/.test(value.trim()) || /question banks?/.test(value)) return "cat";
  if (/cats?\b|exams?\b/.test(value)) return "exam";
  return null;
}

export const isAssessmentDocumentType = (docType: string) => assessmentKindForDocType(docType) !== null;

function gradeNumber(grade: string): number {
  if (/^pp[12]$/i.test(grade.trim())) return 0;
  const match = grade.match(/(\d{1,2})/);
  return match ? Number(match[1]) : 0;
}

type PaperSpec = {
  formatLabel: string;
  timeLabel: string;
  sections: Array<{ name: string; type: "objective" | "short" | "structured" | "application"; count: number; marksEach?: number; marks?: number[] }>;
  instructions: string[];
  formatNote: string;
};

function paperSpec(input: LessonEngineInput, kind: AssessmentKind): PaperSpec {
  const grade = gradeNumber(input.grade);
  const subject = input.subject.toLowerCase();
  const isCat = kind === "cat";
  if (isCat) {
    return {
      formatLabel: "Class Assessment Test (CAT)",
      timeLabel: grade <= 6 ? "40 minutes" : "1 hour",
      sections: [
        { name: "Section A — Objective questions", type: "objective", count: 10, marksEach: 1 },
        { name: "Section B — Short-answer questions", type: "short", count: 5, marksEach: 2 },
        { name: "Section C — Structured / application questions", type: "structured", count: 2, marksEach: 5 },
      ],
      instructions: ["Answer all questions.", "Write your name, class and date on your answer paper.", "Show working or give evidence where the question asks for it."],
      formatNote: "School CAT format set by BRITECH for classroom assessment; adjust the time and total to your school assessment policy.",
    };
  }
  if (grade === 6 || (grade >= 1 && grade < 6)) {
    // KPSEA (Grade 6) is all multiple-choice with no calculators.
    // Published approximations: English/Kiswahili 30 questions in
    // 1 hour; Mathematics 30 in 1 hour 20 minutes; Integrated Science
    // 50 in 1 hour 40 minutes; Creative Arts and Social Studies 50 in
    // 1 hour 40 minutes. Reporting uses four performance levels.
    let count = 30;
    let timeLabel = "1 hour";
    if (/math/.test(subject)) { count = 30; timeLabel = "1 hour 20 minutes"; }
    else if (/science|technology/.test(subject)) { count = 50; timeLabel = "1 hour 40 minutes"; }
    else if (/creative|social/.test(subject)) { count = 50; timeLabel = "1 hour 40 minutes"; }
    else if (/english|kiswahili/.test(subject)) { count = 30; timeLabel = "1 hour"; }
    return {
      formatLabel: grade === 6 ? "KPSEA-format practice paper (Grade 6)" : "Primary KNEC-format practice paper (KPSEA-style)",
      timeLabel,
      sections: [{ name: "Multiple-choice questions", type: "objective", count, marksEach: 1 }],
      instructions: [
        "Answer all questions.",
        "For each question choose the one correct answer from A, B, C and D.",
        "Calculators are not allowed.",
        "Shade or write the letter of your chosen answer as your teacher directs.",
      ],
      formatNote: "Format modelled on KPSEA: all multiple-choice, no calculators, with question count and time approximated for this learning area. KPSEA reporting uses four performance levels — do not convert this practice score using invented cut-off marks. Check the current KNEC guidelines before use.",
    };
  }
  if (grade >= 7 && grade <= 9) {
    // KJSEA (Grade 9) mixes multiple-choice, short structured and, in
    // some subjects, essay/project work. Approximations: Mathematics
    // 2 hours, Section A 20 marks + Section B 80 marks; several other
    // papers Section A 30 marks + Section B 50 marks in about
    // 2 hours 10 minutes.
    if (/math/.test(subject)) {
      return {
        formatLabel: grade === 9 ? "KJSEA-format practice paper (Grade 9)" : "Junior School KNEC-format practice paper (KJSEA-style)",
        timeLabel: "2 hours",
        sections: [
          { name: "Section A — Multiple-choice questions", type: "objective", count: 20, marksEach: 1 },
          { name: "Section B — Structured questions", type: "structured", count: 8, marksEach: 10 },
        ],
        instructions: ["Answer all questions in Section A and Section B.", "Show all working clearly; marks are awarded for correct method as well as answers.", "Write answers in the spaces provided or on your answer paper as directed."],
        formatNote: "Format modelled on KJSEA Mathematics (Section A multiple-choice 20 marks, Section B structured 80 marks, 2 hours). Check the current KNEC guidelines for calculator rules and the exact structure in the year of assessment.",
      };
    }
    return {
      formatLabel: grade === 9 ? "KJSEA-format practice paper (Grade 9)" : "Junior School KNEC-format practice paper (KJSEA-style)",
      // Verified from 2026 papers: English and Agriculture are 1h40.
      timeLabel: /english|agriculture/.test(subject) ? "1 hour 40 minutes" : "2 hours 10 minutes (approximate — check KNEC timetable)",
      sections: [
        { name: "Section A — Multiple-choice questions", type: "objective", count: 30, marksEach: 1 },
        { name: "Section B — Structured questions", type: "structured", count: 5, marksEach: 10 },
      ],
      instructions: ["Answer all questions in Section A and Section B.", "For Section A choose the one correct answer from A, B, C and D.", "For Section B write clear, well-organised answers and support points with evidence or examples."],
      formatNote: "Format modelled on KJSEA papers that combine Section A multiple-choice (30 marks) with Section B structured questions (50 marks) in about 2 hours 10 minutes; some KJSEA subjects also include essay or project components. Check the current KNEC guidelines before use.",
    };
  }
  if (grade >= 10) {
    return {
      formatLabel: "Senior School KNEC-format practice paper",
      timeLabel: "2 hours 30 minutes",
      sections: [
        { name: "Section A — Objective questions", type: "objective", count: 20, marksEach: 1 },
        { name: "Section B — Structured questions", type: "structured", count: 5, marksEach: 10 },
        { name: "Section C — Application / extended-response questions", type: "application", count: 2, marksEach: 15 },
      ],
      instructions: ["Answer all questions.", "Support extended answers with subject evidence, worked steps or justified evaluation as the question requires.", "Manage your time so that every section is attempted."],
      formatNote: "Senior School paper in KNEC format for practice. This is not an official KNEC paper and no official Senior examination name is claimed; check the current KNEC and school guidance for the exact structure.",
    };
  }
  // Pre-Primary: short, teacher-read practice.
  return {
    formatLabel: "Pre-Primary KNEC-format practice activities",
    timeLabel: "30 minutes (teacher-guided)",
    sections: [
      { name: "Section A — Choose / point / match", type: "objective", count: 10, marksEach: 1 },
      { name: "Section B — Say / show / do", type: "short", count: 5, marksEach: 2 },
    ],
    instructions: ["The teacher reads each item aloud.", "Learners point, match, say or show their answer using concrete materials."],
    formatNote: "Teacher-guided Pre-Primary practice modelled on early-years assessment; observe and record learner responses rather than relying only on a written score.",
  };
}

export function examFormatSummary(input:{level:string;grade:string;subject:string;docType:string}){const kind=assessmentKindForDocType(input.docType)??"exam";const spec=paperSpec(input as LessonEngineInput,kind);const totalMarks=spec.sections.reduce((sum,sec)=>sum+sec.count*(sec.marksEach??0),0);return{formatLabel:spec.formatLabel,timeLabel:spec.timeLabel,totalMarks,sections:spec.sections.map(sec=>`${sec.name}: ${sec.count* (sec.marksEach??0)} marks`).join(" + ")}}
const SKILLS = ["Knowledge and understanding", "Application", "Reasoning and problem solving", "Communication and evidence"] as const;

function objectiveQuestion(topic: string, subject: string, index: number, misconception: string): { prompt: string; options: string[]; expected: string } {
  const templates = [
    {
      prompt: `Which statement best describes ${topic.toLowerCase()}?`,
      options: [
        `It is explained accurately using the key idea, features and vocabulary of ${topic.toLowerCase()}.`,
        `It is only a memorised definition that cannot be recognised in an example.`,
        `It has no connection to everyday life or to other ${subject.toLowerCase()} learning.`,
        `It is correct only when no evidence or example is given.`,
      ],
      expected: "A — the accurate description using the key idea, features and vocabulary.",
    },
    {
      prompt: `A learner is working on ${topic.toLowerCase()}. Which action shows the best understanding?`,
      options: [
        "Copying an answer without being able to explain it.",
        `Applying ${topic.toLowerCase()} to a new example and explaining the method or evidence used.`,
        "Skipping every step that looks difficult.",
        "Giving an opinion with no example or evidence.",
      ],
      expected: "B — applying the idea to a new example with an explained method or evidence.",
    },
    {
      prompt: `Which of the following is a common error to avoid in ${topic.toLowerCase()}?`,
      options: [
        "Checking the answer or evidence before finishing.",
        "Using the correct subject vocabulary.",
        clean(misconception),
        "Giving a relevant Kenyan example.",
      ],
      expected: "C — the stated common error; the other options are good practice.",
    },
    {
      prompt: `Which example would a teacher most likely use to introduce ${topic.toLowerCase()}?`,
      options: [
        "An unrelated example with no link to the topic.",
        "Only a list of words to memorise with no explanation.",
        "A question that has no possible answer.",
        `A familiar home, school or community example that clearly shows ${topic.toLowerCase()}.`,
      ],
      expected: "D — a familiar, clearly linked contextual example.",
    },
  ];
  return templates[index % templates.length];
}

function writtenQuestion(type: "short" | "structured" | "application", topic: string, subject: string, index: number, marks: number, vocabulary: string[]): { prompt: string; expected: string } {
  const word = vocabulary[index % Math.max(1, vocabulary.length)] || "key idea";
  if (type === "short") {
    const prompts = [
      `Define ${topic.toLowerCase()} and give one relevant example. (${marks} marks)`,
      `State two important features, stages or rules involved in ${topic.toLowerCase()}. (${marks} marks)`,
      `Explain how the term “${word}” is used when learning about ${topic.toLowerCase()}. (${marks} marks)`,
      `Give one way ${topic.toLowerCase()} is used at home, at school or in the community, and explain its importance. (${marks} marks)`,
    ];
    return {
      prompt: prompts[index % prompts.length],
      expected: `Award 1 mark for each accurate, relevant point up to ${marks}: a correct definition/feature using subject vocabulary, plus a suitable example or explanation. Accept equivalent correct wording.`,
    };
  }
  if (type === "application") {
    return {
      prompt: `A school or community group faces a real-life situation involving ${topic.toLowerCase()}. Analyse the situation, propose a suitable solution or course of action using ${subject.toLowerCase()} knowledge, and justify your proposal with evidence. (${marks} marks)`,
      expected: `Award marks for: accurate analysis of the situation (up to ${Math.ceil(marks / 3)}), a workable solution that correctly applies ${topic.toLowerCase()} (up to ${Math.ceil(marks / 3)}), and justified evaluation using evidence, including a limitation or improvement (remaining marks). Credit any well-supported alternative solution.`,
    };
  }
  const prompts = [
    `Explain ${topic.toLowerCase()} in detail. In your answer: (a) state the key idea; (b) describe the main features, stages or steps in order; (c) give a worked or contextual example; and (d) state one common error and how to avoid it. (${marks} marks)`,
    `A learner says they do not understand ${topic.toLowerCase()}. Write a structured explanation that would help them: define the key terms, show the process or reasoning step by step, apply it to a familiar Kenyan example, and end with a check question and its answer. (${marks} marks)`,
    `Discuss the importance of ${topic.toLowerCase()} in ${subject.toLowerCase()} and in everyday life. Support every point with an example or evidence, and conclude with one way learners can improve their mastery of the topic. (${marks} marks)`,
  ];
  return {
    prompt: prompts[index % prompts.length],
    expected: `Award marks across the parts up to ${marks}: accurate key idea/definition, correctly sequenced features or steps, a relevant worked/contextual example, and a valid error, application or conclusion. Accept equivalent correct methods and examples; do not penalise a learner twice for the same error carried forward.`,
  };
}

/**
 * Turn one or two questions into figure-based questions: learners must
 * observe, label and interpret a clear coloured diagram (and a real
 * photograph where one is relevant). Marks and sections are unchanged;
 * the marking scheme answers reference the figure labels.
 */
function attachFigureQuestions(questions: AssessmentQuestion[], input: LessonEngineInput, vocabulary: string[]): void {
  if (!questions.length) return;
  const writtenIndex = questions.findIndex(q => !q.options?.length);
  const diagramIndex = writtenIndex >= 0 ? writtenIndex : Math.min(2, questions.length - 1);
  // Choose both targets first, then number figures in the order
  // learners meet them, so captions ("Figure 1:", "Figure 2 (photo):")
  // always match the question text and the blueprint topic is the
  // exact topic each figure was generated for.
  const targets: Array<{ index: number; kind: "diagram" | "photo" }> = [{ index: diagramIndex, kind: "diagram" }];
  for (let i = 0; i < questions.length; i++) {
    if (i === diagramIndex) continue;
    if (photoFigure(input.subject, questions[i].topic)) { targets.push({ index: i, kind: "photo" }); break; }
  }
  targets.sort((a, b) => questions[a.index].number - questions[b.index].number);
  targets.forEach((target, order) => {
    const q = questions[target.index];
    const figureNumber = order + 1;
    const figure = target.kind === "diagram"
      ? diagramFigure(input.subject, q.topic, vocabulary, { figureNumber })
      : photoFigure(input.subject, q.topic, { figureNumber })!;
    q.figure = figure;
    q.figureNumber = figureNumber;
    const labels = figure.labels.join("; ");
    if (q.options?.length) {
      const correct = `The figure is labelled: ${labels}.`;
      const distractors = [
        "The figure has no labels, so nothing can be identified from it.",
        `The labels in the figure are in the reverse order: ${[...figure.labels].reverse().join("; ")}.`,
        "The figure is only decoration and gives no information for the question.",
      ];
      const options = [correct, ...distractors];
      const rotate = q.number % options.length;
      q.options = [...options.slice(rotate), ...options.slice(0, rotate)];
      q.prompt = `Study Figure ${figureNumber} (${figure.title}) on ${q.topic.toLowerCase()}. Which statement correctly describes the labelled parts shown in Figure ${figureNumber}?`;
      q.expected = `${"ABCD"[q.options.indexOf(correct)]} — Figure ${figureNumber} labels: ${labels}. ${figure.memoryHook}`;
    } else {
      const observe = figure.kind === "photo" ? "observe the photograph carefully" : "study the labelled diagram carefully";
      q.prompt = `Study Figure ${figureNumber} (${figure.title}) and ${observe}. (a) Identify two labelled parts or features shown in Figure ${figureNumber}. (b) Explain how they are connected in ${q.topic.toLowerCase()}. (c) Give one example from home, school or the community that shows the same idea. (${q.marks} marks)`;
      q.expected = `Figure ${figureNumber} labels: ${labels}. Award marks for: two correctly identified labelled parts/features from Figure ${figureNumber} (for example ${figure.labels.slice(0, 2).join(" and ")}), a correct explanation of how they are connected in ${q.topic.toLowerCase()}, and one relevant everyday example. Memory hook: ${figure.memoryHook} Accept equivalent correct wording; a learner who names different correct labels from the figure still earns the identification marks.`;
    }
  });
}

export function buildAssessmentPaper(input: LessonEngineInput, kind: AssessmentKind): AssessmentPaper {
  const context = parseLessonContext(input.additionalInstructions || "", input.subject);
  const profile = subjectProfile(input.subject);
  const spec = paperSpec(input, kind);
  const topics = context.topics.length ? context.topics : [`${input.subject} concepts and applications`];
  const questions: AssessmentQuestion[] = [];
  let number = 0;
  for (const section of spec.sections) {
    for (let i = 0; i < section.count; i++) {
      number += 1;
      const topic = topics[(number - 1) % topics.length];
      const skill = SKILLS[(number - 1) % SKILLS.length];
      const marks = section.marks?.[i] ?? section.marksEach ?? 1;
      const seenPrompts = new Set(questions.map(q => q.prompt));
      if (section.type === "objective") {
        let q = objectiveQuestion(topic, input.subject, number - 1, profile.misconceptions(topic)[0]);
        for (let attempt = 1; seenPrompts.has(q.prompt) && attempt <= 12; attempt++)
          q = objectiveQuestion(topic, input.subject, number - 1 + attempt * 7, profile.misconceptions(topic)[attempt % Math.max(1, profile.misconceptions(topic).length)]);
        if (seenPrompts.has(q.prompt)) q = { ...q, prompt: `${q.prompt} (Focus: ${skill.toLowerCase()} in ${topic.toLowerCase()}.)` };
        questions.push({ number, section: section.name, topic, skill, marks, prompt: q.prompt, options: q.options, expected: q.expected });
      } else {
        let q = writtenQuestion(section.type, topic, input.subject, number - 1, marks, profile.vocabulary);
        for (let attempt = 1; seenPrompts.has(q.prompt) && attempt <= 12; attempt++)
          q = writtenQuestion(section.type, topic, input.subject, number - 1 + attempt * 7, marks, profile.vocabulary);
        if (seenPrompts.has(q.prompt)) q = { ...q, prompt: `${q.prompt} Give a different example from your school or community.` };
        questions.push({ number, section: section.name, topic, skill, marks, prompt: q.prompt, expected: q.expected });
      }
    }
  }
  attachFigureQuestions(questions, input, profile.vocabulary);
  // Final dedupe: figure questions can overwrite prompts into duplicates.
  const finalSeen = new Set<string>();
  for (const q of questions) {
    if (finalSeen.has(q.prompt)) q.prompt = `${q.prompt} (Question ${q.number}: focus on ${q.skill.toLowerCase()}.)`;
    finalSeen.add(q.prompt);
  }
  const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);
  const title = kind === "cat"
    ? `${input.docType}: ${input.grade} ${input.subject} — Class Assessment Test (CAT)`
    : kind === "marking-scheme"
      ? `${input.docType}: ${input.grade} ${input.subject}`
      : `${input.docType}: ${input.grade} ${input.subject} — ${spec.formatLabel}`;
  return { paperCode: gradeNumber(input.grade) === 9 ? (KNEC_PAPER_CODES[input.subject] ?? "—") : "—", kind, title, formatLabel: spec.formatLabel, timeLabel: spec.timeLabel, totalMarks, instructions: spec.instructions, questions, formatNote: spec.formatNote };
}

function blueprint(paper: AssessmentPaper): string {
  const byKey = new Map<string, { topic: string; skill: string; questions: number; marks: number }>();
  for (const q of paper.questions) {
    const key = `${q.topic}|${q.skill}`;
    const row = byKey.get(key) ?? { topic: q.topic, skill: q.skill, questions: 0, marks: 0 };
    row.questions += 1;
    row.marks += q.marks;
    byKey.set(key, row);
  }
  const rows = [...byKey.values()].map(row => [row.topic, row.skill, String(row.questions), String(row.marks)]);
  rows.push(["TOTAL", "", String(paper.questions.length), String(paper.totalMarks)]);
  const figureLines = paper.questions
    .filter(q => q.figure)
    .map(q => `- Figure ${q.figureNumber} (Question ${q.number}): ${q.topic} — ${q.figure!.title}.`);
  return [table(["Topic / sub-strand", "Skill assessed", "Questions", "Marks"], rows), ...figureLines].join("\n");
}

function markingScheme(paper: AssessmentPaper): string {
  const objective = paper.questions.filter(q => q.options?.length);
  const written = paper.questions.filter(q => !q.options?.length);
  const keyRows: string[][] = [];
  for (let i = 0; i < objective.length; i += 2) {
    const a = objective[i]; const b = objective[i + 1];
    const letter = (q?: AssessmentQuestion) => q ? (q.expected.match(/^[A-D]/)?.[0] ?? "—") : "";
    keyRows.push([a ? String(a.number) : "", letter(a), b ? String(b.number) : "", letter(b)]);
  }
  const rows = written.map(q => [String(q.number), q.topic, q.expected, String(q.marks)]);
  return [
    "## MARKING SCHEME — BY BRITECH",
    "",
    "Marking scheme — accept equivalent correct answers as guided below.",
    "",
    "Accept equivalent correct answers, methods and examples where the learning outcome allows them. Award method marks for correct working or reasoning even if the final answer is wrong, and do not penalise the same error twice when it is carried forward. For multiple-choice items award the mark only for the stated correct option.",
    "",
    ...(objective.length ? ["### Section A — Answer key", "", table(["No.", "Answer", "No.", "Answer"], keyRows), ""] : []),
    ...objective.filter(q => q.figure).map(q => `- Question ${q.number} is based on Figure ${q.figureNumber} (${q.figure!.title}). Figure ${q.figureNumber} labels: ${q.figure!.labels.join("; ")}. ${q.figure!.memoryHook}`),
    ...(written.length ? ["### Section B — Marking points", "", table(["No.", "Topic / sub-strand", "Expected answer / marking guidance", "Marks"], rows), ""] : []),
    "",
    `**Total: ${paper.totalMarks} marks.** Moderate a sample of scripts with another teacher where possible, record common errors by topic, and reteach the weakest blueprint areas before the next assessment.`,
  ].join("\n");
}

function paperBody(paper: AssessmentPaper): string {
  const sections = [...new Set(paper.questions.map(q => q.section))];
  return sections.map(section => {
    const items = paper.questions.filter(q => q.section === section).map(q => {
      const options = q.options ? "\n" + q.options.map((option, index) => `   ${"ABCD"[index]}. ${option}`).join("\n") : "";
      const figure = q.figure ? `${q.figure.markdown}\n\n` : "";
      const marks = /\(\d+ marks?\)\s*$/.test(q.prompt.trim()) ? "" : ` (${q.marks} mark${q.marks===1?"":"s"})`;
      const answerLines = q.options ? "" : "\n" + Array.from({length: Math.min(10, Math.max(2, Math.ceil(q.marks/2)))}, () => "________________________________________________________________________").join("\n");
      return `${figure}${q.number}. ${q.prompt}${marks}${options}${answerLines}`;
    });
    const sectionMarks = paper.questions.filter(q => q.section === section).reduce((sum, q) => sum + q.marks, 0);
    return `## ${section} (${sectionMarks} marks)\n\n${items.join("\n\n")}`;
  }).join("\n\n");
}

const HONESTY_LABEL = "> **BRITECH KNEC-format practice paper — not an official KNEC past paper.** All questions are original BRITECH practice written in a format modelled on KNEC papers. No official KNEC question, year or answer is reproduced.";

/**
 * Generate a CAT, KNEC-format exam practice paper, marking scheme or
 * past-paper-style practice document (with marking scheme included,
 * except that a marking-scheme document leads with the scheme itself).
 */
export function generateAssessmentDocument(input: LessonEngineInput): string {
  const kind = assessmentKindForDocType(input.docType) ?? "exam";
  const paper = buildAssessmentPaper(input, kind);
  const context = parseLessonContext(input.additionalInstructions || "", input.subject);
  const examName = /KPSEA/.test(paper.formatLabel) ? "KENYA PRIMARY SCHOOL EDUCATION ASSESSMENT (KPSEA)"
    : /KJSEA/.test(paper.formatLabel) ? "KENYA JUNIOR SCHOOL EDUCATION ASSESSMENT (KJSEA)"
    : kind === "cat" ? "CLASS ASSESSMENT TEST (CAT)" : "KNEC-FORMAT EXAMINATION PRACTICE";
  const header = [
    `# ${examName} — BY BRITECH`,
    `## ${paper.paperCode !== "—" ? paper.paperCode + " " : ""}${input.subject.toUpperCase()}`,
    `### ${input.grade.toUpperCase()} · ${input.term.toUpperCase()} ${context.academicYear}`,
    `#### ${paper.formatLabel}`,
    "",
    HONESTY_LABEL,
    "",
    `**Candidate's Name:** ________________________________________  **Index No.:** ____________________`,
    "",
    `**School:** ${input.school && !/^your school$/i.test(input.school.trim()) ? input.school : "________________________________________"}  **Date:** ____________________`,
    "",
    `Paper code: ${paper.paperCode}   Time: ${paper.timeLabel}   Total marks: ${paper.totalMarks}`,
    "",
    "## INSTRUCTIONS TO CANDIDATES",
    ...paper.instructions.map((item, index) => `${index + 1}. ${item}`),
    `${paper.instructions.length + 1}. Write your answers in the spaces provided. The number of marks is given in brackets at the end of each question.`,
    `${paper.instructions.length + 2}. This paper consists of printed pages. Check that all pages are printed as indicated and that no questions are missing.`,
    "",
    `_${paper.formatNote}_`,
  ].join("\n");
  const teacherAppendix = ["## Assessment blueprint (teacher copy)", "", blueprint(paper)].join("\n");

  if (kind === "marking-scheme") {
    const stems = paper.questions.map(q => [String(q.number), q.section, q.topic, clean(q.prompt).slice(0, 140), String(q.marks)]);
    return [
      header,
      "",
      "## Questions covered by this marking scheme",
      "",
      table(["No.", "Section", "Topic / sub-strand", "Question (summary)", "Marks"], stems),
      "", teacherAppendix, "",
      markingScheme(paper),
      "",
      "---",
      "",
      "_BY BRITECH · BRITECH EDU RESOURCES_",
      "",
    ].join("\n");
  }

  const revision = kind === "past-paper-practice"
    ? [
        "",
        "## How to use this past-paper-style practice",
        "",
        "- Sit the paper under timed, exam-like conditions without notes first.",
        "- Mark it strictly with the marking scheme below, then record marks lost by blueprint topic and skill.",
        "- Revise the weakest topics using your class notes and textbook, then re-attempt only the questions you missed after at least one day.",
        "- For official KNEC past papers and current paper formats, use KNEC's official channels; this BRITECH paper is original practice in a modelled format, not an official paper.",
      ].join("\n")
    : "";

  return [header, "", paperBody(paper), "", "**END OF PAPER**", revision, "", "---", "", teacherAppendix, "", markingScheme(paper), "", "---", "", "_BY BRITECH · BRITECH EDU RESOURCES_", ""].join("\n");
}
