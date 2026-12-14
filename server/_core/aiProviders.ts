import { z } from "zod";
import { recordDiagnostic } from "./diagnostics";

const inputSchema = z.object({
  level: z.string().min(1).max(50), grade: z.string().min(1).max(30),
  pathway: z.string().max(60).optional(), subject: z.string().min(1).max(120),
  docType: z.string().min(1).max(100), term: z.string().min(1).max(30),
  weeks: z.coerce.number().int().min(1).max(52), teacher: z.string().max(120).optional(),
  school: z.string().max(160).optional(), additionalInstructions: z.string().max(20000).optional(),
});
export type TeachingDocumentInput = z.infer<typeof inputSchema>;

const guidance: Record<string,string> = {
  "Schemes of Work": "Create a professional week-by-week AND lesson-by-lesson CBE scheme. Use a clear table with Week; Lesson number; Strand; Sub-strand/topic; specific learning outcome; key inquiry question; learner-centred learning experiences; core competencies; pertinent and contemporary issues (PCIs); values; learning resources; assessment methods/evidence; teacher reflection and follow-up. Distribute all stated curriculum scope across the actual teaching weeks and lessons, not one generic row per week. Include term particulars, lesson allocation, school calendar/breaks, curriculum coverage summary, inclusion/differentiation, a separate Teacher Remarks column for actual post-lesson notes, and end-of-term reflection.",
  "Lesson Plans": "Create a complete lesson plan with lesson details, specific learning outcomes, success criteria, resources, introduction, timed learning activities, differentiation, assessment for learning, closure, and teacher reflection.",
  "Lesson Notes": "Create structured teacher notes with key vocabulary, accurate explanations, worked examples, learner activities, misconceptions, checks for understanding, and a short assessment."
};
function buildPrompt(i: TeachingDocumentInput) {
  return `Generate a classroom-ready ${i.docType} for BRITECH EDU RESOURCES, aligned to Kenya's current Competency-Based Education (CBE) implementation and CBC curriculum designs.
Context: Curriculum section ${i.level}; Grade ${i.grade}; Pathway ${i.pathway || "Not applicable"}; Learning area ${i.subject}; Term ${i.term}; Teaching weeks ${i.weeks}; School ${i.school || "Not provided"}; Teacher ${i.teacher || "Not provided"}; Additional instructions and teacher-selected curriculum scope: ${i.additionalInstructions || "None"}.
Official curriculum reference: KICD Junior School curriculum design library for Grades 7–9: https://kicd.ac.ke/cbc-materials/curriculum-designs/junior-school-designs/
Assessment reference: KNEC official website and current CBE/KJSEA assessment guidance: https://knec.ac.ke/
Requirements: ${guidance[i.docType] ?? `Create a professional ${i.docType} suitable for a Kenyan teacher.`}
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
19. Clean, editable, print-friendly formatting with no invented dates, textbook pages, official quotations or unsupported KICD claims.
Before returning, review the document for missing sections, contradictions, repeated filler, empty placeholders and mismatch with the selected grade/subject. Correct those issues and return the complete resource only.
For Grades 7–9, use learning-area naming and grade availability shown in the current KICD Junior School library. For schemes, allocate each teaching week and lesson using the teacher's stated lesson count, term duration, all selected strands and topics/sub-strands, and additional curriculum scope. Distribute selected topics in the order supplied and continue through the teacher's requested final topic. Use exact KICD specific learning outcomes only when you can verify them; never fabricate an official quotation or pretend generic wording is official. Where precise design text is not available, label it "Teacher to verify exact specific learning outcome in the current KICD design" and provide an editable outcome-writing prompt.
Include practical learner-centred experiences, key inquiry questions, core competencies, PCIs, values, relevant Community Service Learning where appropriate, locally available resources, inclusive adaptations/differentiation, assessment methods and evidence, feedback, teacher reflection and follow-up. Show lesson allocation and dates as supplied; do not invent school calendar dates. Use professional Kenyan English, structured Markdown headings and readable tables. For schemes, include separate columns for Teacher Remarks (actual lesson delivery, learner response, challenges and follow-up) and Teacher Reflection (review of effectiveness); do not merge or omit either. Include week, lesson number, date, strand, sub-strand/topic, measurable outcome, inquiry question, teacher/learner activities, competencies, PCIs, values, resources and assessment evidence. Keep columns concise for A4 landscape printing. Return only document content with a clear cover heading, planning summary, weekly/lesson table and teacher review section.`;
}
type Provider = { name:string; key:string; url:string; model:string; kind:"openai"|"gemini" };
const providers: Provider[] = [
  {name:"Groq",key:"GROQ_API_KEY",url:"https://api.groq.com/openai/v1/chat/completions",model:process.env.GROQ_MODEL || "llama-3.3-70b-versatile",kind:"openai"},
  {name:"Google Gemini",key:"GEMINI_API_KEY",url:"https://generativelanguage.googleapis.com/v1beta/models",model:process.env.GEMINI_MODEL || "gemini-2.0-flash",kind:"gemini"},
  {name:"Cerebras",key:"CEREBRAS_API_KEY",url:"https://api.cerebras.ai/v1/chat/completions",model:process.env.CEREBRAS_MODEL || "llama-3.3-70b",kind:"openai"},
  {name:"SambaNova",key:"SAMBANOVA_API_KEY",url:"https://api.sambanova.ai/v1/chat/completions",model:process.env.SAMBANOVA_MODEL || "Meta-Llama-3.3-70B-Instruct",kind:"openai"},
  {name:"OpenRouter",key:"OPENROUTER_API_KEY",url:"https://openrouter.ai/api/v1/chat/completions",model:process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free",kind:"openai"},
  {name:"Hugging Face",key:"HUGGINGFACE_API_KEY",url:"https://router.huggingface.co/v1/chat/completions",model:process.env.HUGGINGFACE_MODEL || "meta-llama/Llama-3.3-70B-Instruct",kind:"openai"},
];
const configured = () => providers.filter(p => Boolean(process.env[p.key]?.trim()));
export function getAIProviderStatus() {
  const ready = configured();
  return {
    provider: ready[0]?.name ?? "Built-in free document generator",
    configured: true,
    availableProviders: [...ready.map(p=>p.name), "Built-in free document generator"],
    configuredCount: ready.length,
    totalProviders: providers.length,
    fallbackEnabled: true,
    localFallback: true,
  };
}
async function callProvider(p: Provider, prompt: string): Promise<string> {
  const key = process.env[p.key]!.trim();
  const signal = AbortSignal.timeout(50_000);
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
function localDocument(input: TeachingDocumentInput): string {
  const { level, grade, pathway, subject, docType, term, weeks, teacher, school, additionalInstructions } = input;
  const heading = `# ${docType}\n\n**Learning level:** ${level}  \n**Grade:** ${grade}  \n**Pathway:** ${pathway || "Not applicable"}  \n**Learning area/subject:** ${subject}  \n**Term:** ${term}  \n**Teaching weeks:** ${weeks}  \n**School:** ${school || "To be completed"}  \n**Teacher:** ${teacher || "To be completed"}\n`;
  const note = "\n> **Curriculum accuracy note:** This document was produced by BRITECH's built-in offline template generator because no external AI service was available. Confirm the exact curriculum strand, sub-strand and official learning outcomes against the current KICD curriculum design before use. Replace editable prompts where necessary.\n";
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
  const weeklyRows = Array.from({ length: weeks * lessonsPerWeek }, (_, index) => {
    const week = Math.floor(index / lessonsPerWeek) + 1;
    const lesson = (index % lessonsPerWeek) + 1;
    const topicSequence = [...selectedTopics, ...scopeItems, ...(targetEndTopic ? [targetEndTopic] : [])].filter((item, itemIndex, all) => all.indexOf(item) === itemIndex);
    const scopeLabel = topicSequence[Math.min(week - 1, Math.max(0, topicSequence.length - 1))] || subStrandFocus;
    const strandLabel = selectedStrands.length ? selectedStrands[(week - 1) % selectedStrands.length] : strandFocus;
    return [
      String(week), String(lesson), strandLabel, scopeLabel,
      `Teacher to transcribe the exact specific learning outcome from the current KICD ${grade} ${subject} design. Planning focus: learners should be able to describe, demonstrate or apply the skill related to ${scopeLabel}.`,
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

${table(["Week","Lesson","Strand","Sub-strand / topic","Specific learning outcome (verify exact KICD wording)","Key inquiry question","Suggested learning experiences","Core competencies","PCIs","Values","Learning resources","Assessment evidence","Teacher remarks","Teacher reflection"], weeklyRows)}

## CBE implementation and quality checks
- Confirm the exact strand, sub-strand, lesson allocation and specific learning outcome against the current KICD curriculum design for this grade and learning area.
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
    body = `## Lesson preparation\n- **Strand/sub-strand:** To be selected from the approved curriculum design\n- **Specific learning outcome:** By the end of the lesson, learners should be able to demonstrate or explain a selected concept/skill in ${subject}. (Teacher to verify exact wording.)\n- ** Success criteria:** Learners can explain the idea, complete a relevant task and apply it to a familiar situation.\n- **Resources:** Textbook, locally available materials, board, charts and learner exercise books.\n\n## Lesson sequence\n\n| Stage | Suggested time | Teacher activities | Learner activities | Assessment |\n|---|---:|---|---|---|\n| Introduction | 5 min | Connect the topic to prior learning and a familiar experience. | Share ideas and ask questions. | Diagnostic oral questions. |\n| Exploration | 10 min | Demonstrate or present examples; guide safe investigation. | Observe, discuss and make predictions. | Targeted questions. |\n| Development | 15 min | Model the key process and facilitate guided practice. | Work individually or collaboratively on tasks. | Observation and feedback. |\n| Application | 7 min | Set a contextual problem or practical task. | Apply the learning and explain reasoning. | Task rubric/checklist. |\n| Closure | 3 min | Summarise and assign a short follow-up task. | State what they learned and identify questions. | Exit ticket. |\n\n## Differentiation and inclusion\n- Provide worked examples, visuals and guided steps for learners needing support.\n- Offer extension problems or independent investigation to learners ready for greater challenge.\n- Use accessible language, varied participation methods and locally available resources.\n\n## Teacher reflection\nWhat worked? What evidence showed learning? Who needs support? What will be adjusted next lesson?\n`;
  } else if (docType === "Lesson Notes") {
    body = `## Learning focus\nPrepare notes on the specific concept in ${subject} selected from the approved ${grade} curriculum design.\n\n## Key vocabulary\n- **Term 1:** Definition to be completed from the approved textbook/curriculum source.\n- **Term 2:** Definition to be completed from the approved textbook/curriculum source.\n- **Term 3:** Definition to be completed from the approved textbook/curriculum source.\n\n## Concept explanation\n1. Introduce the concept using a familiar Kenyan context.\n2. Explain the main principles in clear, sequenced steps.\n3. Include labelled diagrams, worked examples or demonstrations where appropriate.\n4. Connect the concept to practical applications and prior learning.\n\n## Learner activity\nAsk learners to discuss a real-life example, complete a short practical or written task, and explain their reasoning.\n\n## Check for understanding\n1. Define or describe the key concept in your own words.\n2. Give one relevant example from everyday life.\n3. Apply the concept to a new situation.\n\n## Common misconceptions and correction\nRecord misconceptions observed during the lesson and address each using a counter-example, demonstration or guided practice.\n`;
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

export async function generateTeachingDocument(raw: TeachingDocumentInput) {
  const input=inputSchema.parse(raw), ready=configured();
  if (!ready.length) {
    const content = localDocument(input);
    recordDiagnostic({level:"info",category:"ai",event:"Built-in document generated",message:"No external AI key configured; generated with the free built-in template engine."});
    return { content, provider:"Built-in free document generator", model:"local-template-v1" };
  }
  const failures:string[]=[];
  for (const provider of ready) {
    try {
      const content=await callProvider(provider,buildPrompt(input));
      recordDiagnostic({level:"info",category:"ai",event:"Document generated",message:`Generation succeeded using ${provider.name}`});
      return {content,provider:provider.name,model:provider.model};
    } catch (error) {
      const status=(error as any)?.status;
      const message=error instanceof Error?error.message:"Unknown provider error";
      failures.push(message);
      recordDiagnostic({level:"warning",category:"ai",event:"AI provider failed; trying fallback",message,code:String((error as any)?.code||"provider_error"),status});
    }
  }
  const content = localDocument(input);
  recordDiagnostic({level:"warning",category:"ai",event:"Using built-in generator fallback",message:`External AI providers failed (${failures.join("; ")}). A local editable document template was generated instead.`});
  return { content, provider:"Built-in free document generator (fallback)", model:"local-template-v1" };
}
