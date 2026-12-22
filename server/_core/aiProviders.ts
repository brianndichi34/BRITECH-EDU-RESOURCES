import { z } from "zod";
import { recordDiagnostic } from "./diagnostics";
import { generateAutomaticScheme } from "./automaticSchemeEngine";
import { generateLessonDocument, isLessonDocumentType } from "@shared/lessonEngine";
import { generateAssessmentDocument, isAssessmentDocumentType } from "@shared/assessmentEngine";
import { showTextbookPagesFromInstructions } from "../../shared/schemeContent";
import { AI_PROVIDER_CATALOG, BRITECH_ENGINES, GENERATION_MODES, generationModeLabel, generationModePlan, normalizeAiPolishSettings, resolveGenerationMode, scoreAiGenerated, scoreAiPolish, type GenerationMode } from "../../shared/aiPolish";

const inputSchema = z.object({
  level: z.string().min(1).max(50), grade: z.string().min(1).max(30),
  pathway: z.string().max(60).optional(), subject: z.string().min(1).max(120),
  docType: z.string().min(1).max(100), term: z.string().min(1).max(30),
  weeks: z.coerce.number().int().min(1).max(52), teacher: z.string().max(120).optional(),
  school: z.string().max(160).optional(), additionalInstructions: z.string().max(20000).optional(),
  generationMode: z.enum(["default", "ai-only", "engines-only", "both"]).optional(),
});
export type TeachingDocumentInput = z.infer<typeof inputSchema>;

const guidance: Record<string,string> = {
  "Schemes of Work": "Create a professional week-by-week AND lesson-by-lesson CBE scheme. Use exactly these ten columns in this order: WK; LSN; STRAND; SUB-STRAND; OBJECTIVES; ACTIVITIES; KEY INQUIRY Q.; Learning Resources; ASSESSMENT; REMARKS. Integrate relevant competencies, PCIs and values naturally in lesson activities instead of adding extra table columns. Distribute all stated curriculum scope across the actual teaching weeks and lessons, not one generic row per week. Include term particulars, lesson allocation, school calendar/breaks, curriculum coverage summary and inclusion/differentiation. Keep every REMARKS cell completely blank for the teacher to complete after teaching.",
  "Lesson Plans": "Create a complete Kenya CBE lesson plan for the selected level (Pre-Primary, Primary, Junior or Senior School pathway): lesson details, strand/sub-strand, specific learning outcomes, key inquiry question, core competencies, values and PCIs, success criteria, learning resources including the exact selected textbook and its required page(s) where supplied (never invent pages), introduction, timed lesson development, application, conclusion, differentiation/inclusion, assessment for/as learning, and teacher reflection.",
  "Lesson Notes": "Create complete STUDENT notes learners can read and copy into exercise books, like printed Agriculture notes: COMPLETE NOTES — BY BRITECH cover (grade, learning area, term/year), STRANDS COVERED checklist, STRAND 1 / 1.1 numbered headings, Meaning/Definition, short copyable bullet points in student language with Kenyan examples, key vocabulary table, worked example, coloured diagram/photo figure with caption and Remember hook, Check yourself questions with answers after them, Assignment at the end of each strand, then Revision questions with answers and a Glossary. One section per sub-strand for all selected term content; never repeat a block per lesson. No teacher-only sections: no learning outcomes, competencies, values/PCIs, organisation of learning, teacher activities, assessment approaches, timing/roll/teacher header. Cite the exact selected textbook and required page(s) where supplied; never invent textbook pages."
};
const annualCoverageGuidance = `
AUTOMATIC THREE-TERM CURRICULUM PLANNING AND STRAND SELECTION:
- Establish the complete curriculum scope for the exact grade and learning area from the current KICD curriculum design. Use actual strand names, sub-strands, specific learning outcomes and suggested learning experiences; never invent or rename official strands.
- If the teacher has not selected strands/sub-strands, automatically select appropriate strands and sub-strands from that official design. Do not output "teacher to select", generic curriculum placeholders, or an arbitrary single strand.
- Plan the academic year as Term 1, Term 2 and Term 3 before preparing the requested term. Spread the expected curriculum content across all three terms so required strands and learning outcomes are covered by year end without unnecessary repetition.
- Allocate content by teaching workload, not equal heading counts: consider the number and complexity of specific learning outcomes, breadth of each sub-strand, practical/investigation time, prerequisite skills, assessment evidence and depth of learner practice. Give demanding sub-strands more lessons and concise/familiar sub-strands fewer.
- Respect actual instructional capacity: use supplied teaching weeks, lessons per week, lesson duration, school calendar, holidays, mid-term breaks and examination weeks. Exclude interruptions from teaching capacity. If term lengths for all three terms are supplied, use them; if not, make a provisional balanced annual allocation and clearly limit the generated scheme to the requested term. Never invent dates or claim an assumed calendar is official.
- Sequence learning from foundations and concrete experiences to guided application, complex problem-solving/investigation, independent performance and consolidation. Observe prerequisites and grade-to-grade progression in the KICD design.
- Within the requested term, distribute lesson slots proportionally to sub-strand workload. Do not squeeze every outcome into one lesson, repeat a sub-strand without progression, or leave required content unallocated. If the available lessons cannot cover the scope, flag the shortfall and prioritize required outcomes transparently.
- Keep term boundaries meaningful: do not pull later-term content forward to fill empty weeks, and do not repeat completed earlier-term content except for brief prerequisite retrieval or planned revision.
- For annual plans, show a concise three-term coverage overview and workload rationale before the detailed scheme. For a single-term scheme, include only a short note showing how this term fits the annual sequence; do not add extra table columns.
- Explicit teacher selections take precedence, but check their workload against available lessons and retain the correct official parent-strand mapping. `;
const grade8IntegersOutcomes = [
  "a) identify integers in different situations",
  "b) represent integers on a number line in different situations",
  "c) carry out operations of addition and subtraction of integers on the number line in real-life situations",
  "d) use IT or print resources for learning more on integers and for skills development",
  "e) reflect on use of integers in real-life situations",
];
const grade8IntegersFocus = `
OFFICIAL KICD CURRICULUM ANCHOR — apply only when the selected context is Grade 8 Mathematics, Strand 1.0 Numbers, Sub-strand 1.1 Integers:
Use these specific learning outcomes as the exact curriculum-level outcomes (retain their meaning and letter labels):
${grade8IntegersOutcomes.map(outcome => "- " + outcome).join("\\n")}
Do not replace these official outcomes with invented outcomes or add multiplication/division of integers as if they were part of this sub-strand. In the weekly scheme, select the relevant official outcome(s) for each lesson. You may add a clearly labelled "lesson focus / success criteria" underneath to make the outcome teachable and observable, but do not rewrite that focus as an official KICD outcome. Spread the six suggested lessons for this sub-strand sensibly across identification, number-line representation, addition, subtraction, real-life application, and use of learning resources/reflection. Do not force every outcome into every lesson.
`;

