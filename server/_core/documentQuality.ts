import { generateTeachingDocument as generateBase, type TeachingDocumentInput } from "./aiProviders";
import { generateAutomaticScheme } from "./automaticSchemeEngine";

type QualityCheck = { label: string; passed: boolean; detail: string };

function inspectDocument(input: TeachingDocumentInput, content: string): QualityCheck[] {
  const text = content.toLowerCase();
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  const checks: QualityCheck[] = [
    { label: "Substantial content", passed: words >= (input.docType.toLowerCase().includes("scheme") ? 350 : 160), detail: `${words} words` },
    { label: "Clear document structure", passed: /^\s*#\s+\S/m.test(content) && /^\s*##\s+\S/m.test(content), detail: "Title and section headings" },
    { label: "Grade and subject context", passed: text.includes(input.grade.toLowerCase()) && text.includes(input.subject.toLowerCase()), detail: "Selected grade and learning area" },
    { label: "Learning outcomes or purpose", passed: /learning outcome|learning intention|purpose|objective|success criteria/.test(text), detail: "Purpose and intended learning" },
    { label: "Assessment evidence", passed: /assessment|evidence|rubric|checklist|exit ticket/.test(text), detail: "Assessment and evidence" },
    { label: "Learner-centred activities", passed: /learner activit|learning experien|group work|discussion|investigat|practice/.test(text), detail: "Learner participation" },
    { label: "Inclusive learning", passed: /differentiat|inclusion|adaptation|support|accessib/.test(text), detail: "Learner support and inclusion" },
    { label: "Learning resources", passed: /resource|materials|textbook|equipment/.test(text), detail: "Resources and materials" },
    { label: "Kenyan classroom relevance", passed: /kenya|local|community|home|school/.test(text), detail: "Relevant local context" },
    { label: "Teacher review", passed: /teacher reflection|teacher remarks|review|follow-up|next step/.test(text), detail: "Reflection and follow-up" },
    { label: "Curriculum accuracy caution", passed: /verify|kicd|curriculum design|teacher to confirm/.test(text), detail: "No unsupported claim of official curriculum wording" },
    { label: "Readable formatting", passed: /\n\s*(\||[-*]\s|\d+\.)/.test(content), detail: "Lists or tables" },
    { label: "Practical application", passed: /apply|application|practical|demonstrat|real-life|real life/.test(text), detail: "Application beyond recall" },
    { label: "Competency development", passed: /competenc|critical thinking|communication|collaboration|creativity/.test(text), detail: "Relevant competencies" },
    { label: "Values and responsibility", passed: /values|respect|responsibility|integrity|care/.test(text), detail: "Values where appropriate" },
    { label: "Contemporary issues", passed: /pci|pertinent|contemporary|safety|environment|health/.test(text), detail: "Relevant contemporary issues" },
    { label: "Clear teacher actions", passed: /teacher/.test(text), detail: "Actionable teacher guidance" },
    { label: "Clear learner actions", passed: /learner|student|pupil/.test(text), detail: "Actionable learner guidance" },
    { label: "No empty template shell", passed: !/lorem ipsum|insert content here|\[insert|to be completed from the approved textbook/.test(text), detail: "Avoids empty placeholder-only output" },
  ];

  const type = input.docType.toLowerCase();
  if (type.includes("scheme")) {
    const expectedHeader = "| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | T/L AIDS | ASSESSMENT | REMARKS |";
    const tableRows = content.split("\n").filter(line => line.trim().startsWith("|") && line.trim().endsWith("|"));
    const hasBlankRemarks = tableRows.length >= 3 && tableRows.slice(2).every(line => /\|\s*\|\s*$/.test(line));
    checks.push(
      { label: "Week and lesson allocation", passed: /week/.test(text) && /lesson/.test(text), detail: "Sequenced weekly/lesson planning" },
      { label: "Exact ten-column scheme layout", passed: content.includes(expectedHeader), detail: "The ten required columns appear in the correct order" },
      { label: "Standard lesson objective wording", passed: /by the end of the lesson, the learner should be able to:/i.test(text), detail: "Objectives use the required learner-centred wording" },
      { label: "Blank teacher remarks", passed: hasBlankRemarks, detail: "Every lesson REMARKS cell is empty" },
    );
  } else if (type.includes("lesson plan")) {
    checks.push(
      { label: "Timed lesson sequence", passed: /min|minutes/.test(text) && /introduction/.test(text) && /closure/.test(text), detail: "Timed lesson stages" },
      { label: "Success criteria", passed: /success criteria|learners can/.test(text), detail: "Observable success criteria" },
    );
  } else if (type.includes("lesson notes")) {
    checks.push(
      { label: "Concept explanation", passed: /concept explanation|explanation|key concepts/.test(text), detail: "Explained subject content" },
      { label: "Vocabulary and examples", passed: /vocabulary/.test(text) && /example/.test(text), detail: "Key terms and examples" },
      { label: "Practice questions", passed: /question|activity|exercise/.test(text), detail: "Learner practice" },
    );
  } else if (type.includes("record of work")) {
    checks.push(
      { label: "Implementation record table", passed: content.includes("|") && /date/.test(text) && /content covered|lesson/.test(text), detail: "Record of work fields" },
    );
  }
  return checks;
}

function criticalFailures(input: TeachingDocumentInput, checks: QualityCheck[]) {
  const required = ["Substantial content", "Clear document structure", "Grade and subject context", "Assessment evidence", "No empty template shell"];
  const type = input.docType.toLowerCase();
  if (type.includes("scheme")) required.push("Week and lesson allocation", "Exact ten-column scheme layout", "Standard lesson objective wording", "Blank teacher remarks");
  if (type.includes("lesson plan")) required.push("Timed lesson sequence", "Success criteria");
  if (type.includes("lesson notes")) required.push("Concept explanation", "Vocabulary and examples");
  if (type.includes("record of work")) required.push("Implementation record table");
  return checks.filter(c => required.includes(c.label) && !c.passed);
}

export async function generateQualityTeachingDocument(input: TeachingDocumentInput) {
  const first = await generateBase(input);
  let content = first.content;
  let provider = first.provider;
  let model = first.model;
  let checks = inspectDocument(input, content);
  let repaired = false;
  const failures = criticalFailures(input, checks);

  if (failures.length && !first.provider.toLowerCase().includes("built-in")) {
    const repairInstructions = [
      "QUALITY-CONTROL REVISION REQUIRED: Rewrite and improve the complete document, not just a note about the problems.",
      `Correct these failed checks: ${failures.map(f => f.label).join(", ")}.`,
      "Produce a complete, classroom-usable document with the selected grade and learning area clearly stated.",
      "Preserve any official curriculum outcomes supplied in the generation instructions. Keep teacher-developed lesson focuses separate from official outcomes. If an official outcome is not supplied, use a clearly labelled practical lesson focus; do not insert a generic verification warning into the finished scheme. Never invent dates, textbook pages or assessment rules.",
      "Avoid empty placeholders. Give concrete, editable examples and practical learner tasks. Preserve the teacher's selected curriculum scope and constraints.",
    ].join("\n");
    const second = await generateBase({
      ...input,
      additionalInstructions: [input.additionalInstructions, repairInstructions].filter(Boolean).join("\n\n").slice(0, 4000),
    });
    const secondChecks = inspectDocument(input, second.content);
    if (criticalFailures(input, secondChecks).length < failures.length || second.content.length > content.length) {
      content = second.content;
      provider = second.provider;
      model = second.model;
      checks = secondChecks;
      repaired = true;
    }
  }

  if (input.docType.toLowerCase().includes("scheme") && criticalFailures(input, checks).length) {
    const fallback = generateAutomaticScheme(input);
    return {
      ...fallback,
      quality: { ...fallback.quality, note: "An AI provider did not meet the required scheme layout checks, so BRITECH automatically used its built-in curriculum engine to preserve the ten-column format and blank remarks." },
    };
  }

  const passed = checks.filter(c => c.passed).length;
  return {
    content,
    provider,
    model,
    quality: {
      score: Math.round((passed / checks.length) * 100),
      passed,
      total: checks.length,
      repaired,
      checks,
      note: "Automated structural review only. A teacher must verify subject accuracy and the current official curriculum design before classroom use.",
    },
  };
}
