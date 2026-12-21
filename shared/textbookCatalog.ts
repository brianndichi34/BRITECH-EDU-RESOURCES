import type { TextbookCatalogEntry } from "./textbookPicker";

/**
 * Sourced Primary and Senior School reference books.
 *
 * Every title below is listed as "(Approved)" — i.e. KICD-approved — in
 * the Kenya Literature Bureau (KLB) January 2026 price list, which marks
 * KICD-approved titles as "Approved": KLB Skillgrow (PP1–PP2), KLB
 * Visionary (Grades 1–6) and KLB Excelling (Senior School Grades 10–11)
 * Learner's Books. Source: https://klb.co.ke/wp-content/uploads/KLB-PRICE-LIST-2026.pdf
 *
 * Grade 12 Senior titles were not yet listed in that catalogue, and a few
 * learning areas (e.g. Hindu Religious Education, Indigenous Languages,
 * German/Mandarin in Primary) have no KLB title there; those keep using
 * the teacher-added exact-title flow, which must never block generation.
 */

const KLB_SOURCE = "KICD-approved (KLB 2026 price list)";
const KLB_SOURCE_URL = "https://klb.co.ke/wp-content/uploads/KLB-PRICE-LIST-2026.pdf";

function klbEntries(
  grades: string[],
  series: string,
  subjects: Array<[subject: string, titleSubject?: string]>,
): TextbookCatalogEntry[] {
  return grades.flatMap(grade =>
    subjects.map(([subject, titleSubject]) => ({
      grade,
      subject,
      title: `KLB ${series} ${titleSubject ?? subject} Learner's Book ${grade}`,
      publisher: "KLB",
      source: KLB_SOURCE,
      sourceUrl: KLB_SOURCE_URL,
    })),
  );
}

export const primarySeniorTextbookCatalog: TextbookCatalogEntry[] = [
  // Pre-Primary: KLB Skillgrow Learner's Books PP1–PP2.
  ...klbEntries(["PP1", "PP2"], "Skillgrow", [
    ["Language Activities", "Language Activities (English)"],
    ["Mathematical Activities"],
    ["Environmental Activities"],
    ["Creative Activities"],
  ]),
  // Lower Primary Grades 1–3: KLB Visionary Learner's Books.
  ...klbEntries(["Grade 1", "Grade 2", "Grade 3"], "Visionary", [
    ["English", "English Activities"],
    ["Kiswahili", "Kiswahili Language Activities"],
    ["Mathematical Activities"],
    ["Environmental Activities"],
    ["Creative Activities"],
    ["Christian Religious Education"],
    ["Islamic Religious Education", "Islamic Religious Activities"],
  ]),
  // Upper Primary Grades 4–6: KLB Visionary Learner's Books.
  ...klbEntries(["Grade 4", "Grade 5", "Grade 6"], "Visionary", [
    ["English"],
    ["Kiswahili"],
    ["Mathematics"],
    ["Science & Technology"],
    ["Social Studies"],
    ["Agriculture"],
    ["Creative Arts"],
    ["Christian Religious Education"],
    ["Islamic Religious Education"],
  ]),
  ...klbEntries(["Grade 4"], "Visionary", [["French"]]),
  // Senior School Grades 10–11: KLB Excelling Learner's Books, covering
  // STEM, Social Sciences and Arts and Sports Science pathway subjects.
  ...klbEntries(["Grade 10", "Grade 11"], "Excelling", [
    ["Agriculture"],
    ["Biology"],
    ["Chemistry"],
    ["Physics"],
    ["General Science"],
    ["Core Mathematics"],
    ["Essential Mathematics"],
    ["Computer Studies"],
    ["ICT"],
    ["Home Science"],
    ["Building and Construction"],
    ["Metal Work"],
    ["Woodwork", "Wood Work"],
    ["Aviation"],
    ["Electricity"],
    ["English"],
    ["Lugha ya Kiswahili", "Kiswahili"],
    ["Arabic"],
    ["French"],
    ["Christian Religious Education"],
    ["Islamic Religious Education"],
    ["Community Service Learning"],
    ["Business Studies"],
    ["History and Citizenship"],
    ["Geography"],
    ["Physical Education"],
    ["Sports and Recreation"],
    ["Music and Dance"],
    ["Theatre and Film"],
    ["Fine Arts"],
  ]),
];
