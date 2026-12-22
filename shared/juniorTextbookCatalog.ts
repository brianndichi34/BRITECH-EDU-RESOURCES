/**
 * Expanded Junior School (Grades 7–9) reference-textbook catalogue.
 *
 * Every title below was verified from a published source on 2026-12-22:
 * the KICD approved Grade 7 course-materials list (December 2022, via
 * published summaries), the KLB price list marking TopScholar titles
 * "(Approved)", and BookBasket grade lists. Titles are labelled
 * KICD-approved ONLY where the source supports that claim; the rest are
 * labelled reference textbooks with their source named. No title,
 * publisher or approval status is invented — series that could not be
 * verified for a grade (e.g. Streamline/Companion beyond Grade 7) are
 * deliberately absent and teachers can add them as teacher-added titles.
 */
import type { TextbookCatalogEntry } from "./textbookPicker";

const KICD_G7 = "KICD approved Grade 7 course materials, December 2022";
const KICD_G7_URL = "https://educationnewshub.co.ke/kicd-approved-grade-7-cbc-text-books-for-all-subjects/";
const KLB_APPROVED = "KLB price list — marked Approved (KICD)";
const KLB_URL = "https://klb.co.ke/wp-content/uploads/KLB%20PRICELIST%202027.pdf";
const ref = (grade: string) => `Reference textbook — BookBasket Grade ${grade} book list`;
const refUrl = (grade: string) => `https://books.bookbasket.co.ke/grade-${grade}`;

const book = (
  grade: string,
  subject: string,
  title: string,
  publisher: string,
  approval: "kicd-approved" | "reference",
  source: string,
  sourceUrl: string,
): TextbookCatalogEntry => ({ grade, subject, title, publisher, approval, source, sourceUrl });

export const juniorTextbookCatalog: TextbookCatalogEntry[] = [
  // ---- Grade 7 Integrated Science: full verified series range ----
  book("Grade 7", "Integrated Science", "Mentor Integrated Science Learner’s Book Grade 7", "Mentor", "reference", ref("7"), refUrl("7")),
  book("Grade 7", "Integrated Science", "Spotlight Integrated Science Learner’s Book Grade 7", "Spotlight", "reference", ref("7"), refUrl("7")),
  book("Grade 7", "Integrated Science", "Longhorn Integrated Science Learner’s Book Grade 7", "Longhorn", "reference", ref("7"), refUrl("7")),
  book("Grade 7", "Integrated Science", "Spark Integrated Science Learner’s Book Grade 7", "Storymoja", "kicd-approved", KICD_G7, KICD_G7_URL),
  book("Grade 7", "Integrated Science", "Smart Minds Integrated Science Learner’s Guide Grade 7", "EAEP", "kicd-approved", KICD_G7, KICD_G7_URL),
  book("Grade 7", "Integrated Science", "Streamline Integrated Science Learner’s Book Grade 7", "Pezi", "kicd-approved", KICD_G7, KICD_G7_URL),
  book("Grade 7", "Integrated Science", "Companion Integrated Science Learner’s Book Grade 7", "Malezi", "kicd-approved", KICD_G7, KICD_G7_URL),
  // Already in the main catalogue for Grade 7 Integrated Science:
  // Oxford Active, KLB Top Scholar, Distinction, MTP (Mountain Top), Bookmark.

  // ---- Grade 8 Integrated Science additions ----
  book("Grade 8", "Integrated Science", "KLB Top Scholar Integrated Science Learner’s Book Grade 8", "KLB", "kicd-approved", KLB_APPROVED, KLB_URL),
  book("Grade 8", "Integrated Science", "Longhorn Integrated Science Learner’s Book Grade 8", "Longhorn", "reference", ref("8"), refUrl("8")),
  book("Grade 8", "Integrated Science", "Smart Minds Integrated Science Learner’s Book Grade 8", "EAEP", "reference", ref("8"), refUrl("8")),
  book("Grade 8", "Integrated Science", "Spark Integrated Science Learner’s Book Grade 8", "Storymoja", "reference", "Reference textbook — Spark Grade 8 Integrated Science learner’s book cited by teacher-resource publishers", "https://mwalimufocus.co.ke/lesson-plans/14351/grade-8-rationalized-integrated-science-lesson-plans-term-1-2027-spark/"),
  // Already listed Grade 8: Oxford Active, Mentor, Spotlight, Distinction,
  // MTP, Bookmark, Moran, Summit.

  // ---- Grade 9 Integrated Science additions ----
  book("Grade 9", "Integrated Science", "KLB Top Scholar Integrated Science Learner’s Book Grade 9", "KLB", "reference", ref("9"), refUrl("9")),
  // Already listed Grade 9: Oxford Active, Mentor, Spotlight, Longhorn,
  // Spark, Smart Minds, Distinction, MTP, Bookmark and others.

  // ---- Other Junior subjects: verified gaps filled ----
  book("Grade 7", "English", "Smart Minds English Learner’s Book Grade 7", "EAEP", "kicd-approved", KICD_G7, KICD_G7_URL),
  book("Grade 7", "Kiswahili", "Longhorn Mwanga wa Kiswahili Kitabu cha Mwanafunzi Gredi ya 7", "Longhorn", "kicd-approved", KICD_G7, KICD_G7_URL),
  book("Grade 7", "Kiswahili", "Stadi za Kiswahili Kitabu cha Mwanafunzi Gredi ya 7", "Moran", "reference", ref("7"), refUrl("7")),
  book("Grade 7", "Christian Religious Education", "Mentor Christian Religious Education Learner’s Book Grade 7", "Mentor", "reference", ref("7"), refUrl("7")),
  book("Grade 7", "Christian Religious Education", "Oxford Alive Christian Religious Education Learner’s Book Grade 7", "Oxford University Press", "reference", ref("7"), refUrl("7")),
  book("Grade 7", "Creative Arts and Sports", "Spotlight Creative Arts and Sports Learner’s Book Grade 7", "Spotlight", "reference", ref("7"), refUrl("7")),
  book("Grade 7", "Pre-Technical Studies", "Mentor Pre-Technical Studies Learner’s Book Grade 7", "Mentor", "kicd-approved", KICD_G7, KICD_G7_URL),
  book("Grade 7", "Pre-Technical Studies", "Spotlight Pre-Technical Studies Learner’s Book Grade 7", "Spotlight", "reference", ref("7"), refUrl("7")),
  book("Grade 7", "Pre-Technical Studies", "KLB Top Scholar Pre-Technical Studies Learner’s Book Grade 7", "KLB", "reference", ref("7"), refUrl("7")),
  book("Grade 8", "English", "Smart Minds English Learner’s Book Grade 8", "EAEP", "reference", ref("8"), refUrl("8")),
  book("Grade 8", "English", "Longhorn English Learner’s Book Grade 8", "Longhorn", "reference", ref("8"), refUrl("8")),
  book("Grade 8", "Kiswahili", "Longhorn Mwanga wa Kiswahili Kitabu cha Mwanafunzi Gredi ya 8", "Longhorn", "reference", ref("8"), refUrl("8")),
  book("Grade 8", "Creative Arts and Sports", "Spotlight Creative Arts and Sports Learner’s Book Grade 8", "Spotlight", "reference", ref("8"), refUrl("8")),
];
