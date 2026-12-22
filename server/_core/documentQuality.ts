import { generateTeachingDocument as generateBase, type TeachingDocumentInput } from "./aiProviders";
import { generateAutomaticScheme } from "./automaticSchemeEngine";
import { cleanLearningResourcesCell, sanitizeGeneratedContent, showTextbookPagesFromInstructions, type SanitizeContentOptions } from "../../shared/schemeContent";

type QualityCheck = { label: string; passed: boolean; detail: string };

const genericAidLabels = new Set([
  "resources", "learning resources", "teaching resources", "teaching aids", "learning materials",
  "locally available materials", "appropriate materials", "digital resources", "textbook",
  "learner book", "learners book", "learners books", "approved textbook", "charts and posters", "chart", "charts", "poster", "posters", "digital device", "digital devices", "online resources",
]);

function conciseAidCell(value: string): string {
  const candidates = cleanLearningResourcesCell(value)
    .replace(/<br\s*\/?\s*>/gi, ";")
    .replace(/<[^>]*>/g, " ")
    .replace(/\*\*/g, "")
    .split(/[;\n•]+/)
    .map(item => item.replace(/^\s*(?:[-*]|\d+[.)])\s*/, "").replace(/^(?:T\/L aids?|learning resources?|resources?)\s*:\s*/i, "").trim())
    .filter(Boolean);
  const kept = candidates.filter(item => {
    const normalized = item.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!normalized || genericAidLabels.has(normalized)) return false;
    if (/\b(?:teacher|learners? will|use this|used to|to help|to support|for teaching|for demonstrating|prepare|display|explain|encourage|where appropriate|as needed|if available|select|ensure|should be|may include|such as|for example|e g)\b/i.test(item)) return false;
    if (/\b(?:general|various|relevant|appropriate|available)\s+(?:teaching|learning|classroom)?\s*(?:aids?|resources?|materials?)\b/i.test(item)) return false;
    return item.length <= 140;
  });
  return [...new Set(kept)].slice(0, 6).join("; ").slice(0, 260);
}

