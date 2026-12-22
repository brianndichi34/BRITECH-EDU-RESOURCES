/**
 * Deep revision-book expansion for student notes (original BRITECH
 * wording). Builds long, specific sections from a content pack:
 * introduction, classification, step-by-step process, comparison,
 * diagram explanation, model examination Q&A and a revision drill.
 * Nothing here is copied from reference notes or websites.
 */
import type { NotesPack } from "./notesDetail";

export type ExpansionInput = {
  subject: string;
  grade: string;
  topic: string;
  strand: string;
  vocabulary: Array<[string, string]>;
  pack?: NotesPack | null;
  diagramTitle: string;
  diagramLabels: string[];
  diagramHook: string;
  photoTitles: string[];
  example: string;
  young: boolean;
  senior: boolean;
};

const hl = (text: string) => `==${text}==`;
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const stripEnd = (text: string) => text.replace(/\.\s*$/, "");

export function detailedExpansion(input: ExpansionInput): string {
  const { topic, subject, grade, pack, vocabulary } = input;
  const t = topic.toLowerCase();
  const terms = vocabulary.slice(0, 6);
  const termNames = terms.map(([word]) => word);
  const subtopics = pack?.subtopics ?? [];
  const causes = pack?.causes ?? [];
  const effects = pack?.effects ?? [];
  const definition = pack?.definition ?? `${topic} is an important part of ${subject} built on ${termNames.slice(0, 4).join(", ")}.`;

  const intro = [
    `${topic} is not a topic to memorise as one short definition. In ${grade} ${subject}, you are expected to ${hl(`define ${t}, name its parts or types, explain how it works, give Kenyan examples, and apply it to a new situation`)}. This section therefore builds the idea slowly: first the meaning, then the classification, then the process step by step, then a comparison, and finally model examination answers. Read it once for understanding, copy the highlighted points and headings into your exercise book, and then test yourself with the questions at the end without looking at the answers.`,
    `Start with the definition and keep returning to it: ${definition} Every other point in this section is an explanation of that sentence. When you meet a new word — ${termNames.slice(0, 4).join(", ")} — stop, read its meaning in the key words list, and say it aloud in your own sentence before you continue. Learners who can use the vocabulary correctly almost always score higher, because the examiner can see exactly what they mean.`,
    `Connect the topic to what you already know from home and school. A useful picture is ${input.example}. As you read, keep asking three questions: What is happening? Why is it happening? What would happen if one part changed or was missing? Those three questions turn reading into understanding, and they are the same questions examinations ask in different words: define, explain, give reasons, compare, and suggest.`,
    causes.length
      ? `The background to ${t} matters. ${causes[0]} ${causes[1] ?? ""} Understanding these causes helps you predict results instead of guessing them. In an examination, a cause must be linked to its effect with a word such as because, therefore or as a result; a list of causes with no link earns fewer marks than two causes explained well.`
      : `The background to ${t} matters because every result has a cause. When you explain ${t}, always link a cause to its effect with because, therefore or as a result. A list with no links earns fewer marks than two points explained well.`,
    effects.length
      ? `The results also matter in daily life. ${effects[0]} ${effects[1] ?? ""} Notice that the effects reach beyond the classroom: they affect health, income, safety, the environment or the quality of work, depending on the topic. A strong answer names the effect, says who or what is affected, and explains how.`
      : `The results of ${t} reach beyond the classroom into daily life at home, at school and in the community. A strong answer names the effect, says who or what is affected, and explains how.`,
  ];

  const classification = subtopics.length
    ? subtopics.map((sub, index) => {
        const points = sub.points;
        return `- **${String.fromCharCode(97 + index)}. ${sub.title}** — ${points[0]} ${points[1] ?? ""} ${points[2] ?? ""} Remember this part by its key action or feature, and be ready to give one example of ${lower(sub.title)} and one reason it is done that way.`;
      })
    : terms.slice(0, 4).map(([word, meaning], index) =>
        `- **${String.fromCharCode(97 + index)}. ${word}** — ${meaning} In ${t}, ${word} must be recognised in examples, used in explanations, and distinguished from ${terms[(index + 1) % Math.max(1, terms.length)]?.[0] ?? "related ideas"}.`);

  const processSteps = subtopics.length
    ? subtopics.map((sub, index) => `${index + 1}. **${sub.title}.** ${sub.points.join(" ")}`)
    : terms.slice(0, 4).map(([word, meaning], index) => `${index + 1}. **${word}.** ${meaning} Apply this step carefully before moving to the next one, and check your work against the definition of ${t}.`);

  const comparisonRows = subtopics.length >= 2
    ? [
        `- **Similarity:** ${subtopics[0].title} and ${subtopics[1].title} both belong to ${t} and both depend on ${termNames[0] ?? t} being understood correctly.`,
        `- **Difference:** ${subtopics[0].title} is mainly about ${lower(stripEnd(subtopics[0].points[0]))}, while ${subtopics[1].title} is mainly about ${lower(stripEnd(subtopics[1].points[0]))}.`,
        `- **Choice:** choose the method or part that fits the situation, the materials available, safety and cost — and state your reason. Examiners reward a justified choice more than a named choice.`,
        subtopics[2]
          ? `- **Common confusion:** learners mix up ${subtopics[1].title} and ${subtopics[2].title}. Separate them by asking: what is done, where is it done, and what result is expected?`
          : `- **Common confusion:** learners state a definition when the question asks for an explanation. Always add a reason and an example.`,
      ]
    : [
        `- **Similarity:** all parts of ${t} use the same key words: ${termNames.slice(0, 4).join(", ")}.`,
        `- **Difference:** each part has its own meaning, example and use; learn them separately before combining them.`,
        `- **Choice:** in a question, first identify which part of ${t} is being asked about, then answer only that part fully.`,
      ];

  const diagramExplanation = [
    `From the diagram (${input.diagramTitle}), first read the title, then follow the labels in order: ${input.diagramLabels.join("; ")}. Do not copy the picture blindly. For each label, say what it is, where it is found, and what it does. ${hl(input.diagramHook)} That sentence is the memory hook: say it aloud, cover the labels, and try to name every part from memory. If you can label the diagram from memory and explain each label, you understand this sub-strand.`,
    input.photoTitles.length
      ? `Now study the real photograph${input.photoTitles.length > 1 ? "s" : ""}: ${input.photoTitles.join(" and ")}. A photograph shows the topic as it appears in real life, with real sizes, colours and surroundings. Observe carefully before reading the caption: name three things you can see, say how each one links to ${t}, and predict what would happen next in that scene. Examination questions often use a photograph or a real situation in exactly this way.`
      : `Where no photograph is shown, picture ${t} in a real place you know — ${input.example} — and name what you would see, hear, measure or do there. Turning an idea into a real scene makes it far easier to remember and to explain.`,
  ];

  const modelQA: Array<[string, string]> = [
    [
      `Define ${t}. (2 marks)`,
      `${definition} (One mark for the correct meaning, one mark for using a key word such as ${termNames[0] ?? t} accurately.)`,
    ],
    [
      `State four parts, types or methods in ${t}. (4 marks)`,
      subtopics.length
        ? `${subtopics.slice(0, 4).map(sub => sub.title).join("; ")}. (One mark for each correctly named part; do not repeat the same point in different words.)`
        : `${termNames.slice(0, 4).join("; ")}. (One mark for each correctly named point.)`,
    ],
    [
      `Explain two causes or factors and two effects or results in ${t}. (4 marks)`,
      causes.length && effects.length
        ? `Causes/factors: ${causes.slice(0, 2).join(" ")} Effects/results: ${effects.slice(0, 2).join(" ")} (Each point must be explained, not only named.)`
        : `Give two causes linked to ${termNames[0] ?? t} and ${termNames[1] ?? t}, then two results, each explained with because or therefore.`,
    ],
    [
      `Give one Kenyan example of ${t} and explain it. (3 marks)`,
      `Example: ${input.example}. A full answer names the example, points out ${termNames[0] ?? t} in it, and explains the result or benefit. A named example with no explanation earns only one mark.`,
    ],
    [
      input.senior
        ? `Evaluate ${t} in a real situation, giving strengths, weaknesses and a conclusion. (5 marks)`
        : `State two advantages and one challenge in ${t}, and suggest how the challenge can be solved. (4 marks)`,
      effects.length
        ? `Advantages: ${effects.slice(0, 2).join(" ")} Challenge: ${causes[causes.length - 1] ?? "poor practice reduces the benefit."} Solution: apply the correct method step by step, follow safety rules, keep records and seek expert advice where needed. End with a clear conclusion.`
        : `Name two benefits of ${t}, one real challenge, a practical solution, and a short conclusion that follows from your points.`,
    ],
  ];

  const drill = [
    `Write the definition of ${t} from memory, then check it against the highlighted definition. Correct any missing key word in a different colour.`,
    `List ${subtopics.length ? subtopics.map(sub => lower(sub.title)).join(", ") : termNames.slice(0, 4).join(", ")} without looking, then write one sentence explaining each.`,
    `Teach ${t} to a partner or to someone at home in two minutes, using the diagram labels: ${input.diagramLabels.slice(0, 4).join("; ")}.`,
    `Answer the model questions above in your exercise book, timed, then mark your work honestly using the model answers. Rewrite any answer that lost marks.`,
    `Finally, write three sentences: what ${t} is, why it matters in Kenya, and one thing you will do differently because of what you learned.`,
  ];

  if (input.young) {
    return [
      `#### Read and remember ${topic}.`,
      "",
      `Look at the picture and say the labels aloud: ${input.diagramLabels.join("; ")}. ${hl(input.diagramHook)}`,
      "",
      ...terms.slice(0, 4).map(([word, meaning]) => `- ${hl(`**${word}**`)} — ${meaning}`),
      "",
      `Think of ${input.example}. Tell a friend one thing about ${t}, draw it, and copy the highlighted words into your book.`,
    ].join("\n");
  }

  return [
    `#### Introduction — understanding ${topic} deeply.`,
    "",
    intro.join("\n\n"),
    "",
    `#### Classification / types / parts of ${topic} explained.`,
    "",
    classification.join("\n"),
    "",
    `#### Step-by-step process in ${topic}.`,
    "",
    processSteps.join("\n"),
    "",
    `#### Comparison — similarities, differences and choices in ${topic}.`,
    "",
    comparisonRows.join("\n"),
    "",
    `#### From the diagram and photograph.`,
    "",
    diagramExplanation.join("\n\n"),
    "",
    `#### Model examination questions and answers — ${topic}.`,
    "",
    modelQA.map(([q, a], i) => `${i + 1}. **${q}**\n   - Model answer: ${a}`).join("\n"),
    "",
    `#### Revision drill — master ${topic}.`,
    "",
    drill.map((item, i) => `${i + 1}. ${item}`).join("\n"),
  ].join("\n");
}