/* Scheme-specific refinements: fifteen practical improvements */
const schemeRefinements = `
Apply these 15 scheme improvements where relevant:
1. Map every week and lesson to the correct strand, sub-strand and curriculum outcome; avoid unrelated topics.
2. Keep official KICD outcomes distinct from teacher-written lesson focus and success criteria.
3. Break broad outcomes into achievable lesson-sized intentions without changing their official meaning.
4. Sequence learning from prior knowledge and concrete experiences to visual models, guided practice and independent application.
5. Allocate lesson numbers and time realistically using the teacher's actual timetable and term length.
6. State what the teacher will prepare/do and what learners will actually do; avoid vague phrases such as "learners will understand".
7. Use familiar Kenyan contexts such as temperatures, building floors, sea level, sports scores and account balances where appropriate.
8. For integers, use a clear zero reference point and explain what positive and negative values represent in each context.
9. Include practical number-line work using floor lines, chalk markings, number cards, counters or a floor number line.
10. For addition and subtraction, describe movement on the number line and require learners to explain the direction and result.
11. Include a gradual progression from identifying and ordering integers to representing, adding, subtracting and solving contextual problems.
12. Provide accessible alternatives and differentiated support, including tactile or verbal descriptions, large-print/high-contrast materials and peer support where appropriate.
13. Add a short check for understanding in every lesson, with questions or tasks directly linked to that lesson's outcome.
14. Anticipate common errors such as confusing the sign with the operation, misplacing zero, reversing number-line direction and mishandling subtraction; include a practical correction.
15. Make assessment evidence specific and observable, connect competencies/values/PCIs naturally to activities, list only lesson-specific aids, and leave every Teacher Remarks cell completely blank for the teacher.
Write in natural, varied Kenyan teacher language: concise, warm and practical. Avoid repetitive AI-style introductions, inflated claims, generic filler, robotic phrases, and identical activity wording across rows. Vary realistic classroom tasks and use direct, ordinary teacher language while keeping the scheme professional.
`;
function buildPrompt(i: TeachingDocumentInput) {
  const showTextbookPages = showTextbookPagesFromInstructions(i.additionalInstructions || "");
  const isGrade8Integers = i.grade === "Grade 8" && i.subject.trim().toLowerCase() === "mathematics" && /integers/i.test(i.additionalInstructions || "");
  return `Generate a classroom-ready ${i.docType} for BRITECH EDU RESOURCES, aligned to Kenya's current Competency-Based Education (CBE) implementation and CBC curriculum designs.
Context: Curriculum section ${i.level}; Grade ${i.grade}; Pathway ${i.pathway || "Not applicable"}; Learning area ${i.subject}; Term ${i.term}; Teaching weeks ${i.weeks}; School ${i.school || "Not provided"}; Teacher ${i.teacher || "Not provided"}; Additional instructions and teacher-selected curriculum scope: ${i.additionalInstructions || "None"}.
Official curriculum reference: KICD Junior School curriculum design library for Grades 7–9: https://kicd.ac.ke/cbc-materials/curriculum-designs/junior-school-designs/
Assessment reference: KNEC official website and current CBE/KJSEA assessment guidance: https://knec.ac.ke/
Requirements: ${guidance[i.docType] ?? `Create a professional ${i.docType} suitable for a Kenyan teacher.`}
${showTextbookPages ? "" : "TEXTBOOK PAGES OFF: The teacher turned automatic reference textbook pages off. Do not include any textbook page numbers anywhere in this document (no pp., p. or page references). List selected textbook titles and lesson materials only, and do not ask for or require a page. This overrides any instruction above to cite pages."}
${/scheme|annual teaching plan/i.test(i.docType) ? annualCoverageGuidance : ""}
${isGrade8Integers ? grade8IntegersFocus : ""}
Quality standard — apply all relevant items to this document:
1. Correct document type and professional title page.
2. Correct grade, learning area, level, term, school and teacher details.
3. Clear purpose and measurable learning outcomes.
4. Accurate, age-appropriate subject explanations and terminology.
5. A logical progression from prior learning to new learning and application.
6. Practical learner-centred activities, not teacher-talk-only suggestions.
7. Clear teacher actions and learner actions.
8. Relevant key inquiry questions.
9. Competencies integrated into the actual activities.
10. Relevant PCIs and values integrated naturally, not copied as decoration.
11. Kenyan/local examples and locally available learning resources.
12. Inclusive adaptations for learners with different needs and abilities.
13. Formative assessment methods linked to the stated outcomes.
14. Observable assessment evidence, success criteria or a usable rubric.
15. Differentiated support and extension activities.
16. Common misconceptions, safety notes or subject-specific cautions where relevant.
17. Realistic time allocation and sequence where the document is lesson-based.
18. Teacher remarks, reflection, feedback and actionable follow-up where relevant.
19. Clean, editable, print-friendly formatting with no invented dates, textbook pages, official quotations or unsupported KICD claims.\n20. In a scheme, make the Learning Resources cell concrete and lesson-specific for every teaching lesson: list the exact textbook and verified printed pages where available, plus specific equipment, charts, diagrams, specimens, worksheets or exercise books actually needed. Use short comma-separated resource names only; do not put instructions, explanations, metadata or filler in that cell. Leave it blank only for a break/interruption row. Match textbook pages only to supplied contents/index entries for the exact selected book and edition; never guess a page number.
Before returning, review the document for missing sections, contradictions, repeated filler, empty placeholders and mismatch with the selected grade/subject. Correct those issues and return the complete resource only.
For Grades 7–9, use learning-area naming and grade availability shown in the current KICD Junior School library. For schemes, allocate each teaching week and lesson using the teacher's stated lesson count, term duration, all selected strands and topics/sub-strands, and additional curriculum scope. Distribute selected topics in the order supplied and continue through the teacher's requested final topic. Use the official curriculum outcomes supplied in the prompt when they match the selected grade, learning area and sub-strand. Do not insert a generic warning or verification placeholder in the finished scheme. If an outcome is not available in the supplied curriculum context, write a clearly labelled teacher-developed lesson focus rather than presenting it as an official KICD quotation.
Include practical learner-centred experiences, key inquiry questions, core competencies, PCIs, values, relevant Community Service Learning where appropriate, locally available resources, inclusive adaptations/differentiation, assessment methods and evidence, feedback, teacher reflection and follow-up. For a Grade 8 Mathematics Integers scheme, also apply the 15 scheme improvements below:\n${isGrade8Integers ? schemeRefinements : "Use the same practical, specific and natural writing principles for the selected learning area."} Show lesson allocation and dates as supplied; do not invent school calendar dates. Use professional Kenyan English, structured Markdown headings and readable tables. For schemes, use exactly these ten columns in this order: WK, LSN, STRAND, SUB-STRAND, OBJECTIVES, ACTIVITIES, KEY INQUIRY Q., Learning Resources, ASSESSMENT, REMARKS. Do not add extra columns. Keep every REMARKS cell empty; do not write sample remarks, instructions, reflection prompts or placeholders in it. The Learning Resources cell must contain concrete details for every teaching lesson: the specific textbook title and verified page reference where available, plus the exact equipment, charts, diagrams, specimens, worksheets or exercise books required for that lesson. Use short comma-separated item names; remove generic suggestions, explanations, sentences, teacher preparation instructions, comments and placeholders. Never leave a teaching-lesson Learning Resources cell empty. Never guess textbook titles or page numbers. Integrate competencies, PCIs and values naturally in the ACTIVITIES cell rather than adding columns. Keep all cells concise for A4 landscape printing. Return only document content with a clear cover heading, planning summary and weekly/lesson table.`;
}
type Provider = { name:string; key:string; url:string; model:string; kind:"openai"|"gemini"; note:string; keyEnv:string };
function providerUrl(name: string): string {
  switch (name) {
    case "Google Gemini": return "https://generativelanguage.googleapis.com/v1beta/models";
    case "Muse AI": return (process.env.MUSE_BASE_URL || "").trim().replace(/\/$/, "") + (process.env.MUSE_BASE_URL?.includes("/chat/completions") ? "" : "/chat/completions");
    case "Groq": return "https://api.groq.com/openai/v1/chat/completions";
    case "DeepSeek": return "https://api.deepseek.com/chat/completions";
    case "Mistral": return "https://api.mistral.ai/v1/chat/completions";
    case "Cohere": return "https://api.cohere.com/compatibility/v1/chat/completions";
    case "Together": return "https://api.together.xyz/v1/chat/completions";
    case "Cerebras": return "https://api.cerebras.ai/v1/chat/completions";
    case "SambaNova": return "https://api.sambanova.ai/v1/chat/completions";
    case "OpenRouter": return "https://openrouter.ai/api/v1/chat/completions";
    case "Hugging Face": return "https://router.huggingface.co/v1/chat/completions";
    default: return "";
  }
}
function allProviders(): Provider[] {
  return AI_PROVIDER_CATALOG.map(info => ({
    name: info.name, key: info.keyEnv, keyEnv: info.keyEnv, note: info.note,
    url: providerUrl(info.name),
    model: process.env[info.modelEnv] || info.defaultModel,
    kind: info.name === "Google Gemini" ? "gemini" as const : "openai" as const,
  }));
}
const providers = allProviders();
function isConfigured(p: Provider): boolean {
  if (!process.env[p.key]?.trim()) return false;
  if (p.name === "Muse AI") return Boolean(process.env.MUSE_BASE_URL?.trim() && process.env.MUSE_MODEL?.trim());
  return Boolean(p.url);
}
const configured = () => allProviders().filter(isConfigured);
export function getAIProviderStatus(settingsInput?: unknown) {
  const settings = normalizeAiPolishSettings(settingsInput);
  const all = allProviders();
  const ready = configured();
  const chosen = settings.polishProvider !== "auto" ? ready.find(p => p.name === settings.polishProvider) : ready[0];
  return {
    // BRITECH engines are PRIMARY; AI is backup polish only.
    provider: "BRITECH Generator Engines (primary)",
    primaryEngine: "BRITECH Generator Engines",
    engines: BRITECH_ENGINES,
    polishProvider: settings.polishMode === "all" ? `All AI at same time (${ready.length} configured)` : (chosen?.name ?? "None configured"),
    polishEnabled: settings.polishEnabled,
    generationMode: settings.generationMode,
    generationModeLabel: generationModeLabel(settings.generationMode),
    generationModes: GENERATION_MODES,
    availableCount: ready.length,
    availableProviderNames: ready.map(p => p.name),
    polishMode: settings.polishMode,
    parallelEnabled: settings.polishMode === "all",
    parallelCount: settings.polishMode === "all" ? Math.min(ready.length, settings.concurrencyCap) : (ready.length ? 1 : 0),
    concurrencyCap: settings.concurrencyCap,
    parallelTimeoutMs: settings.parallelTimeoutMs,
    lastPolishRun,
    configured: true,
    availableProviders: [...ready.map(p=>p.name), "Built-in free document generator"],
    providers: all.map(p => ({ name: p.name, configured: isConfigured(p), keyEnv: p.keyEnv, model: p.model, note: p.note, role: "AI backup — polish/perfect only" })),
    configuredCount: ready.length,
    totalProviders: all.length,
    fallbackEnabled: settings.fallbackEnabled,
    localFallback: true,
  };
}
async function callProvider(p: Provider, prompt: string, timeoutMs = 25_000): Promise<string> {
  const key = process.env[p.key]!.trim();
  const signal = AbortSignal.timeout(timeoutMs);
  let response: Response;
  if (p.kind === "gemini") {
    response = await fetch(`${p.url}/${p.model}:generateContent?key=${encodeURIComponent(key)}`, {
      method:"POST", headers:{"Content-Type":"application/json"}, signal,
      body:JSON.stringify({systemInstruction:{parts:[{text:"You are a careful Kenyan CBE teaching-document assistant. Curriculum accuracy is more important than filling gaps."}]},contents:[{role:"user",parts:[{text:prompt}]}],generationConfig:{temperature:0.35,maxOutputTokens:6000}})
    });
  } else {
    response = await fetch(p.url,{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json",...(p.name==="OpenRouter"?{"HTTP-Referer":"https://britech-edu-resources.vercel.app","X-Title":"BRITECH EDU RESOURCES"}:{})},signal,
      body:JSON.stringify({model:p.model,temperature:0.35,max_tokens:6000,messages:[{role:"system",content:"You are a careful Kenyan CBE teaching-document assistant. Curriculum accuracy is more important than filling gaps."},{role:"user",content:prompt}]})});
  }
  if (!response.ok) {
    const body = await response.text().catch(()=>"");
    let code = "provider_error";
    try { const parsed=JSON.parse(body); code=parsed?.error?.code || parsed?.error?.type || parsed?.code || code; } catch {}
    throw Object.assign(new Error(`${p.name} returned HTTP ${response.status}`),{status:response.status,code});
  }
  const data:any = await response.json();
  const content = p.kind==="gemini" ? data?.candidates?.[0]?.content?.parts?.map((x:any)=>x.text||"").join("\n") : data?.choices?.[0]?.message?.content;
  if (typeof content!=="string" || !content.trim()) throw new Error(`${p.name} returned an empty response`);
  return content.trim();
}
function assessmentDocument(input: TeachingDocumentInput): string {
  const details = input.additionalInstructions || "";
  return generateAssessmentDocument({
    level: input.level, grade: input.grade, pathway: input.pathway, subject: input.subject,
    term: input.term, weeks: input.weeks, teacher: input.teacher || "", school: input.school || "",
    docType: input.docType, additionalInstructions: details,
    lessonDuration: Number(details.match(/lesson duration:\s*(\d+)/i)?.[1]) || 40,
    lessonsPerWeek: Number(details.match(/Lessons per week:\s*(\d+)|Lesson frequency:\s*(\d+)/i)?.slice(1).find(Boolean)) || 5,
  });
}