/** Enforces short, lesson-specific aids and keeps planned teacher remarks empty in scheme tables. */
export function enforceConciseSchemeColumns(content: string, options: SanitizeContentOptions = {}): string {
  const lines = sanitizeGeneratedContent(content, options).split("\n");
  let resourceIndex = -1;
  let remarksIndex = -1;
  let insideTable = false;
  return lines.map(line => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) {
      resourceIndex = -1;
      remarksIndex = -1;
      insideTable = false;
      return line;
    }
    const cells = trimmed.slice(1, -1).split("|").map(cell => cell.trim());
    const headerLabels = cells.map(cell => cell.replace(/[^a-z0-9]/gi, "").toLowerCase());
    const isHeader = headerLabels.some(cell => /^(?:tlaids?|teaching(?:and)?learningaids?|learningresources?)$/.test(cell));
    if (isHeader) {
      resourceIndex = headerLabels.findIndex(cell => /^(?:tlaids?|teaching(?:and)?learningaids?|learningresources?)$/.test(cell));
      remarksIndex = headerLabels.findIndex(cell => /^(?:teacher)?remarks?$/.test(cell));
      insideTable = true;
      return line;
    }
    if (!insideTable || cells.every(cell => /^:?-{3,}:?$/.test(cell))) return line;
    if (resourceIndex >= 0 && resourceIndex < cells.length) cells[resourceIndex] = conciseAidCell(cells[resourceIndex]);
    if (remarksIndex >= 0 && remarksIndex < cells.length) cells[remarksIndex] = "";
    return "| " + cells.join(" | ") + " |";
  }).join("\n");
}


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
    const expectedHeader = "| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | Learning Resources | ASSESSMENT | REMARKS |";
    const tableRows = content.split("\n").filter(line => line.trim().startsWith("|") && line.trim().endsWith("|"));
    const hasBlankRemarks = tableRows.length >= 3 && tableRows.slice(2).every(line => /\|\s*\|\s*$/.test(line));
    checks.push(
      { label: "Week and lesson allocation", passed: /week/.test(text) && /lesson/.test(text), detail: "Sequenced weekly/lesson planning" },
      { label: "Exact ten-column scheme layout", passed: content.includes(expectedHeader), detail: "The ten required columns appear in the correct order" },
      { label: "Standard lesson objective wording", passed: /by the end of the lesson, the learner should be able to:/i.test(text), detail: "Objectives use the required learner-centred wording" },
      { label: "Blank teacher remarks", passed: hasBlankRemarks, detail: "Every lesson REMARKS cell is empty" },
      ...(showTextbookPagesFromInstructions(input.additionalInstructions || "") ? [] : [{ label: "No textbook page numbers (teacher turned pages off)", passed: !/\bpp?\.\s*\d|\bpages?\s+\d/i.test(content), detail: "Book titles and materials only, no page citations" }]),
      { label: "No internal planning metadata in scheme", passed: !/auto-selected textbook pages|teacher-supplied reference|verified textbook reference data|page-matching guidance|in every lesson\/week row,? cite/i.test(content), detail: "Only clean resources reach preview and downloads" },
      { label: "Detailed lesson-specific Learning Resources", passed: tableRows.filter(line => /^\s*\|/.test(line)).slice(2).filter(line => !/\|\s*\|\s*$/.test(line)).every(line => {
        const cells = line.trim().slice(1, -1).split("|");
        const resources = (cells[7] || "").trim();
        return resources.length >= 8 && resources.length <= 280 && !/\b(?:teacher|learners? will|to help|to support|prepare|display|where appropriate|as needed|if available|such as|for example)\b/i.test(resources);
      }), detail: "Every teaching lesson lists concrete resource details without instructions or filler" },
    );
  } else if (type.includes("lesson plan")) {
    checks.push(
      { label: "Timed lesson sequence", passed: /min|minutes/.test(text) && /introduction/.test(text) && /closure/.test(text), detail: "Timed lesson stages" },
      { label: "Success criteria", passed: /success criteria|learners can/.test(text), detail: "Observable success criteria" },
    );
  } else if (type.includes("lesson notes")) {
    // Student notes: copyable learner format, no teacher-only sections.
    checks.push(
      { label: "Student notes cover and strands", passed: /complete notes — by britech/.test(text) && /strands covered/.test(text) && /strand 1[-:]/.test(text), detail: "BY BRITECH cover, STRANDS COVERED checklist, numbered strands" },
      { label: "Copyable bullet notes", passed: /detailed notes — read and copy/.test(text) && (content.match(/^\s*- /gm)?.length ?? 0) >= 20, detail: "Detailed bullet points learners can copy" },
      { label: "Key words and highlighted key points", passed: /key words to remember/.test(text) && (content.match(/==/g)?.length ?? 0) >= 6 && !/\| word \/ phrase \|/.test(text) && !/## glossary/.test(text), detail: "Key words inside the notes with meanings, key points highlighted, no vocabulary/glossary tables" },
      { label: "Coloured figure with memory hook", passed: /data:image\/svg\+xml|commons\.wikimedia\.org/.test(text) && /remember:/.test(text), detail: "Labelled diagram/photo with caption" },
      { label: "Check yourself and assignment", passed: /check yourself/.test(text) && /assignment/.test(text) && /revision questions/.test(text) && /exam tips/.test(text), detail: "Q&A, strand assignment, revision and exam tips" },
      { label: "No teacher-only sections", passed: !/specific learning outcomes|core competencies|organisation of learning|teacher activity|assessment approaches|scheme-linked lesson coverage|answer guide for the teacher/.test(text), detail: "Written for learners, not a lesson plan" },
    );
  } else if (type.includes("record of work")) {
    checks.push(
      { label: "Implementation record table", passed: content.includes("|") && /date/.test(text) && /content covered|lesson/.test(text), detail: "Record of work fields" },
    );
  }
  return checks;
}

function criticalFailures(input: TeachingDocumentInput, checks: QualityCheck[]) {
  const type = input.docType.toLowerCase();
  const required = ["Substantial content", "Clear document structure", "Grade and subject context", "No empty template shell"];
  if (!type.includes("lesson notes")) required.push("Assessment evidence");
  if (type.includes("scheme")) required.push("Week and lesson allocation", "Exact ten-column scheme layout", "Standard lesson objective wording", "Blank teacher remarks");
  if (type.includes("lesson plan")) required.push("Timed lesson sequence", "Success criteria");
  if (type.includes("lesson notes")) required.push("Student notes cover and strands", "Copyable bullet notes", "Key words and highlighted key points", "Check yourself and assignment", "No teacher-only sections");
  if (type.includes("record of work")) required.push("Implementation record table");
  return checks.filter(c => required.includes(c.label) && !c.passed);
}

export async function generateQualityTeachingDocument(input: TeachingDocumentInput) {
  const first = await generateBase(input);
  const pageOptions: SanitizeContentOptions = { showTextbookPages: showTextbookPagesFromInstructions(input.additionalInstructions || "") };
  let content = input.docType.toLowerCase().includes("scheme") ? enforceConciseSchemeColumns(first.content, pageOptions) : sanitizeGeneratedContent(first.content, pageOptions);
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
    const secondContent = input.docType.toLowerCase().includes("scheme") ? enforceConciseSchemeColumns(second.content, pageOptions) : sanitizeGeneratedContent(second.content, pageOptions);
    const secondChecks = inspectDocument(input, secondContent);
    if (criticalFailures(input, secondChecks).length < failures.length || second.content.length > content.length) {
      content = secondContent;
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
