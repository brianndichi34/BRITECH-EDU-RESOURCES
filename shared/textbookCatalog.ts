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

/**
 * Contents page data for auto-selecting the required page by textbook +
 * strand/sub-strand.
 *
 * Research note (2026-12-21): KLB does not publish tables of contents
 * with print page numbers for Visionary/Excelling/Skillgrow titles
 * (KLB shop and 2026/2027 price lists checked; Opiq ebook host gives
 * chapter order without print pages; Google Books/bookshops have no
 * previews). The entries below are therefore scheme/record-of-work
 * CITED page ranges for the named book, taken verbatim from the cited
 * source URL — not a publisher TOC. Revised/rationalised editions may
 * paginate differently, so the UI tells teachers to check their
 * edition and lets them edit. Titles not listed here have no verified
 * page data: auto-select uses teacher-supplied contents instead and
 * never guesses.
 */
const citedContents: Record<string, { sourceUrl: string; entries: Array<[chapter: string, topic: string, pages: string]> }> = {
  // Source: published Grade 5 Mathematics scheme citing KLB Visionary
  // Mathematics Learner's Book Grade 5 pages per unit.
  "Grade 5|Mathematics": {
    sourceUrl: "https://schemesofwork.com/generate-pdf?preview&scheme_id=763222",
    entries: [
      ["Unit 1", "Whole Numbers", "1–27"],
      ["Unit 2", "Addition", "28–38"],
      ["Unit 3", "Subtraction", "39–48"],
      ["Unit 4", "Multiplication", "49–56"],
      ["Unit 5", "Division", "57–68"],
      ["Unit 6", "Fractions", "69–80"],
      ["Unit 7", "Decimals", "81–91"],
      ["Unit 8", "Length", "92–105"],
      ["Unit 9", "Area", "106–118"],
      ["Unit 10", "Volume", "119–126"],
      ["Unit 11", "Capacity", "127–143"],
    ],
  },
  // Source: published Grade 4 Mathematics scheme citing KLB Visionary
  // Mathematics Learner's Book Grade 4 pages (partial coverage).
  "Grade 4|Mathematics": {
    sourceUrl: "https://schemesofwork.com/generate-pdf?preview&scheme_id=755521",
    entries: [
      ["Measurement", "Length", "78–82"],
      ["Measurement", "Area", "91–101"],
      ["Measurement", "Mass", "102–106"],
      ["Measurement", "Volume", "107–111"],
      ["Measurement", "Capacity", "113–118"],
      ["Measurement", "Time", "119–125"],
      ["Measurement", "Money", "130–134"],
    ],
  },
  // Source: published Grade 6 Social Studies Term 1 scheme citing KLB
  // Visionary Social Studies Learner's Book Grade 6 pages.
  "Grade 6|Social Studies": {
    sourceUrl: "https://newsblaze.co.ke/free-grade-6-social-studies-schemes-of-work-term-1-2-and-3-2/",
    entries: [
      ["Environment and Resources", "Position and size of Eastern African countries", "1–8"],
      ["Environment and Resources", "Main physical features", "12–23"],
      ["Environment and Resources", "Climatic regions", "27–33"],
      ["Environment and Resources", "Vegetation", "34–41"],
      ["People and Relationships", "Historic built environments", "42–47"],
      ["People and Relationships", "Language groups", "50–59"],
      ["People and Relationships", "Population distribution", "66–67"],
      ["Citizenship", "Culture and social organisation", "69–71"],
    ],
  },
  // Source: published Grade 5 IRE scheme citing KLB Visionary IRE
  // Learner's Book Grade 5 pages (opening units).
  "Grade 5|Islamic Religious Education": {
    sourceUrl: "https://schemesofwork.com/generate-pdf?preview&scheme_id=1403379",
    entries: [
      ["Qur'an", "Surah Al-Kauthar", "1–4"],
      ["Qur'an", "Surah Al-Maun", "5–10"],
      ["Qur'an", "Surah Al-Quraysh", "10–15"],
      ["Qur'an", "Surah Al-Fil", "15–20"],
      ["Hadith", "Hadith", "21–36"],
      ["Pillars of Iman", "Attributes of Allah", "37–52"],
    ],
  },
  // Source: published Grade 6 IRE scheme citing KLB Visionary IRE
  // Learner's Book Grade 6 pages (opening units).
  "Grade 6|Islamic Religious Education": {
    sourceUrl: "https://educationnewshub.co.ke/free-grade-6-ire-schemes-of-work-term-1-2-and-3/",
    entries: [
      ["Qur'an", "Surah Al-Humaza", "1–4"],
      ["Qur'an", "Surah Al-Asr", "5–10"],
      ["Qur'an", "Surah At-Takathur", "10–15"],
      ["Qur'an", "Surah At-Qariah", "15–20"],
      ["Hadith", "Hadith", "21–34"],
    ],
  },
  // Source: rationalised Grade 4 IRE scheme citing KLB Visionary IRE
  // Learner's Book Grade 4 pages (Pillars of Iman fragment).
  "Grade 4|Islamic Religious Education": {
    sourceUrl: "https://teacher.co.ke/wp-content/uploads/2026/11/grade-4-ire-term-2-rationalized-schemes-of-work-2027-klb-visionary.docx",
    entries: [
      ["Pillars of Iman", "Attributes of Allah", "45–51"],
      ["Pillars of Iman", "Angels and their duties", "52–56"],
      ["Pillars of Iman", "Prophets mentioned in the Quran", "56–59"],
    ],
  },
};

for (const entry of primarySeniorTextbookCatalog) {
  const cited = citedContents[`${entry.grade}|${entry.subject}`];
  if (cited) {
    entry.contents = cited.entries.map(([chapter, topic, pages]) => ({ chapter, topic, pages }));
    entry.contentsSourceUrl = cited.sourceUrl;
  }
}