/** Built-in (no external AI key) document generation, exported for tests. */
export function generateBuiltInDocument(input: TeachingDocumentInput): string {
  // CATs / KNEC-format exams / marking schemes / past-paper practice:
  // dedicated deterministic assessment engine (exact mark totals,
  // blueprint and marking scheme), shared with the client.
  if (isAssessmentDocumentType(input.docType)) return assessmentDocument(input);
  // Lesson Plans and Lesson Notes have their own dedicated generator
  // engine (shared/lessonEngine.ts), shared with the client so the
  // no-AI-key path produces the same CBE-structured documents either way.
  if (isLessonDocumentType(input.docType)) {
    const details = input.additionalInstructions || "";
    return generateLessonDocument({
      level: input.level,
      grade: input.grade,
      pathway: input.pathway,
      subject: input.subject,
      term: input.term,
      weeks: input.weeks,
      teacher: input.teacher || "",
      school: input.school || "",
      docType: input.docType,
      additionalInstructions: details,
      lessonDuration: Number(details.match(/lesson duration:\s*(\d+)/i)?.[1]) || 40,
      lessonsPerWeek: Number(details.match(/Lessons per week:\s*(\d+)|Lesson frequency:\s*(\d+)/i)?.slice(1).find(Boolean)) || 5,
    });
  }
  const { level, grade, pathway, subject, docType, term, weeks, teacher, school, additionalInstructions } = input;
  const heading = `# ${docType}\n\n**Learning level:** ${level}  \n**Grade:** ${grade}  \n**Pathway:** ${pathway || "Not applicable"}  \n**Learning area/subject:** ${subject}  \n**Term:** ${term}  \n**Teaching weeks:** ${weeks}  \n**School:** ${school || "To be completed"}  \n**Teacher:** ${teacher || "To be completed"}\n`;
  const note = "\n> **Generation note:** This preview was prepared with BRITECH built-in templates. Review the editable lesson sequence and adapt it to your class and school timetable.\n";
  const table = (headers: string[], rows: string[][]) => [`| ${headers.join(" | ")} |`, `| ${headers.map(() => "---").join(" | ")} |`, ...rows.map(row => `| ${row.map(x => x.replace(/\|/g, "/").replace(/\n/g, " ")).join(" | ")} |`)].join("\n");
  const planningText = additionalInstructions || "";
  const lessonsPerWeek = Math.max(1, Math.min(20, Number(planningText.match(/Lessons per week:\s*(\d+)/i)?.[1] || 5)));
  const focus = planningText.match(/Curriculum focus: Strand ([^;]+); Sub-strand ([^.]+)\./i);
  const selectedStrands = planningText.match(/Selected strands: ([^.]+)\./i)?.[1]?.split(/[;,]+/).map(item => item.trim()).filter(Boolean) || focus?.[1]?.split(/[;,]+/).map(item => item.trim()).filter(Boolean) || [];
  const selectedTopics = planningText.match(/Selected topics\/sub-strands: ([^.]+)\./i)?.[1]?.split(/[;,]+/).map(item => item.trim()).filter(Boolean) || focus?.[2]?.split(/[;,]+/).map(item => item.trim()).filter(Boolean) || [];
  const targetEndTopic = planningText.match(/Final topic to cover up to: ([^.]+)\./i)?.[1]?.trim();
  const strandFocus = selectedStrands[0] || "Teacher to confirm from the KICD design";
  const subStrandFocus = selectedTopics[0] || "Teacher to confirm from the KICD design";
  const scopeMatch = planningText.match(/Additional curriculum scope: ([\s\S]*?)(?:\. Academic year:|$)/i);
  const additionalScope = scopeMatch?.[1]?.trim();
  const scopeItems = additionalScope && !additionalScope.startsWith("Teacher to confirm")
    ? additionalScope.split(/[,\n;]+/).map(item => item.trim()).filter(Boolean)
    : [];
  const isGrade8Integers = grade === "Grade 8" && subject.trim().toLowerCase() === "mathematics" && selectedTopics.some(topic => /integers/i.test(topic));
  const integersOutcomes = [
    "a) identify integers in different situations",
    "b) represent integers on a number line in different situations",
    "c) carry out operations of addition and subtraction integers on the number line in real life situations",
    "c) carry out operations of addition and subtraction integers on the number line in real life situations",
    "c) carry out operations of addition and subtraction integers on the number line in real life situations",
    "d) use IT or print resources for learning more on integers and for skills development; e) reflect on use of integers in real life situations",
  ];
  const weeklyRows = Array.from({ length: weeks * lessonsPerWeek }, (_, index) => {
    const week = Math.floor(index / lessonsPerWeek) + 1;
    const lesson = (index % lessonsPerWeek) + 1;
    const topicSequence = [...selectedTopics, ...scopeItems, ...(targetEndTopic ? [targetEndTopic] : [])].filter((item, itemIndex, all) => all.indexOf(item) === itemIndex);
    const scopeLabel = topicSequence[Math.min(week - 1, Math.max(0, topicSequence.length - 1))] || subStrandFocus;
    const strandLabel = selectedStrands.length ? selectedStrands[(week - 1) % selectedStrands.length] : strandFocus;
    return [
      String(week), String(lesson), strandLabel, scopeLabel,
      isGrade8Integers ? integersOutcomes[index % integersOutcomes.length] : `Lesson focus: learners should be able to describe, demonstrate or apply ${scopeLabel.toLowerCase()} in a familiar situation.`,
      `How can learners use or demonstrate ${scopeLabel.toLowerCase()} in a familiar home, school or community context?`,
      `Connect to prior learning; explore a local example; model or demonstrate the skill; guide pair/group practice; allow learner application; share feedback and reflect.`,
      "Communication and collaboration; critical thinking and problem solving; creativity and imagination; digital literacy where relevant",
      "Inclusion and diversity; environmental sustainability; health and safety; life skills where relevant",
      "Respect; responsibility; integrity; unity; care",
      "Current KICD design; approved learner's book; teacher-prepared charts; locally available and safe materials; digital resources where available",
      "Observation checklist; oral questioning; learner task/product; practical or performance evidence; short written response; feedback and portfolio record",
      "Record actual lesson delivery, learner participation, challenges, content covered and immediate follow-up.",
      "What was achieved? Who needs support or extension? What evidence informs the next lesson?",
    ];
  });
  let body = "";
  if (docType === "Schemes of Work" || docType === "Annual Teaching Plans") {
    body = `## Scheme particulars and curriculum coverage
- **Academic term:** ${term}; teaching weeks: ${weeks}
- **Learning area:** ${subject} · **Grade:** ${grade}
- **Curriculum focus:** ${selectedStrands.join(", ") || strandFocus} — ${selectedTopics.join(", ") || subStrandFocus}
- **Lessons per week:** ${lessonsPerWeek}
- **Additional scope:** ${additionalScope || "Teacher to confirm complete term coverage against the current KICD design"}
- **School calendar:** Use dates, opening days, breaks and programmes supplied by the teacher. Confirm unsupplied dates against the approved school calendar.

## Weekly and lesson-by-lesson scheme of work

${table(["Week","Lesson","Strand","Sub-strand / topic","Specific learning outcome (official KICD outcome)","Key inquiry question","Suggested learning experiences","Core competencies","PCIs","Values","Learning resources","Assessment evidence","Teacher remarks","Teacher reflection"], weeklyRows)}

## CBE implementation and quality checks
- Use the official curriculum outcome for each lesson where it is available; keep any teacher-written lesson focus clearly separate.
- Use continuous formative assessment and retain authentic evidence: observation notes, learner work, practical/performance tasks, oral responses, rubrics and portfolio records as appropriate.
- Plan accessible participation, adapted resources and differentiated support or enrichment for diverse learners.
- Integrate relevant values, PCIs and Community Service Learning only where they naturally fit the learning outcome.

## Teacher remarks and monitoring
- Record the date taught, actual content covered, learner response, challenges, resources used, assessment findings and action taken.
- Record follow-up support, extension activities and any content carried forward.

## End-of-term reflection
- Strands and sub-strands completed:
- Learning outcomes achieved and evidence retained:
- Learners requiring additional support or enrichment:
- Curriculum content to carry forward:
- Adjustments for the next term:
`;
  } else if (docType === "Lesson Plans") {
    body = `## Lesson preparation\n- **Strand/sub-strand:** To be selected from the approved curriculum design\n- **Specific learning outcome:** By the end of the lesson, learners should be able to demonstrate or explain a selected concept/skill in ${subject}..\n- ** Success criteria:** Learners can explain the idea, complete a relevant task and apply it to a familiar situation.\n- **Resources:** Textbook, locally available materials, board, charts and learner exercise books.\n\n## Lesson sequence\n\n| Stage | Suggested time | Teacher activities | Learner activities | Assessment |\n|---|---:|---|---|---|\n| Introduction | 5 min | Connect the topic to prior learning and a familiar experience. | Share ideas and ask questions. | Diagnostic oral questions. |\n| Exploration | 10 min | Demonstrate or present examples; guide safe investigation. | Observe, discuss and make predictions. | Targeted questions. |\n| Development | 15 min | Model the key process and facilitate guided practice. | Work individually or collaboratively on tasks. | Observation and feedback. |\n| Application | 7 min | Set a contextual problem or practical task. | Apply the learning and explain reasoning. | Task rubric/checklist. |\n| Closure | 3 min | Summarise and assign a short follow-up task. | State what they learned and identify questions. | Exit ticket. |\n\n## Differentiation and inclusion\n- Provide worked examples, visuals and guided steps for learners needing support.\n- Offer extension problems or independent investigation to learners ready for greater challenge.\n- Use accessible language, varied participation methods and locally available resources.\n\n## Teacher reflection\nWhat worked? What evidence showed learning? Who needs support? What will be adjusted next lesson?\n`;
  } else if (docType === "Lesson Notes") {
    const topic = selectedTopics[0] || scopeItems[0] || targetEndTopic || subStrandFocus;
    const cleanTopic = topic.replace(/^\s*(?:strand|sub-strand|topic)\s*[:\-]?\s*/i, "").trim();
    const isMaths = /math/i.test(subject);
    const isBiology = /biology/i.test(subject);
    const isScience = /science|chemistry|physics/i.test(subject);
    const example = isMaths
      ? `Worked example: Use a simple problem involving ${cleanTopic.toLowerCase()}. Write the given information, identify the rule or operation required, show each calculation step, and check the answer using the inverse operation or estimation. Learners should copy the method and solve a similar question independently.`
      : isBiology || isScience
        ? `Example: Relate ${cleanTopic.toLowerCase()} to an observable organism, material or process in the local environment. Identify what is observed, describe the relevant features, explain the process in the correct sequence, and state why it matters in everyday life. Use a labelled drawing or safe demonstration where it clarifies the explanation.`
        : `Example: Apply ${cleanTopic.toLowerCase()} to a familiar home, school or community situation. Identify the key information, explain the idea in a logical sequence, and support the explanation with a clear example learners can discuss or write about.`;
    body = `## Lesson focus
**Topic:** ${cleanTopic}
**Learning area:** ${subject} · **Grade:** ${grade} · **Term:** ${term}

## Learning outcomes
By the end of the lesson, learners should be able to:
1. Explain the meaning and main features of ${cleanTopic.toLowerCase()}.
2. Identify or describe the important parts, steps or rules involved.
3. Apply the knowledge to a relevant question or familiar real-life situation.

## Key vocabulary
- **${cleanTopic}:** The main idea or area of study explored in this lesson. Learners should be able to explain it in their own words and recognise it in examples.
- **Example:** A specific case, object, situation or process that makes the idea clear.
- **Application:** Using the knowledge or skill to solve a problem or explain something in a new situation.

## Teaching notes

### 1. Introduction to the concept
${cleanTopic} is studied in ${subject} because it helps learners describe, understand and respond to situations involving this area of knowledge. Begin with what learners already know, then introduce the new idea using a familiar Kenyan home, school or community example. State the key idea clearly before moving to details.

### 2. Main explanation
- Identify the important features or parts of ${cleanTopic}.
- Explain each feature in a clear sequence, using correct subject vocabulary.
- Show how the features are connected and why the concept or process is important.
- Distinguish the main idea from examples that may look similar but are different.
- Connect the explanation to prior learning and a practical use.

### 3. Worked or contextual example
${example}

## Learner activity
1. Write a short explanation of ${cleanTopic} using the key vocabulary.
2. Work with a partner to identify an example from the school or local community.
3. Complete a subject-related question or practical task and explain the steps or reasoning used.
4. Share answers and correct them using evidence from the lesson.

## Check for understanding
1. What is meant by ${cleanTopic}?
2. State two important features, stages or rules related to the topic.
3. Give one relevant example and explain how it demonstrates the concept.
4. Apply the idea to a new question or situation.

## Common misconceptions
Learners may confuse the meaning of a new term with an example, omit an important step, or apply a rule in an unsuitable situation. Ask learners to explain their reasoning, compare a correct and incorrect example, and practise the correct method with guidance.

## Summary
The key learning is that ${cleanTopic.toLowerCase()} can be explained through its meaning, important features and practical application. Learners should be able to describe the concept, recognise a suitable example and use the knowledge in a related task.

## Short assessment
1. Define or explain ${cleanTopic}.
2. List or describe two important features or steps.
3. Answer one question applying the topic to a familiar situation.

## Further practice
Write one original example or solve one additional question based on ${cleanTopic}. Review the explanation and correct any errors before the next lesson.
`;
  } else if (docType === "Records of Work") {
    body = `## Record of curriculum implementation\n\n${table(["Date","Week","Strand","Sub-strand/topic","Lesson/content covered","Reference/resources","Learner activities","Assessment/evidence","Teacher remarks"], weeklyRows.map((r,i)=>[ "To complete",r[0],r[2],r[3],"To be completed after teaching","Approved curriculum design/textbook","To be completed","Learner work/observation","To complete"]))}\n`;
  } else {
    body = `## Purpose\nThis ${docType.toLowerCase()} supports teaching, learning and assessment in ${subject} for ${grade}. Adapt it to the specific strand, sub-strand, learner needs and school assessment policy.\n\n## Preparation and implementation\n1. Identify the relevant learning outcome from the approved curriculum design.\n2. Prepare inclusive tasks and locally available learning resources.\n3. Explain instructions and success criteria to learners.\n4. Allow individual and collaborative participation as appropriate.\n5. Collect evidence of learning and provide timely feedback.\n\n## Editable activity / evidence template\n\n${table(["Item","Task / criterion","Evidence to collect","Teacher feedback / action"], Array.from({length:Math.max(3,Math.min(weeks,12))},(_,i)=>[String(i+1),"Insert curriculum-aligned task or criterion","Learner response, observation or product","Record feedback and next step"]))}\n\n## Inclusion and learner support\nUse clear instructions, varied examples, accessible materials and additional guided practice. Provide extension activities for learners who demonstrate readiness.\n\n## Review\nRecord what learners achieved, areas requiring reinforcement and the next teaching action.\n`;
  }
  return heading + "\n" + body + note + (additionalInstructions ? `\n## Additional teacher instructions\n${additionalInstructions}\n` : "");
}


export async function extractTextbookContents(input: { bookTitle?: string; images: Array<{ mimeType: string; data: string }> }) {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error("Textbook contents photo reading requires GEMINI_API_KEY to be configured by the administrator.");
  if (!input.images.length || input.images.length > 5) throw new Error("Upload one textbook PDF or between 1 and 5 clear table-of-contents pictures.");
  const parts: any[] = [{
    text: `Read these textbook table-of-contents photographs for ${input.bookTitle || "the selected textbook"}.
Transcribe only the visible table-of-contents entries. Preserve chapter/unit titles, strand/topic/subtopic headings and printed page numbers exactly as shown. Keep page numbers attached to their matching entries. If a number is unclear, write [unclear] rather than guessing. Do not infer missing page numbers. Return a clean structured list with one entry per line in this format:
Chapter/Unit | Topic or subtopic | printed page or page range
Include a short note for any cropped, blurred or unreadable portion. Do not reproduce explanatory textbook content outside the contents pages.`
  }];
  for (const image of input.images) {
    parts.push({ inline_data: { mime_type: image.mimeType, data: image.data } });
  }
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || "gemini-2.0-flash"}:generateContent?key=${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(45000),
    body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { temperature: 0.1, maxOutputTokens: 3000 } })
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Textbook contents reading failed (HTTP ${response.status}). ${body.slice(0, 250)}`);
  }
  const result: any = await response.json();
  const text = result?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("\n").trim();
  if (!text) throw new Error("No readable table-of-contents text was found. Try clearer, well-lit pictures.");
  return { text };
}

function cleanLearningResourceCell(value: string): string {
  const internalGuidance = /(?:verify|verified|page[- ]matching|printed page|page range|textbook contents|table of contents|never guess|attribute .* book|selected book|metadata|internal only|if no .* match|matching guidance|do not copy|supplied contents|exact selected book|book and edition)/i;
  return value
    .replace(/<br\s*\/?>/gi, ", ")
    .split(/[;,]+/)
    .map(item => item.replace(/^\s*[-*]\s*/, "").replace(/\s+/g, " ").trim())
    .filter(item => item && !internalGuidance.test(item))
    .join(", ");
}

function sanitizeSchemeResources(content: string): string {
  const lines = content.split("\n");
  const headerIndex = lines.findIndex(line => /\|\s*Learning Resources\s*\|/i.test(line));
  if (headerIndex < 0) return content;
  const resourceIndex = lines[headerIndex].split("|").findIndex(cell => /learning resources/i.test(cell));
  if (resourceIndex < 0) return content;
  return lines.map((line, index) => {
    if (index <= headerIndex || !/^\s*\|/.test(line)) return line;
    const cells = line.split("|");
    if (resourceIndex >= cells.length) return line;
    cells[resourceIndex] = ` ${cleanLearningResourceCell(cells[resourceIndex])} `;
    return cells.join("|");
  }).join("\n");
}

function engineDocument(input: TeachingDocumentInput): { content: string; provider: string; model: string } {
  if (/lesson notes/i.test(input.docType)) return { content: generateBuiltInDocument(input), provider: "BRITECH Student Notes Engine", model: "student-notes-v1" };
  if (isAssessmentDocumentType(input.docType)) return { content: assessmentDocument(input), provider: "BRITECH Assessment Engine", model: "assessment-engine-v1" };
  if (/scheme|annual teaching plan/i.test(input.docType)) { const a = generateAutomaticScheme(input); return { content: a.content, provider: "BRITECH Automatic Curriculum Engine", model: "automatic-scheme-v1" }; }
  if (isLessonDocumentType(input.docType)) return { content: generateBuiltInDocument(input), provider: "BRITECH Lesson Engine", model: "lesson-engine-v1" };
  return { content: generateBuiltInDocument(input), provider: "BRITECH Built-in Document Engine", model: "local-template-v1" };
}

export type PolishRunResult = { provider: string; success: boolean; valid: boolean; score: number; durationMs: number; error?: string };
let lastPolishRun: { at: string; mode: string; winner: string | null; results: PolishRunResult[] } | null = null;
export function getLastPolishRun() { return lastPolishRun; }

/**
 * Parallel AI ensemble: call every given provider concurrently
 * (Promise.allSettled + concurrency cap + per-provider timeout),
 * validate/score each polish, pick the best valid one.
 * Exported with injectable caller for tests.
 */
export async function runParallelPolish<T extends { name: string }>(
  providersToRun: T[],
  call: (provider: T) => Promise<string>,
  original: string,
  docType: string,
  options: { concurrencyCap?: number; timeoutMs?: number } = {},
): Promise<{ best: { provider: string; content: string; score: number } | null; results: PolishRunResult[] }> {
  const cap = Math.max(1, options.concurrencyCap ?? providersToRun.length);
  const timeoutMs = options.timeoutMs ?? 25_000;
  let active = 0; const waiters: Array<() => void> = [];
  const acquire = async () => { if (active < cap) { active++; return; } await new Promise<void>(r => waiters.push(r)); active++; };
  const release = () => { active--; waiters.shift()?.(); };
  const settled = await Promise.allSettled(providersToRun.map(async provider => {
    const started = Date.now();
    await acquire();
    try {
      const content = await Promise.race([
        call(provider),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`${provider.name} timed out after ${timeoutMs}ms`)), timeoutMs)),
      ]);
      const cleaned = /scheme|annual teaching plan/i.test(docType) ? sanitizeSchemeResources(content) : content;
      const { valid, score, reasons } = scoreAiPolish(original, cleaned, docType);
      return { provider: provider.name, content: cleaned, valid, score, durationMs: Date.now() - started, error: valid ? undefined : reasons.join("; ") };
    } finally { release(); }
  }));
  const results: PolishRunResult[] = settled.map((r, i) => r.status === "fulfilled"
    ? { provider: r.value.provider, success: true, valid: r.value.valid, score: r.value.score, durationMs: r.value.durationMs, ...(r.value.error ? { error: r.value.error } : {}) }
    : { provider: providersToRun[i].name, success: false, valid: false, score: 0, durationMs: 0, error: r.reason instanceof Error ? r.reason.message : "provider error" });
  const validOnes = settled.filter((r): r is PromiseFulfilledResult<any> => r.status === "fulfilled" && r.value.valid)
    .map(r => r.value).sort((a, b) => b.score - a.score || a.durationMs - b.durationMs);
  return { best: validOnes[0] ? { provider: validOnes[0].provider, content: validOnes[0].content, score: validOnes[0].score } : null, results };
}

async function loadAiSettings() {
  let settings = normalizeAiPolishSettings(null);
  try { const { getAiPolishSettings } = await import("../db"); settings = await getAiPolishSettings(); } catch { /* defaults */ }
  return settings;
}
async function polishWithAI(input: TeachingDocumentInput, engine: { content: string; provider: string; model: string }, opts: { settings?: ReturnType<typeof normalizeAiPolishSettings>; forceAll?: boolean; generationMode?: GenerationMode } = {}) {
  const settings = opts.settings ?? await loadAiSettings();
  const ready = configured(); // only available (configured-key) providers; unconfigured skipped
  const polishOn = opts.forceAll ? true : settings.polishEnabled;
  if (!polishOn || !ready.length) return { ...engine, generationMode: opts.generationMode ?? settings.generationMode, polish: { applied: false, provider: null as string | null, mode: settings.polishMode, results: [] as PolishRunResult[], note: !polishOn ? "AI polish off (admin setting); BRITECH engine output used." : "No AI provider available (no configured API key); BRITECH engine output used. Unconfigured providers are skipped (Needs key)." } };
  if (engine.content.length > 35000) return { ...engine, generationMode: opts.generationMode ?? settings.generationMode, polish: { applied: false, provider: null as string | null, mode: settings.polishMode, results: [] as PolishRunResult[], note: "Document too long for safe AI polish; BRITECH engine output used unchanged." } };
  const prompt = `Polish and perfect the BRITECH-generated ${input.docType} below for ${input.grade} ${input.subject} (${input.term}). BRITECH engine structure is PRIMARY: keep every heading, section order, table column, figure/diagram/photo markdown, mark total, textbook page reference and BY BRITECH branding exactly. Only improve language clarity, detail, Kenyan examples and correctness. Do not remove sections, do not invent textbook pages, dates, official KICD quotations or KNEC papers. Return the complete polished document only.\n\n--- DOCUMENT ---\n${engine.content}`;

  if (opts.forceAll || settings.polishMode === "all") {
    // ALL configured AI providers at the same time; best valid polish wins.
    const { best, results } = await runParallelPolish(ready, provider => callProvider(provider, prompt, settings.parallelTimeoutMs), engine.content, input.docType, { concurrencyCap: settings.concurrencyCap, timeoutMs: settings.parallelTimeoutMs });
    lastPolishRun = { at: new Date().toISOString(), mode: "all", winner: best?.provider ?? null, results };
    for (const r of results) recordDiagnostic({ level: r.valid ? "info" : "warning", category: "ai", event: r.valid ? "Parallel AI polish candidate" : "Parallel AI polish failed/rejected", message: `${r.provider}: ${r.success ? (r.valid ? `valid, score ${r.score}` : `rejected (${r.error})`) : `failed (${r.error})`} in ${r.durationMs}ms` });
    if (best) {
      recordDiagnostic({ level: "info", category: "ai", event: "Parallel AI polish applied", message: `${ready.length} AI providers ran at the same time; best polish by ${best.provider} (score ${best.score}); BRITECH engine structure preserved.` });
      return { content: best.content, provider: engine.provider, model: engine.model, generationMode: opts.generationMode ?? settings.generationMode, polish: { applied: true, provider: best.provider, mode: "all" as const, results, note: `All ${ready.length} configured AI providers polished at the same time; best result (${best.provider}, score ${best.score}) applied. BRITECH engine structure preserved.` } };
    }
    return { ...engine, generationMode: opts.generationMode ?? settings.generationMode, polish: { applied: false, provider: null as string | null, mode: "all" as const, results, note: `All ${ready.length} configured AI providers ran at the same time but none produced a valid polish; BRITECH engine output used unchanged.` } };
  }

  const ordered = settings.polishMode === "single"
    ? ready.filter(p => p.name === settings.polishProvider).slice(0, 1).concat(settings.polishProvider === "auto" ? ready.slice(0, 1) : [])
    : settings.polishProvider !== "auto"
      ? [...ready.filter(p => p.name === settings.polishProvider), ...(settings.fallbackEnabled ? ready.filter(p => p.name !== settings.polishProvider) : [])]
      : ready;
  const results: PolishRunResult[] = [];
  for (const provider of ordered) {
    const started = Date.now();
    try {
      const polished = await callProvider(provider, prompt, settings.parallelTimeoutMs);
      const cleaned = /scheme|annual teaching plan/i.test(input.docType) ? sanitizeSchemeResources(polished) : polished;
      const { valid, score, reasons } = scoreAiPolish(engine.content, cleaned, input.docType);
      results.push({ provider: provider.name, success: true, valid, score, durationMs: Date.now() - started, ...(valid ? {} : { error: reasons.join("; ") }) });
      if (!valid) { recordDiagnostic({level:"warning",category:"ai",event:"AI polish rejected; engine output kept",message:`${provider.name} polish invalid (${reasons.join("; ")}); BRITECH engine output stands.`}); continue; }
      lastPolishRun = { at: new Date().toISOString(), mode: settings.polishMode, winner: provider.name, results };
      return { content: cleaned, provider: engine.provider, model: engine.model, generationMode: opts.generationMode ?? settings.generationMode, polish: { applied: true, provider: provider.name, mode: settings.polishMode, results, note: `Polished by ${provider.name} (AI backup); BRITECH engine structure preserved.` } };
    } catch (error) {
      results.push({ provider: provider.name, success: false, valid: false, score: 0, durationMs: Date.now() - started, error: error instanceof Error ? error.message : "Unknown provider error" });
      recordDiagnostic({level:"warning",category:"ai",event:"AI polish failed; engine output kept",message:error instanceof Error ? error.message : "Unknown provider error",code:String((error as any)?.code||"provider_error"),status:(error as any)?.status});
      if (!settings.fallbackEnabled) break;
    }
  }
  lastPolishRun = { at: new Date().toISOString(), mode: settings.polishMode, winner: null, results };
  return { ...engine, generationMode: opts.generationMode ?? settings.generationMode, polish: { applied: false, provider: null as string | null, mode: settings.polishMode, results, note: "AI polish unavailable/failed; BRITECH engine output used unchanged." } };
}

/**
 * All AIs only: every available (configured) provider generates the full
 * document in parallel; best valid result wins. Engine document is built
 * only as structural reference / fallback.
 */
export async function runParallelAiGenerate<T extends { name: string }>(
  providersToRun: T[],
  call: (provider: T) => Promise<string>,
  reference: string,
  docType: string,
  options: { concurrencyCap?: number; timeoutMs?: number } = {},
): Promise<{ best: { provider: string; content: string; score: number } | null; results: PolishRunResult[] }> {
  const cap = Math.max(1, options.concurrencyCap ?? providersToRun.length);
  const timeoutMs = options.timeoutMs ?? 45_000;
  let active = 0; const waiters: Array<() => void> = [];
  const acquire = async () => { if (active < cap) { active++; return; } await new Promise<void>(r => waiters.push(r)); active++; };
  const release = () => { active--; waiters.shift()?.(); };
  const settled = await Promise.allSettled(providersToRun.map(async provider => {
    const started = Date.now();
    await acquire();
    try {
      const content = await Promise.race([
        call(provider),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`${provider.name} timed out after ${timeoutMs}ms`)), timeoutMs)),
      ]);
      const cleaned = /scheme|annual teaching plan/i.test(docType) ? sanitizeSchemeResources(content) : content;
      const { valid, score, reasons } = scoreAiGenerated(reference, cleaned, docType);
      return { provider: provider.name, content: cleaned, valid, score, durationMs: Date.now() - started, error: valid ? undefined : reasons.join("; ") };
    } finally { release(); }
  }));
  const results: PolishRunResult[] = settled.map((r, i) => r.status === "fulfilled"
    ? { provider: r.value.provider, success: true, valid: r.value.valid, score: r.value.score, durationMs: r.value.durationMs, ...(r.value.error ? { error: r.value.error } : {}) }
    : { provider: providersToRun[i].name, success: false, valid: false, score: 0, durationMs: 0, error: r.reason instanceof Error ? r.reason.message : "provider error" });
  const validOnes = settled.filter((r): r is PromiseFulfilledResult<any> => r.status === "fulfilled" && r.value.valid)
    .map(r => r.value).sort((a, b) => b.score - a.score || a.durationMs - b.durationMs);
  return { best: validOnes[0] ? { provider: validOnes[0].provider, content: validOnes[0].content, score: validOnes[0].score } : null, results };
}

export async function generateTeachingDocument(raw: TeachingDocumentInput) {
  const input = inputSchema.parse(raw);
  const settings = await loadAiSettings();
  const mode = resolveGenerationMode(input.generationMode, settings.generationMode);
  const plan = generationModePlan(mode);
  const ready = configured(); // only available API keys are used
  const engine = engineDocument(input);

  if (mode === "engines-only") {
    recordDiagnostic({level:"info",category:"ai",event:"Generation engines only",message:`${engine.provider} generated ${input.docType}; no AI calls (engines-only mode).`});
    return { ...engine, generationMode: mode, polish: { applied: false, provider: null as string | null, mode: settings.polishMode, results: [] as PolishRunResult[], note: "Generation engines only: BRITECH engine document used; no AI providers were called." } };
  }

  if (mode === "ai-only") {
    if (!ready.length) {
      recordDiagnostic({level:"warning",category:"ai",event:"All AIs only fallback",message:"No AI provider available (no configured API key); fell back to BRITECH engine."});
      return { ...engine, generationMode: mode, polish: { applied: false, provider: null as string | null, mode: settings.polishMode, results: [] as PolishRunResult[], note: "All AIs only selected, but no AI provider is available (no configured API key) — fell back to BRITECH generation engine." } };
    }
    const prompt = buildPrompt(input) + "\n\nBrand the document BY BRITECH. Return the complete document only.";
    const timeoutMs = Math.max(settings.parallelTimeoutMs, 45000);
    const { best, results } = await runParallelAiGenerate(ready, provider => callProvider(provider, prompt, timeoutMs), engine.content, input.docType, { concurrencyCap: settings.concurrencyCap, timeoutMs });
    lastPolishRun = { at: new Date().toISOString(), mode: "ai-only", winner: best?.provider ?? null, results };
    if (best) {
      recordDiagnostic({level:"info",category:"ai",event:"All AIs only generated",message:`${ready.length} available AI providers generated in parallel; best by ${best.provider} (score ${best.score}).`});
      return { content: best.content, provider: `All AIs only — ${best.provider}`, model: "ai-only-parallel", generationMode: mode, polish: { applied: true, provider: best.provider, mode: settings.polishMode, results, note: `All AIs only: ${ready.length} available AI provider(s) generated at the same time; best valid result (${best.provider}, score ${best.score}) used.` } };
    }
    recordDiagnostic({level:"warning",category:"ai",event:"All AIs only fallback",message:`All ${ready.length} available AI providers failed/invalid; fell back to BRITECH engine.`});
    return { ...engine, generationMode: mode, polish: { applied: false, provider: null as string | null, mode: settings.polishMode, results, note: `All AIs only: all ${ready.length} available AI provider(s) failed or produced invalid documents — fell back to BRITECH generation engine.` } };
  }

  // default + both: engine first, then AI polish (both = all available AIs in parallel)
  recordDiagnostic({level:"info",category:"ai",event: mode === "both" ? "Both: engine + all AIs" : "BRITECH engine generated (primary)",message:`${engine.provider} generated ${input.docType}; mode=${mode}.`});
  return polishWithAI(input, engine, { settings, forceAll: plan.forceAllPolish, generationMode: mode });
}

/** All available (configured) AIs in parallel verify/rank online past-paper
 *  matches. Returns merged 0-100 scores by candidate id; engine ranking is
 *  the fallback when no AI is available or none returns usable JSON. */
export async function rankPastPaperMatchesWithAI(
  query: { levelKey: string; area: string; year: string },
  candidates: Array<{ id: string; title: string; source: string; url: string; score: number }>,
): Promise<{ available: number; providers: string[]; ranked: boolean; scores: Record<string, number>; note: string }> {
  const ready = configured(); // only available API keys; unconfigured skipped
  if (!ready.length || !candidates.length) return { available: ready.length, providers: ready.map(p => p.name), ranked: false, scores: {}, note: "No AI provider available (no configured API key); BRITECH engine ranking used." };
  const prompt = `You are verifying Kenyan KNEC past-paper search results. Query: ${query.levelKey} ${query.year} ${query.area}. Score each candidate 0-100 for how likely it is the REAL ${query.levelKey} ${query.year} ${query.area} paper or its marking scheme (not a prediction, not another year/subject). Return ONLY JSON: {"scores":{"<id>":<0-100>,...}} with every id exactly once.\nCandidates:\n${candidates.map(c => `- id=${c.id} title=${JSON.stringify(c.title)} source=${c.source} url=${c.url}`).join("\n")}`;
  const settled = await Promise.allSettled(ready.map(p => callProvider(p, prompt, 30000)));
  const totals: Record<string, { sum: number; n: number }> = {};
  let used = 0;
  for (const r of settled) {
    if (r.status !== "fulfilled") continue;
    try {
      const json = JSON.parse(r.value.slice(r.value.indexOf("{"), r.value.lastIndexOf("}") + 1));
      const scores = json?.scores ?? json;
      let any = false;
      for (const c of candidates) {
        const v = Number(scores?.[c.id]);
        if (Number.isFinite(v)) { totals[c.id] = totals[c.id] ?? { sum: 0, n: 0 }; totals[c.id].sum += Math.max(0, Math.min(100, v)); totals[c.id].n++; any = true; }
      }
      if (any) used++;
    } catch { /* unusable AI reply ignored */ }
  }
  const scores: Record<string, number> = {};
  for (const [id, t] of Object.entries(totals)) scores[id] = Math.round(t.sum / t.n);
  recordDiagnostic({ level: "info", category: "ai", event: "Past-paper AI ranking", message: `${used}/${ready.length} available AI provider(s) ranked ${candidates.length} matches for ${query.levelKey} ${query.year} ${query.area}.` });
  return { available: ready.length, providers: ready.map(p => p.name), ranked: used > 0, scores,
    note: used ? `All ${ready.length} available AI provider(s) searched/ranked in parallel; ${used} returned usable rankings, merged with BRITECH engine score.` : `All ${ready.length} available AI provider(s) were called but none returned a usable ranking; BRITECH engine ranking used.` };
}
