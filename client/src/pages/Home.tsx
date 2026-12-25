import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { EmailLoginDialog } from "@/components/EmailLoginDialog";
import { BrandLogo } from "@/components/BrandLogo";
import { TeacherToolkit } from "@/components/TeacherToolkit";
import RealKnecPastPapers from "@/components/RealKnecPastPapers";
import ExamGenerator, { type ExamSelection } from "@/components/ExamGenerator";
import ExploreResources from "@/components/ExploreResources";
import { exploreTargetFor, parseExploreParams, serializeExploreParams, type ExploreTarget } from "@shared/exploreResources";
import PdfDocumentPreview from "@/components/PdfDocumentPreview";
import OfficialKnecPreview from "@/components/OfficialKnecPreview";
import BritechLoadingTap from "@/components/BritechLoadingTap";
import SchoolCalendarDashboard from "@/components/SchoolCalendarDashboard";
import { encodeOfficialKnecSelection, officialKnecTitle, type OfficialKnecSelection } from "@shared/knecPastPapers";
import { generateOfflineDocumentResource } from "@/lib/offlineLessonGenerator";
import { academicYearOptions, dedupeRecentDocuments, defaultSubjectForLevel, isDuplicateCalendarEvent, isRestorableSelection, normalizeKenyanPhone, normalizeSingleLearningArea, normalizeTermDates, sanitizeSchoolEvents, validatePathwaySelection, validateScheduleWeeks } from "@shared/workspaceGuards";
import { autoSelectTermContent, automaticSelectionNeedsFill, restoredAutomaticTermCoverage, resolvePlanTopics, subtopicsForStrand, toggleStrandSelection, toggleSubStrandSelection, topicGroupsForStrands, usesGenericCoverageSteps } from "@shared/topicSelection";
import { calendarBreaksText, calendarDatesText, calendarSummary, publicHolidaysInTerm, schoolCalendarFor } from "@shared/schoolCalendar";
import { primarySeniorTextbookCatalog } from "@shared/textbookCatalog";
import { juniorTextbookCatalog } from "@shared/juniorTextbookCatalog";
import { dashboardCardAnimationDuration, dashboardCardContainerClass, normalizeDashboardCardSettings } from "@shared/dashboardCards";
import { truncatePreview, normalizePreviewSettings } from "@shared/uploadedNotes";
import { USER_SETTINGS_KEY, DEFAULT_USER_SETTINGS, normalizeUserSettings, mergeUserSettings, settingsFromLocalStorage, type UserSettings } from "@shared/userSettings";
import { GENERATION_MODES, generationModeLabel, normalizeGenerationMode, type GenerationMode } from "@shared/aiPolish";
import { doubleLessonOptions, doubleLessonsPlanningText, doubleLessonsSummary, normalizeDoubleLessons, toggleDoubleLesson } from "@shared/doubleLessons";
import { parseSchemeCellSegments, parseSchemePreview, sanitizeGeneratedContent, schemeCompleteness, schemeRowStats, showTextbookPagesFromInstructions, stripTextbookPageCitations } from "@shared/schemeContent";
import { autoTextbookPages, filterTextbooks, parseShowTextbookPagesPreference, SHOW_TEXTBOOK_PAGES_STORAGE_KEY, parseTeacherAddedTextbooks, pruneTextbookSelection, normalizeTextbookPageReference, resolveAutoInsertedPage, validateTextbookPageReference, type TextbookCatalogEntry } from "@shared/textbookPicker";
import {
  ArrowRight, BookOpen, CalendarDays, Check, ChevronDown, CircleHelp, ClipboardCheck,
  Clock3, Download, FileText, FlaskConical, GraduationCap, LayoutDashboard, LockKeyhole,
  Menu, Pencil, Plus, Printer, RefreshCw, Search, Send, ShieldCheck, Sparkles, Table2,
  UserRound, WalletCards, X, LogOut
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Streamdown } from "streamdown";

type Level = "Primary School" | "Junior School" | "Senior School";
type Pathway = "STEM" | "Social Sciences" | "Arts and Sports Science";
type SchemeDocumentType = "Schemes of Work" | "Annual Teaching Plans";

const isSchemeDocumentType = (value: string): value is SchemeDocumentType => value === "Schemes of Work" || value === "Annual Teaching Plans";

const gradeOptions: Record<Level, string[]> = {
  "Primary School": ["Playgroup", "PP1", "PP2", "Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6"],
  "Junior School": ["Grade 7", "Grade 8", "Grade 9"],
  "Senior School": ["Grade 10", "Grade 11", "Grade 12"],
};

const subjects: Record<Level, Record<string, string[]>> = {
  "Primary School": {
    Playgroup: ["Language Activities", "Mathematical Activities", "Environmental Activities", "Creative Activities"],
    PP1: ["Language Activities", "Mathematical Activities", "Environmental Activities", "Creative Activities"],
    PP2: ["Language Activities", "Mathematical Activities", "Environmental Activities", "Creative Activities"],
    "Grade 1": ["English", "Kiswahili", "Mathematical Activities", "Environmental Activities", "Creative Activities", "Christian Religious Education", "Hindu Religious Education", "Islamic Religious Education", "Indigenous Languages"],
    "Grade 2": ["English", "Kiswahili", "Mathematical Activities", "Environmental Activities", "Creative Activities", "Christian Religious Education", "Hindu Religious Education", "Islamic Religious Education", "Indigenous Languages"],
    "Grade 3": ["English", "Kiswahili", "Mathematical Activities", "Environmental Activities", "Creative Activities", "Christian Religious Education", "Hindu Religious Education", "Islamic Religious Education", "Indigenous Languages"],
    "Grade 4": ["English", "Kiswahili", "Mathematics", "Agriculture", "Science & Technology", "Social Studies", "Creative Arts", "Christian Religious Education", "Hindu Religious Education", "Islamic Religious Education", "Indigenous Language", "Arabic", "French", "German", "Mandarin"],
    "Grade 5": ["English", "Kiswahili", "Mathematics", "Agriculture", "Science & Technology", "Social Studies", "Creative Arts", "Christian Religious Education", "Hindu Religious Education", "Islamic Religious Education", "Indigenous Language", "Arabic", "French", "German", "Mandarin"],
    "Grade 6": ["English", "Kiswahili", "Mathematics", "Agriculture", "Science & Technology", "Social Studies", "Creative Arts", "Christian Religious Education", "Hindu Religious Education", "Islamic Religious Education", "Indigenous Language", "Arabic", "French", "German", "Mandarin"],
  },
  "Junior School": {
    // Current KICD Junior School library: eight common learning areas,
    // religious education options and optional language learning areas.
    "Grade 7": ["English", "Kiswahili", "Mathematics", "Integrated Science", "Social Studies", "Agriculture", "Pre-Technical Studies", "Creative Arts and Sports", "Christian Religious Education", "Hindu Religious Education", "Islamic Religious Education", "Arabic", "French", "German", "Indigenous Language", "Mandarin"],
    "Grade 8": ["English", "Kiswahili", "Mathematics", "Integrated Science", "Social Studies", "Agriculture", "Pre-Technical Studies", "Creative Arts and Sports", "Christian Religious Education", "Hindu Religious Education", "Islamic Religious Education", "Arabic", "French", "German", "Indigenous Language", "Mandarin"],
    "Grade 9": ["English", "Kiswahili", "Mathematics", "Integrated Science", "Social Studies", "Agriculture", "Pre-Technical Studies", "Creative Arts and Sports", "Hindu Religious Education", "Islamic Religious Education", "Arabic", "French", "German", "Indigenous Language", "Mandarin"],
  },
  "Senior School": {
    "Grade 10": ["Core Mathematics", "English", "Kiswahili", "Biology", "Chemistry", "Physics"],
    "Grade 11": ["Core Mathematics", "English", "Kiswahili", "Biology", "Chemistry", "Physics"],
    "Grade 12": ["Core Mathematics", "English", "Kiswahili", "Biology", "Chemistry", "Physics"],
  },
};

const pathwaySubjects: Record<Pathway, string[]> = {
  STEM: ["Agriculture", "Biology", "Chemistry", "Physics", "General Science", "Core Mathematics", "Essential Mathematics", "Computer Studies", "ICT", "Home Science", "Building and Construction", "Metal Work", "Woodwork", "Aviation", "Electricity"],
  "Social Sciences": ["English", "Literature in English", "Indigenous Languages", "Lugha ya Kiswahili", "Fasihi ya Kiswahili", "Arabic", "French", "German", "Mandarin Chinese", "Christian Religious Education", "Islamic Religious Education", "Hindu Religious Education", "Community Service Learning", "Business Studies", "History and Citizenship", "Geography"],
  "Arts and Sports Science": ["Physical Education", "Sports and Recreation", "Music and Dance", "Theatre and Film", "Fine Arts", "English", "Literature in English", "Indigenous Languages", "Lugha ya Kiswahili", "Fasihi ya Kiswahili", "Arabic", "French", "German", "Mandarin Chinese"],
};
const pathwayDescriptions: Record<Pathway, string> = {
  STEM: "Science, Technology, Engineering and Mathematics — sciences, mathematics, applied sciences and technical studies.",
  "Social Sciences": "Languages and literature, humanities, citizenship, business studies and foreign languages.",
  "Arts and Sports Science": "Creative and performing arts, physical education, sports and related language and literature options.",
};

const strandOptions: Record<string, string[]> = {
  Mathematics: ["Numbers", "Algebra", "Measurement", "Geometry", "Data Handling and Probability"],
  English: ["Listening and Speaking", "Reading", "Writing", "Grammar in Use"],
  Kiswahili: ["Kusikiliza na Kuzungumza", "Kusoma", "Kuandika", "Sarufi"],
  "Integrated Science": ["Scientific Investigations", "Mixtures, Elements and Compounds", "Living Things and their Environment", "Force and Energy"],
  "Social Studies": ["Citizenship", "People and Relationships", "Environment and Resources"],
  Agriculture: ["Conservation of Resources", "Crop Production", "Livestock Production", "Food and Nutrition"],
  "Pre-Technical Studies": ["Foundations of Pre-Technical Studies", "Communication and Production", "Materials and Tools", "Technical Drawing"],
  "Creative Arts and Sports": ["Visual Arts", "Performing Arts", "Sports and Games"],
  "Christian Religious Education": ["The Bible", "Christian Living", "Christian Values"],
  "Hindu Religious Education": ["Beliefs and Teachings", "Hindu Practices", "Values and Relationships"],
  "Islamic Religious Education": ["Qur'an and Hadith", "Islamic Practices and Values", "Moral Development"],
  Arabic: ["Listening and Speaking", "Reading", "Writing"],
  French: ["Listening and Speaking", "Reading", "Writing"],
  German: ["Listening and Speaking", "Reading", "Writing"],
  Mandarin: ["Listening and Speaking", "Reading", "Writing"],
  "Indigenous Language": ["Listening and Speaking", "Reading", "Writing", "Culture and Oral Literature"],
  "Science & Technology": ["Living Things", "Matter", "Energy", "The Environment", "Digital Literacy"],
  "Language Activities": ["Listening and Speaking", "Reading Readiness", "Writing Readiness"],
  "Mathematical Activities": ["Numbers", "Measurement", "Geometry", "Data Handling"],
  "Environmental Activities": ["Myself and My Environment", "Living Things", "Weather and Seasons", "Care of the Environment"],
  "Creative Activities": ["Drawing and Colouring", "Music and Movement", "Modelling and Construction"],
  "Creative Arts": ["Visual Arts", "Performing Arts", "Sports and Games"],
  Biology: ["Cell Biology", "Ecology", "Genetics and Evolution", "Human Physiology"],
  Chemistry: ["Atomic Structure and Bonding", "Chemical Reactions", "Organic Chemistry", "Quantitative Chemistry"],
  Physics: ["Mechanics", "Waves and Optics", "Electricity and Magnetism", "Modern Physics"],
  "General Science": ["Living Things and their Environment", "Matter and Materials", "Force and Energy"],
  "Core Mathematics": ["Numbers and Algebra", "Geometry and Trigonometry", "Statistics and Probability", "Calculus Foundations"],
  "Essential Mathematics": ["Numbers and Finance", "Measurement", "Geometry", "Statistics and Probability"],
  "Computer Studies": ["Computer Systems", "Programming", "Data and Databases", "Networks and Internet"],
  ICT: ["Digital Devices", "Productivity Tools", "Internet and Communication", "Digital Citizenship"],
  "Home Science": ["Food and Nutrition", "Clothing and Textiles", "Home Management"],
  Geography: ["Physical Geography", "Human Geography", "Map Work and Fieldwork"],
  "History and Citizenship": ["Kenyan History", "African History", "Citizenship and Governance"],
  "Business Studies": ["Business Environment", "Entrepreneurship", "Accounting and Finance", "Marketing"],
  "Literature in English": ["Oral Literature", "Poetry", "Drama", "Prose and the Novel"],
  "Lugha ya Kiswahili": ["Kusikiliza na Kuzungumza", "Kusoma", "Kuandika", "Sarufi"],
  "Fasihi ya Kiswahili": ["Fasihi Simulizi", "Ushairi", "Tamthilia", "Riwaya na Hadithi Fupi"],
  "Physical Education": ["Athletics", "Ball Games", "Gymnastics and Movement", "Health and Fitness"],
  "Music and Dance": ["Music Theory and Performance", "Dance", "Appreciation"],
  "Theatre and Film": ["Acting and Stagecraft", "Scriptwriting", "Film Production"],
  "Fine Arts": ["Drawing and Painting", "Sculpture and Craft", "Art Appreciation"],
  "Community Service Learning": ["Identifying Community Needs", "Planning a Project", "Service and Reflection"],
  default: ["Foundation concepts", "Knowledge and understanding", "Skills and application", "Values and attitudes", "Project and performance"],
};
const subStrandOptions: Record<string, string[]> = {
  Numbers: ["Integers", "Fractions, decimals and percentages", "Ratio, rate and proportion", "Operations and patterns"],
  Algebra: ["Algebraic expressions", "Linear equations", "Sequences and patterns"],
  Measurement: ["Length, area and volume", "Time and money", "Units and conversions"],
  Geometry: ["Angles and plane figures", "Three-dimensional objects", "Construction and symmetry"],
  Reading: ["Comprehension", "Fluency", "Vocabulary", "Information texts"],
  Writing: ["Grammar in use", "Guided writing", "Functional and creative writing"],
  "Scientific Investigations": ["Laboratory safety", "Scientific investigations"],
  "Mixtures, Elements and Compounds": ["Mixtures", "Elements", "Compounds"],
  "Living Things and their Environment": ["The Cell", "Reproduction", "Ecological relationships"],
  "Force and Energy": ["Pressure", "Transformation of Energy", "Forces and motion"],
  "Conservation of Resources": ["Soil and water conservation", "Agro-biodiversity"],
  "Crop Production": ["Land preparation", "Crop establishment", "Crop management"],
  "Livestock Production": ["Animal nutrition", "Animal health", "Livestock management"],
  "Foundations of Pre-Technical Studies": ["Workshop safety", "Materials and tools", "Measurement"],
  "Communication and Production": ["Technical drawing", "Design process", "Entrepreneurship"],
  "Visual Arts": ["Drawing and design", "Painting", "Crafts"],
  "Performing Arts": ["Music", "Dance", "Drama"],
  "Sports and Games": ["Athletics", "Team games", "Movement skills"],
  default: ["Concept development", "Guided practice", "Independent application", "Assessment evidence", "Reflection"],
};

type ApprovedBook = TextbookCatalogEntry;

const approvedBookCatalog: ApprovedBook[] = [
  ...primarySeniorTextbookCatalog,
  ...juniorTextbookCatalog,
  // Primary (PP1–Grade 2) and Senior School Grade 10 titles carried over
  // from PR #11 with their recorded KICD sources. Grades/areas without an
  // embedded verified title use the teacher-added exact-title flow.
  { grade: "PP1", subject: "Language Activities", title: "Mentor Language Activities Learner’s Book PP1", publisher: "Mentor", source: "KICD approved course-material list (verify current edition)", sourceUrl: "https://kicd.ac.ke/cbc-materials/approved-cbc-course-materials/" },
  { grade: "PP1", subject: "Environmental Activities", title: "KLB Skillgrow Environmental Activities Learner’s Book PP1", publisher: "KLB", source: "KICD approved course-material list (verify current edition)", sourceUrl: "https://kicd.ac.ke/cbc-materials/approved-cbc-course-materials/" },
  { grade: "PP2", subject: "Christian Religious Education", title: "Longhorn Christian Religious Education Learner’s Book PP2", publisher: "Longhorn", source: "KICD approved course-material list (verify current edition)", sourceUrl: "https://kicd.ac.ke/cbc-materials/approved-cbc-course-materials/" },
  { grade: "PP2", subject: "Mathematical Activities", title: "First Steps Mathematical Activities Learner’s Book PP2", publisher: "Moran", source: "KICD approved course-material list (verify current edition)", sourceUrl: "https://kicd.ac.ke/cbc-materials/approved-cbc-course-materials/" },
  { grade: "Grade 1", subject: "English", title: "Oxford New Progressive Primary English Learner’s Book Grade 1", publisher: "Oxford", source: "KICD approved course-material list (verify current edition)", sourceUrl: "https://kicd.ac.ke/cbc-materials/approved-cbc-course-materials/" },
  { grade: "Grade 1", subject: "Kiswahili", title: "Kiswahili Angaza Shughuli za Kiswahili Kitabu cha Mwanafunzi Grade 1", publisher: "EAEP", source: "KICD approved course-material list (verify current edition)", sourceUrl: "https://kicd.ac.ke/cbc-materials/approved-cbc-course-materials/" },
  { grade: "Grade 2", subject: "Mathematical Activities", title: "Oxford Let’s Do Mathematical Activities Learner’s Book Grade 2", publisher: "Oxford", source: "KICD approved course-material list (verify current edition)", sourceUrl: "https://kicd.ac.ke/cbc-materials/approved-cbc-course-materials/" },
  { grade: "Grade 2", subject: "Christian Religious Education", title: "Our Faith Christian Religious Education Learner’s Book Grade 2", publisher: "Moran", source: "KICD approved course-material list (verify current edition)", sourceUrl: "https://kicd.ac.ke/cbc-materials/approved-cbc-course-materials/" },
  { grade: "Grade 10", subject: "Agriculture", title: "Healthy Planet Agriculture Learner’s Book Grade 10", publisher: "One Planet", source: "KICD approved Grade 10 course materials, June 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/11/LIST-APPROVED-GRADE-10-COURSE-MATERIALS-JUNE-2025.pdf" },
  { grade: "Grade 10", subject: "Agriculture", title: "MTP Agriculture Learner’s Book Grade 10", publisher: "MTP", source: "KICD approved Grade 10 course materials, June 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/11/LIST-APPROVED-GRADE-10-COURSE-MATERIALS-JUNE-2025.pdf" },
  { grade: "Grade 10", subject: "Core Mathematics", title: "Moran Core Mathematics Learner’s Book Grade 10", publisher: "Moran", source: "KICD approved Grade 10 course materials, June 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/11/LIST-APPROVED-GRADE-10-COURSE-MATERIALS-JUNE-2025.pdf" },
  { grade: "Grade 10", subject: "Core Mathematics", title: "Mentor Mathematics Learner’s Book Grade 10", publisher: "Mentor", source: "KICD approved Grade 10 course materials, June 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/11/LIST-APPROVED-GRADE-10-COURSE-MATERIALS-JUNE-2025.pdf" },
  { grade: "Grade 10", subject: "Core Mathematics", title: "Spotlight Core Mathematics Learner’s Book Grade 10", publisher: "Spotlight", source: "KICD approved Grade 10 course materials, June 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/11/LIST-APPROVED-GRADE-10-COURSE-MATERIALS-JUNE-2025.pdf" },
  { grade: "Grade 10", subject: "Geography", title: "Oxford Active Geography Learner’s Book Grade 10", publisher: "Oxford", source: "KICD approved Grade 10 course materials, June 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/11/LIST-APPROVED-GRADE-10-COURSE-MATERIALS-JUNE-2025.pdf" },
  { grade: "Grade 10", subject: "Physics", title: "Spotlight Physics Learner’s Book Grade 10", publisher: "Spotlight", source: "KICD approved Grade 10 course materials, June 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/11/APPROVED-GRADE-10-COURSE-MATERIALS-NOV.-2025.pdf" },
  { grade: "Grade 10", subject: "Physics", title: "Mentor Physics Learner’s Book Grade 10", publisher: "Mentor", source: "KICD approved Grade 10 course materials, June 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/11/APPROVED-GRADE-10-COURSE-MATERIALS-NOV.-2025.pdf" },
  { grade: "Grade 10", subject: "Computer Studies", title: "Oxford Active Computer Studies Learner’s Book Grade 10", publisher: "Oxford", source: "KICD approved Grade 10 course materials, June 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/11/APPROVED-GRADE-10-COURSE-MATERIALS-NOV.-2025.pdf" },
  { grade: "Grade 10", subject: "Computer Studies", title: "KLB Excelling Computer Studies Learner’s Book Grade 10", publisher: "KLB", source: "KICD approved Grade 10 course materials, June 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/11/APPROVED-GRADE-10-COURSE-MATERIALS-NOV.-2025.pdf" },
  { grade: "Grade 10", subject: "English", title: "Storymoja English Learner’s Book Grade 10", publisher: "Storymoja", source: "KICD approved Grade 10 course materials, June 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/11/APPROVED-GRADE-10-COURSE-MATERIALS-NOV.-2025.pdf" },
  { grade: "Grade 10", subject: "Lugha ya Kiswahili", title: "Moran Kiswahili Chanana Kitabu cha Mwanafunzi Gredi ya 10", publisher: "Moran", source: "KICD approved Grade 10 course materials, June 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/11/APPROVED-GRADE-10-COURSE-MATERIALS-NOV.-2025.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Access Mathematics Learners Book Grade 9", publisher: "Access", source: "KICD approved course materials, November 2024", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2024/11/LIST-OF-APPROVED-COURSE-MATERIALS-FOR-PP1-PP2-GRADE-1-4-9-NOVEMBER-2024.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Spotlight Mathematics Learner’s Book Grade 9", publisher: "Spotlight", source: "KICD approved course materials, November 2024", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2024/11/LIST-OF-APPROVED-COURSE-MATERIALS-FOR-PP1-PP2-GRADE-1-4-9-NOVEMBER-2024.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Choice Mathematics Learner’s Book Grade 9", publisher: "Moran", source: "KICD approved course materials, November 2024", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2024/11/LIST-OF-APPROVED-COURSE-MATERIALS-FOR-PP1-PP2-GRADE-1-4-9-NOVEMBER-2024.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Top Scholar Mathematics Learner’s Book Grade 9", publisher: "KLB", source: "KICD approved course materials, November 2024", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2024/11/LIST-OF-APPROVED-COURSE-MATERIALS-FOR-PP1-PP2-GRADE-1-4-9-NOVEMBER-2024.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Spark Mathematics Learner’s Book Grade 9", publisher: "Storymoja", source: "KICD approved course materials, November 2024", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2024/11/LIST-OF-APPROVED-COURSE-MATERIALS-FOR-PP1-PP2-GRADE-1-4-9-NOVEMBER-2024.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Longhorn Mathematics Learner’s Book Grade 9", publisher: "Longhorn", source: "KICD approved course materials, November 2024", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2024/11/LIST-OF-APPROVED-COURSE-MATERIALS-FOR-PP1-PP2-GRADE-1-4-9-NOVEMBER-2024.pdf" },
  { grade: "Grade 4", subject: "Mathematics", title: "Smart Beginners Mathematics Learner’s Book Grade 4", publisher: "Storymoja", source: "KICD approved course materials, November 2024", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2024/11/LIST-OF-APPROVED-COURSE-MATERIALS-FOR-PP1-PP2-GRADE-1-4-9-NOVEMBER-2024.pdf" },
  { grade: "Grade 4", subject: "Mathematics", title: "Enjoy Mathematics Learner’s Book Grade 4", publisher: "Moran", source: "KICD approved course materials, November 2024", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2024/11/LIST-OF-APPROVED-COURSE-MATERIALS-FOR-PP1-PP2-GRADE-1-4-9-NOVEMBER-2024.pdf" },
  { grade: "Grade 4", subject: "Mathematics", title: "Booklyst Master Mathematics Learner’s Book Grade 4", publisher: "Booklyst", source: "KICD approved course materials, November 2024", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2024/11/LIST-OF-APPROVED-COURSE-MATERIALS-FOR-PP1-PP2-GRADE-1-4-9-NOVEMBER-2024.pdf" },
  { grade: "Grade 4", subject: "Mathematics", title: "Express Mathematics Learner’s Book Grade 4", publisher: "One Planet", source: "KICD approved course materials, November 2024", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2024/11/LIST-OF-APPROVED-COURSE-MATERIALS-FOR-PP1-PP2-GRADE-1-4-9-NOVEMBER-2024.pdf" },
  { grade: "Grade 4", subject: "Mathematics", title: "Super minds Mathematics Learner’s Book Grade 4", publisher: "EAEP", source: "KICD approved course materials, November 2024", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2024/11/LIST-OF-APPROVED-COURSE-MATERIALS-FOR-PP1-PP2-GRADE-1-4-9-NOVEMBER-2024.pdf" },
  { grade: "Grade 4", subject: "Mathematics", title: "Longhorn Mathematical Activities Learner’s Book Grade 4", publisher: "Longhorn", source: "KICD approved course materials, November 2024", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2024/11/LIST-OF-APPROVED-COURSE-MATERIALS-FOR-PP1-PP2-GRADE-1-4-9-NOVEMBER-2024.pdf" },
  { grade: "Grade 7", subject: "Integrated Science", title: "Distinction Integrated Science Learner’s Book Grade 7", publisher: "Distinction", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Integrated Science", title: "MTP Integrated Science Learner’s Book Grade 7", publisher: "Mountain Top", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Integrated Science", title: "KLB Top Scholar Integrated Science Learner’s Book Grade 7", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Integrated Science", title: "Bookmark Integrated Science Learner’s Book Grade 7", publisher: "Bookmark", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Integrated Science", title: "Oxford Active Integrated Science Learner’s Book Grade 7", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Integrated Science", title: "Innovators Integrated Science Learner’s Book Grade 7", publisher: "Publisher shown in KICD list", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Mathematics", title: "StoryMoja Spark Mathematics Learner’s Book Grade 7", publisher: "StoryMoja", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Mathematics", title: "Booklyst Master Mathematics Learner’s Book Grade 7", publisher: "Booklyst", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Mathematics", title: "Choice Mathematics Learner’s Book Grade 7", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Mathematics", title: "Spotlight Mathematics Learner’s Book Grade 7", publisher: "Spotlight", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Mathematics", title: "SmartMinds Mathematics Learner’s Book Grade 7", publisher: "EAEP", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf", contents: [{ chapter: "Numbers", topic: "Whole numbers", pages: "4–27" }], contentsSourceUrl: "https://schemesofwork.co.ke/ready-schemes/1957291/preview" },
  { grade: "Grade 7", subject: "Mathematics", title: "Oxford Active Mathematics Learner’s Book Grade 7", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Mathematics", title: "Access and Learn Mathematics Learner’s Book Grade 7", publisher: "Access", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Mathematics", title: "Distinction Mathematics Learner’s Book Grade 7", publisher: "Distinction", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Mathematics", title: "KLB Top Scholar Mathematics Learner’s Book Grade 7", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Mathematics", title: "Longhorn Mathematics Learner’s Book Grade 7", publisher: "Longhorn", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Mathematics", title: "Mentor Mathematics Learner’s Book Grade 7", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Agriculture", title: "StoryMoja Spark Agriculture Learner’s Book Grade 7", publisher: "StoryMoja", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Agriculture", title: "Mentor Agriculture Learner’s Book Grade 7", publisher: "Mentor", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Agriculture", title: "MTP Agriculture Learner’s Book Grade 7", publisher: "Mountain Top", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Agriculture", title: "Healthy Planet Agriculture Learner’s Book Grade 7", publisher: "One Planet", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Agriculture", title: "Highland Agriculture Learner’s Book Grade 7", publisher: "Highland", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Agriculture", title: "Longhorn Agriculture Learner’s Book Grade 7", publisher: "Longhorn", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Agriculture", title: "KLB Top Scholar Agriculture Learner’s Book Grade 7", publisher: "KLB", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Agriculture", title: "Access and Learn Agriculture Learner’s Book Grade 7", publisher: "Access", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Social Studies", title: "Moran Social Studies Learner’s Book Grade 7", publisher: "Moran", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Social Studies", title: "Access and Learn Social Studies Learner’s Book Grade 7", publisher: "Access", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Social Studies", title: "Mentor Social Studies Learner’s Book Grade 7", publisher: "Mentor", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Social Studies", title: "Smart Minds Social Studies Learner’s Book Grade 7", publisher: "EAEP", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Social Studies", title: "Distinction Social Studies Learner’s Book Grade 7", publisher: "Distinction", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Social Studies", title: "KLB Top Scholar Social Studies Learner’s Book Grade 7", publisher: "KLB", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Social Studies", title: "Oxford Evolving World Social Studies Learner’s Book Grade 7", publisher: "Oxford University Press", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Social Studies", title: "MTP Social Studies Learner’s Book Grade 7", publisher: "Mountain Top", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "English", title: "Oxford Head Start English Learner’s Book Grade 7", publisher: "Oxford", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "English", title: "Distinction English Learner’s Book Grade 7", publisher: "Distinction", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "English", title: "Skills in English Learner’s Book Grade 7", publisher: "Moran", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "English", title: "KLB Top Scholar English Learner’s Book Grade 7", publisher: "KLB", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "English", title: "Spotlight English Learner’s Book Grade 7", publisher: "Spotlight", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Christian Religious Education", title: "Knowing God Christian Religious Education (CRE) Learner’s Book Grade 7", publisher: "One Planet", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Christian Religious Education", title: "Love Your Neighbor Christian Religious Education Learner’s Book Grade 7", publisher: "Moran", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Pre-Technical Studies", title: "Oxford Pre-Technical Studies Today Learner’s Book Grade 7", publisher: "Oxford University Press", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 7", subject: "Pre-Technical Studies", title: "Smart Minds Pre-Technical Studies Learner’s Book Grade 7", publisher: "EAEP", source: "KICD Orange Book addendum, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "English", title: "Oxford Head Start English Learner’s Book Grade 8", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "English", title: "Skills in English Learner’s Book Grade 8", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "English", title: "Spotlight English Learner’s Book Grade 8", publisher: "Spotlight", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Kiswahili", title: "Distinction Kipeo cha Kiswahili Kitabu cha Mwanafunzi Gredi 8", publisher: "Distinction", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Kiswahili", title: "Kielekezi cha Kiswahili Kitabu cha Mwanafunzi Gredi ya 8", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Kiswahili", title: "KLB Top Scholar Kiswahili Kitabu cha Mwanafunzi Gredi ya 8", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Kiswahili", title: "Kurunzi ya Kiswahili Kitabu cha Mwanafunzi Gredi ya 8", publisher: "Spotlight", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Kiswahili", title: "Stadi za Kiswahili Kitabu cha Mwanafunzi Gredi ya 8", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Mathematics", title: "StoryMoja Spark Mathematics Learner’s Book Grade 8", publisher: "StoryMoja", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Mathematics", title: "Choice Mathematics Learner’s Book Grade 8", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Mathematics", title: "Booklyst Master Mathematics Learner’s Book Grade 8", publisher: "Booklyst", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Mathematics", title: "Longhorn Mathematics Learner’s Book Grade 8", publisher: "Longhorn", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Mathematics", title: "Smart Minds Mathematics Learner’s Book Grade 8", publisher: "EAEP", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Mathematics", title: "Oxford Active Mathematics Learner’s Book Grade 8", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Mathematics", title: "Spotlight Mathematics Learner’s Book Grade 8", publisher: "Spotlight", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Mathematics", title: "KLB Top Scholar Mathematics Learner’s Book Grade 8", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Mathematics", title: "Mentor Mathematics Learner’s Book Grade 8", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Integrated Science", title: "Mentor Integrated Science Learner’s Book Grade 8", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Integrated Science", title: "Moran Integrated Science Learner’s Book Grade 8", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Integrated Science", title: "Summit Integrated Science Learner’s Book Grade 8", publisher: "Phoenix", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Integrated Science", title: "MTP Integrated Science Learner’s Book Grade 8", publisher: "Mountain Top", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Integrated Science", title: "Distinction Integrated Science Learner’s Book Grade 8", publisher: "Distinction", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Integrated Science", title: "Bookmark Integrated Science Learner’s Book Grade 8", publisher: "Bookmark", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Integrated Science", title: "Spotlight Integrated Science Learner’s Book Grade 8", publisher: "Spotlight", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Integrated Science", title: "Oxford Active Integrated Science Learner’s Book Grade 8", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Agriculture", title: "Healthy Planet Agriculture Learner’s Book Grade 8", publisher: "One Planet", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Agriculture", title: "Sharp Agriculture Learner’s Book Grade 8", publisher: "Spear Sharp", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Agriculture", title: "Longhorn Agriculture Learner’s Book Grade 8", publisher: "Longhorn", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Agriculture", title: "MTP Agriculture Learner’s Book Grade 8", publisher: "MTP", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Agriculture", title: "Mentor Agriculture Learner’s Book Grade 8", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Agriculture", title: "StoryMoja Spark Agriculture Learner’s Book Grade 8", publisher: "StoryMoja", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Agriculture", title: "Booklyst Master Agriculture Learner’s Book Grade 8", publisher: "Booklyst", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Agriculture", title: "Smart Minds Agriculture Learner’s Book Grade 8", publisher: "EAEP", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Agriculture", title: "Top Scholar Agriculture Learner’s Book Grade 8", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Agriculture", title: "Access and Learn Agriculture Learner’s Book Grade 8", publisher: "Access", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Agriculture", title: "Spotlight Agriculture Learner’s Book Grade 8", publisher: "Spotlight", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Agriculture", title: "Oxford Agriculture Today Learner’s Book Grade 8", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Social Studies", title: "Social Studies Learner’s Book Grade 8", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Social Studies", title: "Distinction Social Studies Learner’s Book Grade 8", publisher: "Distinction", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Social Studies", title: "Spotlight Social Studies Learner’s Book Grade 8", publisher: "Spotlight", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Social Studies", title: "Smart Minds Social Studies Learner’s Book Grade 8", publisher: "EAEP", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Social Studies", title: "Sharp Social Studies Learner’s Book Grade 8", publisher: "Spear Sharp", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Social Studies", title: "StoryMoja Spark Social Studies Learner’s Book Grade 8", publisher: "StoryMoja", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Social Studies", title: "MTP Social Studies Learner’s Book Grade 8", publisher: "MTP", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Social Studies", title: "Longhorn Social Studies Learner’s Book Grade 8", publisher: "Longhorn", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Social Studies", title: "Oxford Evolving World Social Studies Learner’s Book Grade 8", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Social Studies", title: "Mentor Social Studies Learner’s Book Grade 8", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Pre-Technical Studies", title: "Moran Pre-Technical Studies Learner’s Book Grade 8", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Pre-Technical Studies", title: "Longhorn Pre-Technical Studies Learner’s Book Grade 8", publisher: "Longhorn", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Pre-Technical Studies", title: "Mentor Pre-Technical Studies Learner’s Book Grade 8", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Pre-Technical Studies", title: "Oxford Pre-Technical Studies Today Learner’s Book Grade 8", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Pre-Technical Studies", title: "Spotlight Pre-Technical Studies Learner’s Book Grade 8", publisher: "Spotlight", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Pre-Technical Studies", title: "StoryMoja Spark Pre-Technical Studies Learner’s Book Grade 8", publisher: "StoryMoja", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Creative Arts and Sports", title: "Hummingbird Creative Arts and Sports Learner’s Book Grade 8", publisher: "Hummingbird", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Creative Arts and Sports", title: "Moran Creative Arts and Sports Learner’s Book Grade 8", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Creative Arts and Sports", title: "Champion Creative Arts and Sports Learner’s Book Grade 8", publisher: "Doritex", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Creative Arts and Sports", title: "Mentor Creative Arts and Sports Learner’s Book Grade 8", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Christian Religious Education", title: "Love Your Neighbour Christian Religious Education Learner’s Book Grade 8", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Christian Religious Education", title: "Knowing God Christian Religious Education (CRE) Learner’s Book Grade 8", publisher: "One Planet", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Christian Religious Education", title: "KLB Top Scholar Christian Religious Education Learner’s Book Grade 8", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Christian Religious Education", title: "Oxford Alive Christian Religious Education Learner’s Book Grade 8", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Islamic Religious Education", title: "Atfaal Islamic Religious Education (IRE) Learner’s Book Grade 8", publisher: "Atfaal", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Islamic Religious Education", title: "KLB Top Scholar Islamic Religious Education Learner’s Book Grade 8", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 8", subject: "Arabic", title: "Atfaal Arabic Learner’s Book Grade 8", publisher: "Atfaal", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "English", title: "Oxford Head Start English Learner’s Book Grade 9", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "English", title: "Smart Minds English Learner’s Book Grade 9", publisher: "East African Educational Publishers", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "English", title: "Skills in English Learner’s Book Grade 9", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "English", title: "Master English Learner’s Book Grade 9", publisher: "Booklyst", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "English", title: "Top Scholar English Learner’s Book Grade 9", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "English", title: "Storymoja Spark English Learner’s Book Grade 9", publisher: "Storymoja", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "English", title: "MTP English Learner’s Book Grade 9", publisher: "MTP", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "English", title: "Distinction English Learner’s Book Grade 9", publisher: "Distinction", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "English", title: "Longhorn English Learner’s Book Grade 9", publisher: "Longhorn", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "English", title: "Access and Learn English Learner’s Book Grade 9", publisher: "Access", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "English", title: "Mentor English Learner’s Book Grade 9", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Kiswahili", title: "Kurunzi ya Kiswahili Kitabu cha Mwanafunzi Gredi ya 9", publisher: "Spotlight", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Kiswahili", title: "Kiswahili Sahili Kitabu cha Mwanafunzi Gredi ya 9", publisher: "Access", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Kiswahili", title: "KLB Top Scholar Kiswahili Kitabu cha Mwanafunzi Gredi ya 9", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Kiswahili", title: "Kiswahili Fasaha Kitabu cha Mwanafunzi Gredi ya 9", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Kiswahili", title: "Stadi za Kiswahili Kitabu cha Mwanafunzi Gredi ya 9", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Kiswahili", title: "Akili Pevu Kiswahili Kitabu cha Mwanafunzi Gredi ya 9", publisher: "EAEP", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Kiswahili", title: "Kielekezi cha Kiswahili Kitabu cha Mwanafunzi Gredi ya Tisa", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Kiswahili", title: "Longhorn Mwanga wa Kiswahili Kitabu cha Mwanafunzi Gredi ya 9", publisher: "Longhorn", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Kiswahili", title: "Distinction Kipeo cha Kiswahili Kitabu cha Mwanafunzi Gredi ya 9", publisher: "Distinction", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Oxford Active Mathematics Learner’s Book Grade 9", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Mentor Mathematics Learner’s Book Grade 9", publisher: "Mentor Publishing Co. Ltd", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Master Mathematics Learner’s Book Grade 9", publisher: "Booklyst", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Access Mathematics Learner’s Book Grade 9", publisher: "Access", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Spotlight Mathematics Learner’s Book Grade 9", publisher: "Spotlight", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Choice Mathematics Learner’s Book Grade 9", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Top Scholar Mathematics Learner’s Book Grade 9", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Spark Mathematics Learner’s Book Grade 9", publisher: "Storymoja", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Mathematics", title: "Longhorn Mathematics Learner’s Book Grade 9", publisher: "Longhorn", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "Comprehensive Integrated Science Learner’s Book Grade 9", publisher: "Highland Publishers (EA) Ltd", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "Smart Minds Integrated Science Learner’s Book Grade 9", publisher: "EAEP", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "Spotlight Integrated Science Learner’s Book Grade 9", publisher: "Spotlight Publishers (EA) Limited", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "MTP Integrated Science Learner’s Book Grade 9", publisher: "MTP", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "Moran Integrated Science Learner’s Book Grade 9", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "Mentor Integrated Science Learner’s Book Grade 9", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "Spark Integrated Science Learner’s Book Grade 9", publisher: "Storymoja", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "Distinction Integrated Science Learner’s Book Grade 9", publisher: "Distinction", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "Longhorn Integrated Science Learner’s Book Grade 9", publisher: "Longhorn", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "New Planet Integrated Science Learner’s Book Grade 9", publisher: "One Planet", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "Oxford Active Integrated Science Learner’s Book Grade 9", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "Access and Learn Integrated Science Learner’s Book Grade 9", publisher: "Access", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "Bookmark Integrated Science Learner’s Book Grade 9", publisher: "Bookmark", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Integrated Science", title: "Fountain Integrated Science Learner’s Book Grade 9", publisher: "Fountain", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Agriculture", title: "MTP Agriculture Learner’s Book Grade 9", publisher: "Mountain Top", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Agriculture", title: "Access and Learn Agriculture Learner’s Book Grade 9", publisher: "Access", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Agriculture", title: "Storymoja Agriculture Learner’s Book Grade 9", publisher: "Storymoja", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Agriculture", title: "SmartMinds Agriculture Learner’s Book Grade 9", publisher: "EAEP", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Agriculture", title: "Oxford Agriculture Today Learner’s Book Grade 9", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Agriculture", title: "Healthy Planet Agriculture Learner’s Book Grade 9", publisher: "One Planet", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Agriculture", title: "Moran Agriculture Learner’s Book Grade 9", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Agriculture", title: "Mentor Agriculture Learner’s Book Grade 9", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Agriculture", title: "Spotlight Agriculture Learner’s Book Grade 9", publisher: "Spotlight", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Agriculture", title: "Top Scholar Agriculture Learner’s Book Grade 9", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Agriculture", title: "Sharp Agriculture Learner’s Book Grade 9", publisher: "Spear Sharp", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Agriculture", title: "Distinction Agriculture Learner’s Book Grade 9", publisher: "Distinction", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Social Studies", title: "Longhorn Social Studies Learner’s Book Grade 9", publisher: "Longhorn", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Social Studies", title: "Smart Minds Social Studies Learner’s Book Grade 9", publisher: "EAEP", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Social Studies", title: "Sharp Social Studies Learner’s Book Grade 9", publisher: "Spear Sharp", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Social Studies", title: "Mentor Social Studies Learner’s Book Grade 9", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Social Studies", title: "Access and Learn Social Studies Learner’s Book Grade 9", publisher: "Access", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Social Studies", title: "MTP Social Studies Learner’s Book Grade 9", publisher: "Mountain Top", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Social Studies", title: "Oxford Evolving World Social Studies Learner’s Book Grade 9", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Social Studies", title: "Top Scholar Social Studies Learner’s Book Grade 9", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Social Studies", title: "Moran Social Studies Learner’s Book Grade 9", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Social Studies", title: "Spotlight Social Studies Learner’s Book Grade 9", publisher: "Spotlight", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Pre-Technical Studies", title: "Spotlight Pre-Technical Studies Learner’s Book Grade 9", publisher: "Spotlight", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Pre-Technical Studies", title: "Moran Pre-Technical Studies Learner’s Book Grade 9", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Pre-Technical Studies", title: "Mentor Pre-Technical Studies Learner’s Book Grade 9", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Pre-Technical Studies", title: "Oxford Pre-Technical Studies Today Learner’s Book Grade 9", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Pre-Technical Studies", title: "Longhorn Pre-Technical Studies Learner’s Book Grade 9", publisher: "Longhorn", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Creative Arts and Sports", title: "Mentor Creative Arts and Sports Learner’s Book Grade 9", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Creative Arts and Sports", title: "Moran Creative Arts and Sports Learner’s Book Grade 9", publisher: "Moran", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Creative Arts and Sports", title: "Hummingbird Creative Arts and Sports Learner’s Book Grade 9", publisher: "Hummingbird", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Creative Arts and Sports", title: "Champion Creative Arts and Sports Learner’s Book Grade 9", publisher: "Doritex", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Christian Religious Education", title: "Knowing God Christian Religious Education (CRE) Learner’s Book Grade 9", publisher: "One Planet", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Christian Religious Education", title: "KLB Top Scholar Christian Religious Education Learner’s Book Grade 9", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Christian Religious Education", title: "Oxford Alive Christian Religious Education Learner’s Book Grade 9", publisher: "Oxford University Press", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Christian Religious Education", title: "Mentor Christian Religious Education Learner’s Book Grade 9", publisher: "Mentor", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Islamic Religious Education", title: "Atfaal Islamic Religious Education (IRE) Learner’s Book Grade 9", publisher: "Atfaal", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Islamic Religious Education", title: "KLB Top Scholar Islamic Religious Education Learner’s Book Grade 9", publisher: "KLB", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
  { grade: "Grade 9", subject: "Arabic", title: "Atfaal Arabic Learner’s Book Grade 9", publisher: "Atfaal", source: "KICD addendum to Orange Book, October 2025", sourceUrl: "https://kicd.ac.ke/wp-content/uploads/2025/10/ADDENDUM-TO-ORANGE-BOOK-13th-October-2025.pdf" },
];

const KICD_BOOKS_URL = "https://kicd.ac.ke/cbc-materials/approved-cbc-course-materials/";

const learningResourceOptions = ["Textbooks and curriculum designs", "Charts and diagrams", "Locally available materials", "Real objects and models", "Laboratory apparatus", "Digital devices and simulations", "Audio-visual materials", "Printed worksheets and flashcards", "School garden / field resources", "Community resource persons", "Library and reference books", "Assistive and inclusive learning materials"];
const methodologyOptions = ["Learner-centred", "Inquiry-based learning", "Project-based learning", "Problem-based learning", "Experiential / hands-on learning", "Collaborative / cooperative learning", "Discussion and debate", "Demonstration", "Role-play and simulation", "Case-study approach", "Differentiated instruction", "Flipped classroom", "Blended learning", "Fieldwork / educational visits", "Practical investigation", "Storytelling and play-based learning"];
const assessmentOptions = ["Formative assessment", "Summative assessment", "Continuous assessment", "Performance-based assessment", "Practical assessment", "Oral questioning", "Written exercises / tests", "Observation and checklists", "Peer assessment", "Self-assessment", "Portfolio assessment", "Project assessment", "Rubric-based assessment", "Diagnostic assessment"];
const competencyOptions = ["Communication", "Collaboration", "Critical thinking", "Problem solving", "Creativity and imagination", "Citizenship", "Digital literacy", "Learning to learn", "Self-efficacy"];
const pciValueOptions = ["Inclusion", "Safety", "Responsibility", "Respect", "Integrity", "Peace education", "Environmental sustainability", "Health education", "Life skills education", "Financial literacy", "Human rights and child protection", "Gender equality", "Patriotism", "Social cohesion"];
const normalizeMultiSelection = (value: unknown, fallback: string[]) => {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  if (typeof value === "string" && value.trim()) return value.split(/[,;\n]/).map(item => item.trim()).filter(Boolean);
  return fallback;
};

const documentTypes = [
  ["Schemes of Work", "Plan every lesson with outcomes, activities and assessment."],
  ["Lesson Plans", "Turn a topic into a teachable, timed classroom flow."],
  ["Lesson Notes", "Complete student notes to read and copy into exercise books — BY BRITECH."],
  ["Records of Work", "Keep a clean, term-long record of coverage."],
  ["Assessment Tools", "Create classroom-ready assessment activities."],
  ["Assessment Rubrics", "Use consistent, competency-based criteria."],
  ["CATs", "Class Assessment Tests with blueprint and marking scheme."],
  ["CATs & Exams", "CAT and KNEC-format exam papers with blueprint and marking scheme."],
  ["Marking Schemes", "Structured answers, mark allocation and scoring guides."],
  ["KNEC Past Paper Practice", "Original KPSEA/KJSEA-format practice papers — not official KNEC papers."],
  ["Learner Progress Reports", "Write useful, evidence-based feedback."],
  ["Individual Support Plans", "Plan targeted support for each learner."],
  ["Remedial Teaching Plans", "Map practical catch-up interventions."],
  ["Enrichment Activities", "Extend curious learners beyond the core."],
  ["Practical Activity Guides", "Make resources and safety steps explicit."],
  ["Project-Based Learning Guides", "Move from question to authentic project."],
  ["CBE Assessment Records", "Capture competency evidence consistently."],
  ["Teacher PD Plans", "Build a focused professional learning cycle."],
  ["Departmental Work Plans", "Align departmental priorities and actions."],
  ["Termly Teaching Reports", "Summarise progress, gaps and next steps."],
  ["Annual Teaching Plans", "See the whole learning year at a glance."],
  ["Timetables", "Balance lessons, rooms and teacher load."],
  ["Homework & Revision", "Set purposeful practice for home."],
  ["Question Banks", "Build a reusable bank by strand and skill."],
  ["Resource Lists", "Know what to prepare before the lesson."],
  ["Intervention Reports", "Document action, evidence and impact."],
  ["Co-curricular Plans", "Plan activity, roles and learner participation."],
  ["Attendance Registers", "Keep a simple, printable class register."],
  ["Reflection Journals", "Turn weekly reflection into better teaching."],
  ["Observation Forms", "Make lesson observation focused and fair."],
  ["Classroom Observation Reports", "Record actionable feedback after a visit."],
  ["Teacher Professional Portfolio", "Organise evidence, reflections and professional growth."],
] as const;

const demoRows = [
  ["1", "1", "Numbers", "Whole numbers", "Learners represent numbers up to 100 using concrete objects.", "Sort bottle tops, count in groups and explain patterns.", "How can we show the same number in different ways?", "Critical thinking • Communication", "Financial literacy", "Responsibility", "Counters, number cards", "Observation + oral questions", ""],
  ["1", "2", "Numbers", "Whole numbers", "Learners compare and order numbers using >, < and =.", "Pair cards, justify comparisons and create a number line.", "What makes one number greater than another?", "Collaboration • Problem solving", "Inclusion", "Respect", "Number line, cards", "Peer assessment", ""],
  ["2", "3", "Measurement", "Length", "Learners estimate and measure length using standard units.", "Measure classroom objects and record results in a table.", "When is an estimate useful?", "Creativity • Self-efficacy", "Safety", "Integrity", "Rulers, objects", "Practical task", ""],
];

function markdownToExportHtml(markdown: string): string {
  const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const inline = (value: string) => escapeHtml(value).replace(/==(.+?)==/g, "<mark>$1</mark>").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>");
  const lines = markdown.replace(/\r/g, "").split("\n");
  const html: string[] = [];
  let tableRows: string[][] = [];
  let listTag: "ul" | "ol" | null = null;
  const closeList = () => { if (listTag) { html.push("</" + listTag + ">"); listTag = null; } };
  const flushTable = () => {
    if (!tableRows.length) return;
    const rows = tableRows.filter(row => !row.every(cell => /^:?-{3,}:?$/.test(cell.trim())));
    if (rows.length) {
      const [header, ...body] = rows;
      html.push("<table><thead><tr>" + header.map(cell => "<th>" + inline(cell) + "</th>").join("") + "</tr></thead><tbody>" +
        body.map(row => "<tr>" + header.map((_, index) => "<td>" + inline(row[index] || "") + "</td>").join("") + "</tr>").join("") + "</tbody></table>");
    }
    tableRows = [];
  };
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith("|") && line.endsWith("|")) { closeList(); tableRows.push(line.slice(1, -1).split("|").map(cell => cell.trim())); continue; }
    flushTable();
    if (!line) { closeList(); continue; }
    const figure = line.match(/^!\[([^\]]*)\]\((data:image\/(?:svg\+xml|png|jpeg)[^)\s]*|https:\/\/commons\.wikimedia\.org\/[^)\s]+|\/brand\/britech-logo\.(?:png|svg))\)$/);
    if (figure) { closeList(); html.push('<figure class="britech-figure"><img alt="' + escapeHtml(figure[1]) + '" src="' + escapeHtml(figure[2]) + '"></figure>'); continue; }
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) { closeList(); const level = heading[1].length; const cls = /^STRAND \d+-/.test(heading[2]) ? "britech-notes-strand" : /^\d+\.\d+-/.test(heading[2]) ? "britech-notes-substrand" : /^[a-z]\. /.test(heading[2]) ? "britech-notes-lettered" : level === 4 ? "britech-notes-underlined" : ""; html.push("<h" + level + (cls ? ' class="' + cls + '"' : "") + ">" + inline(heading[2]) + "</h" + level + ">"); continue; }
    if (line.startsWith(">")) { closeList(); html.push("<blockquote>" + inline(line.replace(/^>\s?/, "")) + "</blockquote>"); continue; }
    const unordered = line.match(/^[-*+]\s+(.+)$/);
    const ordered = line.match(/^\d+[.)]\s+(.+)$/);
    if (unordered || ordered) {
      const nextTag = unordered ? "ul" : "ol";
      if (listTag !== nextTag) { closeList(); html.push("<" + nextTag + ">"); listTag = nextTag; }
      html.push("<li>" + inline((unordered || ordered)![1]) + "</li>");
      continue;
    }
    closeList();
    html.push("<p>" + inline(line) + "</p>");
  }
  flushTable(); closeList();
  return html.join("\n");
}

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: string[] }) {
  const prominent = label === "Grade" || label === "Learning area / subject";
  return <label className={cn("field", prominent && "essential-select-field", label === "Grade" && "grade-select-field", label === "Learning area / subject" && "subject-select-field")}><span>{prominent && <strong className="required-field-star">●</strong>}{label}{prominent && <small className="field-hint">Required for accurate document generation</small>}</span><div className="select-wrap"><select value={value} onChange={e => onChange(e.target.value)}>{options.map(option => <option key={option}>{option}</option>)}</select><ChevronDown size={16} /></div></label>;
}function SectionIcon({ level }: { level: Level }) {
  if (level === "Primary School") return <BookOpen size={21} />;  if (level === "Junior School") return <FlaskConical size={21} />;
  return <GraduationCap size={21} />;
}



/**
 * Document preview that actually shows BRITECH figures. The markdown
 * renderer's sanitiser strips data: image sources, so figure lines
 * (our inline SVG diagrams and Wikimedia Commons photos, allowlisted
 * only) are split out and rendered as real <img> elements; everything
 * else goes through Streamdown as before.
 */
const FIGURE_LINE = /^!\[([^\]]*)\]\((data:image\/(?:svg\+xml|png|jpeg)[^)\s]*|https:\/\/commons\.wikimedia\.org\/[^)\s]+)\)$/;

/**
 * BRITECH student-notes preview: cream cover page (arched CBC title,
 * badge with subject photo/diagram collage, yellow strand highlights,
 * peach + pale-green bottom boxes) and inner pages with orange/blue
 * wave header, peach sub-strand bars, grey lettered bars, underlined
 * subheadings, faint badge watermark and page footers. Content is the
 * original BRITECH markdown from the student-notes engine; rendering
 * is text-node only (no raw HTML), figures allowlisted as before.
 */
function notesInline(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(/(==.+?==|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).filter(Boolean);
  return parts.map((part, index) => {
    const key = keyPrefix + "-" + index;
    if (/^==.+==$/s.test(part)) return <mark className="britech-key-highlight" key={key}>{notesInline(part.slice(2, -2), key)}</mark>;
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={key}>{part.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(part)) return <em key={key}>{part.slice(1, -1)}</em>;
    if (/^`[^`]+`$/.test(part)) return <code key={key}>{part.slice(1, -1)}</code>;
    return <span key={key}>{part}</span>;
  });
}

function NotesInner({ content, footerLabel }: { content: string; footerLabel: string }) {
  const lines = content.split("\n");
  const blocks: ReactNode[] = [];
  let page = 2;
  let strandSeen = 0;
  const footer = (key: string) => (
    <div className="britech-notes-footer" key={key}>
      <span>{footerLabel}</span><span>schemes.briantech.eu.cc</span><span>Page | {page}</span>
    </div>
  );
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { i += 1; continue; }
    if (/^-{3,}$/.test(line)) { blocks.push(<hr className="britech-notes-rule" key={"hr" + i} />); i += 1; continue; }
    const figure = FIGURE_LINE.exec(line);
    if (figure) {
      blocks.push(<figure className="britech-figure" key={"fig" + i}><img alt={figure[1]} src={figure[2]} loading="lazy" /></figure>);
      i += 1; continue;
    }
    if (line.startsWith("|") && line.endsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = lines[i].trim().slice(1, -1).split("|").map(cell => cell.trim());
        if (!cells.every(cell => /^:?-{3,}:?$/.test(cell))) rows.push(cells);
        i += 1;
      }
      if (rows.length) {
        const [head, ...body] = rows;
        blocks.push(
          <table className="britech-notes-table" key={"tbl" + i}>
            <thead><tr>{head.map((cell, c) => <th key={c}>{notesInline(cell, "th" + i + "-" + c)}</th>)}</tr></thead>
            <tbody>{body.map((row, r) => <tr key={r}>{head.map((_, c) => <td key={c}>{notesInline(row[c] ?? "", "td" + i + "-" + r + "-" + c)}</td>)}</tr>)}</tbody>
          </table>,
        );
      }
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      if (/^STRAND \d+-/.test(text)) {
        strandSeen += 1;
        if (strandSeen > 1) { blocks.push(footer("foot" + i)); page += 1; }
        blocks.push(<h2 className="britech-notes-strand" key={"h" + i}>{text}</h2>);
      } else if (/^\d+\.\d+-/.test(text)) {
        blocks.push(<h3 className="britech-notes-substrand" key={"h" + i}>{text}</h3>);
      } else if (/^[a-z]\.\s/.test(text)) {
        blocks.push(<h4 className="britech-notes-lettered" key={"h" + i}>{text}</h4>);
      } else if (level === 4) {
        blocks.push(<h4 className="britech-notes-underlined" key={"h" + i}>{text}</h4>);
      } else if (level === 2) {
        blocks.push(<h2 className="britech-notes-section" key={"h" + i}>{text}</h2>);
      } else {
        blocks.push(<h3 className="britech-notes-section" key={"h" + i}>{text}</h3>);
      }
      i += 1; continue;
    }
    if (/^[-*+•]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) {
      const ordered = /^\d+[.)]\s+/.test(line);
      const items: string[] = [];
      while (i < lines.length) {
        const item = lines[i].trim();
        const match = ordered ? /^\d+[.)]\s+(.*)$/.exec(item) : /^[-*+•]\s+(.*)$/.exec(item);
        if (!match) break;
        items.push(match[1]); i += 1;
      }
      const ListTag = ordered ? "ol" : "ul";
      blocks.push(
        <ListTag className={ordered ? "britech-notes-ol" : "britech-notes-ul"} key={"list" + i}>
          {items.map((item, index) => <li key={index}>{notesInline(item, "li" + i + "-" + index)}</li>)}
        </ListTag>,
      );
      continue;
    }
    if (line.startsWith(">")) {
      const quote: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) { quote.push(lines[i].trim().replace(/^>\s?/, "")); i += 1; }
      blocks.push(<blockquote className="britech-notes-quote" key={"q" + i}>{notesInline(quote.join(" "), "q" + i)}</blockquote>);
      continue;
    }
    const caption = /^\*Figure \d+/.test(line);
    blocks.push(<p className={caption ? "britech-notes-caption" : "britech-notes-p"} key={"p" + i}>{notesInline(line, "p" + i)}</p>);
    i += 1;
  }
  blocks.push(footer("foot-end"));
  return <div className="britech-notes-inner">{blocks}</div>;
}

function StudentNotesPreview({ content }: { content: string }) {
  const headingLines = [...content.matchAll(/^#{2,3}\s+(.+)$/gm)].map(m => m[1].trim());
  const levelGrade = headingLines.find(line => /^(PRE-PRIMARY|PRIMARY|JUNIOR SECONDARY|SENIOR SECONDARY)\b/.test(line)) ?? "";
  const subjectLine = headingLines.find(line => line && line !== levelGrade && !/COMPLETE RATIONALISED NOTES|COMPETENCE BASED|·/.test(line)) ?? "";
  const termLine = headingLines.find(line => /·\s*TERM/.test(line)) ?? "";
  const strands = [...content.matchAll(/^- ☐ \*\*Strand \d+: ([^*]+)\*\*/gm)].map(m => m[1].trim());
  const collage: Array<{ alt: string; src: string }> = [];
  for (const line of content.split("\n")) {
    const match = FIGURE_LINE.exec(line.trim());
    if (match && !collage.some(item => item.src === match[2])) collage.push({ alt: match[1], src: match[2] });
    if (collage.length >= 4) break;
  }
  const gradeNumber = /GRADE\s+(\d{1,2})/i.exec(levelGrade)?.[1];
  const subjectTitle = subjectLine.toLowerCase().replace(/\b\w/g, ch => ch.toUpperCase());
  const footerLabel = (gradeNumber ? "G" + gradeNumber + " " : "") + subjectTitle + " Notes By BRITECH";
  const innerStart = content.indexOf("**Name:**");
  const inner = innerStart >= 0 ? content.slice(innerStart) : content;
  const cbcWords = ["COMPETENCE", "BASED", "CURRICULUM"];
  return (
    <div className="britech-notes">
      <section className="britech-notes-cover" aria-label="Notes cover page">
        <div className="britech-notes-cbc" aria-label="Competence Based Curriculum">
          {cbcWords.map((word, index) => (
            <span key={word} className={"britech-notes-cbc-word cbc-" + index}>
              {[...word].map((letter, letterIndex, letters) => {
                const mid = (letters.length - 1) / 2;
                const lift = Math.round((1 - Math.abs(letterIndex - mid) / Math.max(1, mid)) * 14);
                return <span key={letterIndex} style={{ transform: "translateY(-" + lift + "px) rotate(" + ((letterIndex - mid) * 3) + "deg)" }}>{letter}</span>;
              })}
            </span>
          ))}
        </div>
        <p className="britech-notes-cover-level">{levelGrade}</p>
        <p className="britech-notes-cover-subject">{subjectLine}</p>
        <p className="britech-notes-cover-title">COMPLETE RATIONALISED NOTES</p>
        {termLine && <p className="britech-notes-cover-term">{termLine}</p>}
        <div className="britech-notes-collage">
          {collage.slice(0, 2).map((item, index) => <img key={"l" + index} className="britech-notes-collage-img" alt={item.alt} src={item.src} loading="lazy" />)}
          <figure className="britech-notes-badge">
            <img alt="BRITECH badge" src="/brand/britech-logo.png" />
            <figcaption><strong>BRITECH EDU RESOURCES</strong><span>BY BRITECH</span></figcaption>
          </figure>
          {collage.slice(2, 4).map((item, index) => <img key={"r" + index} className="britech-notes-collage-img" alt={item.alt} src={item.src} loading="lazy" />)}
        </div>
        <div className="britech-notes-cover-strands">
          {strands.map(strand => <p key={strand}><mark>{strand}.</mark></p>)}
        </div>
        <div className="britech-notes-cover-boxes">
          <div className="britech-notes-cover-left">
            <strong>BRITECH EDU RESOURCES</strong>
            <span>schemes.briantech.eu.cc</span>
          </div>
          <ul className="britech-notes-cover-right">
            {["Notes", "Schemes of work", "Lesson plans", "CATs & Exams", "Marking schemes", "KNEC-format practice"].map(item => <li key={item}>✓ {item}</li>)}
          </ul>
        </div>
      </section>
      <NotesInner content={inner} footerLabel={footerLabel} />
    </div>
  );
}

function DocumentPreview({ content }: { content: string }) {
  if (/COMPLETE NOTES — BY BRITECH/.test(content) && /COMPLETE RATIONALISED NOTES/.test(content)) {
    return <StudentNotesPreview content={content} />;
  }
  const parts: Array<{ figure?: { alt: string; src: string }; text?: string }> = [];
  let buffer: string[] = [];
  const flush = () => { if (buffer.join("\n").trim()) parts.push({ text: buffer.join("\n") }); buffer = []; };
  for (const line of content.split("\n")) {
    const match = FIGURE_LINE.exec(line.trim());
    if (match) { flush(); parts.push({ figure: { alt: match[1], src: match[2] } }); }
    else buffer.push(line);
  }
  flush();
  return (
    <>
      {parts.map((part, index) => part.figure
        ? <figure className="britech-figure" key={index}><img alt={part.figure.alt} src={part.figure.src} loading="lazy" /></figure>
        : <Streamdown mode="static" key={index}>{part.text ?? ""}</Streamdown>)}
    </>
  );
}

/**
 * Scheme preview rendered from parsed rows in exact document order.
 * A streaming markdown renderer reordered/overlapped rows of the wide
 * ten-column table immediately after generation; rendering the table
 * ourselves (index keys, no sorting/deduping) cannot.
 */
function SchemePreview({ content }: { content: string }) {
  const table = parseSchemePreview(content);
  if (!table) return <DocumentPreview content={content} />;
  // Safe inline rendering: <br> breaks, <strong>/**bold** bold, <em> italic,
  // all other tags stripped; text nodes only, never raw HTML.
  const renderCell = (cell: string) => parseSchemeCellSegments(cell).map((segment, index) => {
    if (segment.break) return <br key={index} />;
    const inner = segment.bold && segment.italic ? <strong><em>{segment.text}</em></strong>
      : segment.bold ? <strong>{segment.text}</strong>
      : segment.italic ? <em>{segment.text}</em>
      : <span>{segment.text}</span>;
    return segment.highlight ? <mark className="britech-key-highlight" key={index}>{inner}</mark> : <span key={index}>{inner}</span>;
  });
  return (
    <>
      {table.before && <DocumentPreview content={table.before} />}
      <table className="scheme-preview-table">
        <thead><tr>{table.headers.map((header, index) => <th key={index}>{header}</th>)}</tr></thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{renderCell(cell)}</td>)}</tr>
          ))}
        </tbody>
      </table>
      {table.after && <DocumentPreview content={table.after} />}
    </>
  );
}

export default function Home() {
  // Shareable explore link (?grade=grade-7&doc=notes&term=1&year=2027):
  // validated values preselect the dashboard/generator on first load.
  const exploreDeepLinkRef = useRef<{ target: ExploreTarget | null } | null>(null);
  if (exploreDeepLinkRef.current === null) {
    let target: ExploreTarget | null = null;
    try {
      const link = parseExploreParams(window.location.search);
      if (link.gradeId) target = exploreTargetFor({ gradeId: link.gradeId, categoryId: link.categoryId ?? "notes", term: link.term ?? undefined, year: link.year ?? undefined, area: link.area ?? undefined });
    } catch { target = null; }
    exploreDeepLinkRef.current = { target };
  }
  const exploreInitial = exploreDeepLinkRef.current.target;
  const { user, loading: authLoading, logout } = useAuth();
  const walletQuery = trpc.wallet.summary.useQuery(undefined, { enabled: Boolean(user), refetchOnWindowFocus: true });
  const dashboardCardsQuery = trpc.appearance.dashboardCards.useQuery(undefined, { staleTime: 60000 });
  const dashboardCardSettings = normalizeDashboardCardSettings(dashboardCardsQuery.data);
  const [dashboardView, setDashboardView] = useState<"home" | "schemes" | "plans" | "profile" | "resources" | "wallet" | "pastpapers" | "answers" | "examgenerator" | "calendar">(exploreInitial?.view ?? "home");
  const [exploreMessage, setExploreMessage] = useState("");
  const [examSeed, setExamSeed] = useState<{ level: string; grade: string; area: string; term: string } | null>(exploreInitial?.view === "examgenerator" && exploreInitial.level && exploreInitial.grade ? { level: exploreInitial.level, grade: exploreInitial.grade, area: exploreInitial.area, term: exploreInitial.term } : null);
  const [knecSeed, setKnecSeed] = useState<"KJSEA" | "KPSEA" | "KCPE" | "KCSE" | null>(exploreInitial?.view === "pastpapers" ? (exploreInitial.gradeId.startsWith("form-") || exploreInitial.level === "Senior School" ? "KCSE" : exploreInitial.grade === "Grade 9" ? "KJSEA" : "KPSEA") : null);
  const [level, setLevel] = useState<Level>(exploreInitial?.level ?? "Primary School");
  const [grade, setGrade] = useState(exploreInitial?.grade ?? "Grade 4");
  const [pathway, setPathway] = useState<Pathway>("STEM");
  const [pathwayConfirmed, setPathwayConfirmed] = useState(false);
  const [subject, setSubject] = useState(exploreInitial?.area ?? "Mathematics");
  const [selectedLearningAreas, setSelectedLearningAreas] = useState<string[]>([exploreInitial?.area ?? "Mathematics"]);
  const [strand, setStrand] = useState("Numbers");
  const [subStrand, setSubStrand] = useState("Whole numbers");
  const [selectedStrands, setSelectedStrands] = useState<string[]>([]);
  const [selectedSubStrands, setSelectedSubStrands] = useState<string[]>([]);
  const [automaticTermCoverage, setAutomaticTermCoverage] = useState(true);
  const [docType, setDocType] = useState(exploreInitial?.docType ?? "Schemes of Work");
  const [selectedDocumentTypes, setSelectedDocumentTypes] = useState<string[]>([exploreInitial?.docType ?? "Schemes of Work"]);
  const [batchGenerating, setBatchGenerating] = useState(false);
  const [batchProgress, setBatchProgress] = useState("");
  const [schemeGenerationMode, setSchemeGenerationMode] = useState<"smart" | "ai">("smart");
  const [generationModeChoice, setGenerationModeChoice] = useState<GenerationMode | null>(null); // null = admin default
  const [term, setTerm] = useState(exploreInitial?.term ?? "Term 1");
  const [weeks, setWeeks] = useState("13");
  const [teacher, setTeacher] = useState("Your name");
  const [school, setSchool] = useState("Your school");
  const [academicYear, setAcademicYear] = useState(() => exploreInitial?.year ?? String(new Date().getFullYear()));
  const [lessonsPerWeek, setLessonsPerWeek] = useState("5");
  const [lessonDuration, setLessonDuration] = useState("40");
  const [startWeek, setStartWeek] = useState("1");
  const [startLesson, setStartLesson] = useState("1");
  const [termStartDate, setTermStartDate] = useState("");
  const [termEndDate, setTermEndDate] = useState("");
  const [nonTeachingWeeks, setNonTeachingWeeks] = useState("");
  const [nonTeachingPeriods, setNonTeachingPeriods] = useState<Array<{id:string;week:number;name:string;days:number}>>([]);
  const [newNonTeachingWeek, setNewNonTeachingWeek] = useState("1");
  const [newNonTeachingName, setNewNonTeachingName] = useState("");
  const [newNonTeachingDays, setNewNonTeachingDays] = useState("5");
  const [referenceTemplateId, setReferenceTemplateId] = useState("");
  const [calendarDates, setCalendarDates] = useState("");
  // Ministry of Education calendar auto-applies to schemes unless the
  // teacher edits weeks/dates/breaks (manual update wins).
  const [calendarAuto, setCalendarAuto] = useState(true);
  const [calendarView, setCalendarView] = useState<"event" | "week" | "period">("event");
  const [schoolEvents, setSchoolEvents] = useState<Array<{id:string;title:string;date:string;endDate:string;category:string;repeat:boolean;notes:string}>>([]);
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventDate, setNewEventDate] = useState("");
  const [newEventEndDate, setNewEventEndDate] = useState("");
  const [newEventCategory, setNewEventCategory] = useState("School event");
  const [newEventRepeat, setNewEventRepeat] = useState(false);
  const [newEventNotes, setNewEventNotes] = useState("");
  const [calendarMessage, setCalendarMessage] = useState("");
  const [availableResources, setAvailableResources] = useState("");
  const [selectedResources, setSelectedResources] = useState<string[]>(["Textbooks and curriculum designs", "Charts and diagrams"]);
  const [selectedTextbooks, setSelectedTextbooks] = useState<string[]>([]);
  const [textbookPages, setTextbookPages] = useState("");
  // Teacher selection: show the reference textbook page automatically.
  // DEFAULT OFF. Versioned key: the old key defaulted On and was written
  // automatically, so existing users reset to Off once; only an explicit
  // tap in Step 3 persists a choice.
  const [showTextbookPages, setShowTextbookPages] = useState<boolean>(() => { try { return parseShowTextbookPagesPreference(localStorage.getItem(SHOW_TEXTBOOK_PAGES_STORAGE_KEY)); } catch { return false; } });
  const [textbookPageManual, setTextbookPageManual] = useState(false);
  const [autoInsertedPage, setAutoInsertedPage] = useState("");
  const editTextbookPages = (value: string) => { setTextbookPages(value); setTextbookPageManual(true); if (validateTextbookPageReference({ selectedTextbooks, additionalTextbooks, textbookPages: value, textbookTocText, showTextbookPages }).ok) setGenerationError(current => /required page|textbook page/i.test(current) ? "" : current); };
  const normalizeTextbookPagesOnBlur = () => setTextbookPages(current => normalizeTextbookPageReference(current));
  const [textbookQuery, setTextbookQuery] = useState("");
  const [additionalTextbooks, setAdditionalTextbooks] = useState("");
  const [textbookTocText, setTextbookTocText] = useState("");
  const [textbookTocMessage, setTextbookTocMessage] = useState("");
  const extractTextbookToc = trpc.generation.extractTextbookToc.useMutation({ onSuccess: result => { setTextbookTocText(result.text); setTextbookTocMessage("Contents read. Review the extracted titles and printed page numbers before generating."); }, onError: error => setTextbookTocMessage(error.message || "Could not read these pictures. Try clearer images.") });
  const [methodology, setMethodology] = useState<string[]>(["Learner-centred"]);
  const [assessmentApproach, setAssessmentApproach] = useState<string[]>(["Formative assessment", "Performance-based assessment"]);
  const [competencies, setCompetencies] = useState<string[]>(["Communication", "Collaboration", "Critical thinking"]);
  const [pciValues, setPciValues] = useState<string[]>(["Inclusion", "Safety", "Responsibility"]);
  const [documentLayout, setDocumentLayout] = useState("Professional table");
  const [activeStep, setActiveStep] = useState(exploreInitial?.view === "home" ? 3 : 1);
  const [schemeReferenceBook, setSchemeReferenceBook] = useState("");
  const [schemeExpandedTopics, setSchemeExpandedTopics] = useState<string[]>([]);
  const [schemeBreaks, setSchemeBreaks] = useState<Array<{ title: string; week: string; duration: string }>>([]);
  const [doubleLessons, setDoubleLessons] = useState<string[]>([]);
  const [lastWeek, setLastWeek] = useState("13");
  const [lastLesson, setLastLesson] = useState("5");
  const [choosingDocuments, setChoosingDocuments] = useState(false);
  const [previewCleared, setPreviewCleared] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [generatedContent, setGeneratedContent] = useState("");
  const [originalGeneratedContent, setOriginalGeneratedContent] = useState("");
  const [generationError, setGenerationError] = useState("");
  const [editing, setEditing] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [resourceQuery, setResourceQuery] = useState("");
  const [additionalInstructions, setAdditionalInstructions] = useState("");
  const [curriculumScope, setCurriculumScope] = useState("");
  const [targetEndTopic, setTargetEndTopic] = useState("");
  const [paymentPhone, setPaymentPhone] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("Enter your M-Pesa phone number below. M-Pesa is the default and only payment method.");
  const [purchaseId, setPurchaseId] = useState<number | null>(null);
  const [checkoutRequestId, setCheckoutRequestId] = useState<string | null>(null);
  const [paymentVerified, setPaymentVerified] = useState(false);
  const [adminFreeDownload, setAdminFreeDownload] = useState<boolean>(() => { try { return localStorage.getItem("britech-admin-free-download") === "on"; } catch { return false; } });
  const isAdminUser = user?.role === "admin";
  const toggleAdminFreeDownload = (value: boolean) => { setAdminFreeDownload(value); try { localStorage.setItem("britech-admin-free-download", value ? "on" : "off"); } catch { /* storage unavailable */ } };
  const [autoDownloadPending, setAutoDownloadPending] = useState(false);
  const [autoDownloadDone, setAutoDownloadDone] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [generationQuality, setGenerationQuality] = useState<{ score: number; passed: number; total: number; repaired: boolean; note: string; checks: Array<{ label: string; passed: boolean; detail: string }> } | null>(null);
  const [favoriteTypes, setFavoriteTypes] = useState<string[]>(() => { try { const v = JSON.parse(localStorage.getItem("britech-favorite-types") || "[]"); return Array.isArray(v) ? v.filter(x => typeof x === "string") : []; } catch { return []; } });
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [recentQuery, setRecentQuery] = useState("");
  const [schemeQuery, setSchemeQuery] = useState("");
  const [schemeStatusFilter, setSchemeStatusFilter] = useState<"all" | "drafts" | "purchased">("all");
  const [lastAutoSaved, setLastAutoSaved] = useState<Date | null>(null);
  const [previewScale, setPreviewScale] = useState("100%");
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [previewInfo, setPreviewInfo] = useState<{ isPreview: boolean; percent: number; lockedWords: number; totalWords: number; shownWords: number; lockMessage: string } | null>(null);
  const [documentToken, setDocumentToken] = useState<string | null>(null);
  const [generationSource, setGenerationSource] = useState("");
  const [knecOnlineFound, setKnecOnlineFound] = useState<any>(null);
  const [knecSelection, setKnecSelection] = useState<OfficialKnecSelection | null>(null);
  const [knecEmailCopy, setKnecEmailCopy] = useState(true);
  const [knecPreviewMode, setKnecPreviewMode] = useState(false);
  const [previewTab, setPreviewTab] = useState<"preview"|"download">("preview");
  const previewPanelRef = useRef<HTMLDivElement | null>(null);
  const [previewOrigin, setPreviewOrigin] = useState<"knec"|"exam"|"uploaded">("knec");
  const displayYear = knecPreviewMode && knecSelection ? knecSelection.year : academicYear;
  const fullContentRef = useRef("");
  const previewSettingsQuery = trpc.appearance.previewSettings.useQuery(undefined, { staleTime: 30000 });
  const [preferencesMessage, setPreferencesMessage] = useState("");
  const [helpPanelOpen, setHelpPanelOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [recentDocuments, setRecentDocuments] = useState<Array<{ id: string; title: string; content: string; savedAt: string; meta: string; cloudId?: number; metadata?: Record<string, unknown>; purchased?: boolean }>>(() => {
    try { const saved = JSON.parse(localStorage.getItem("britech-document-library") || "[]"); return Array.isArray(saved) ? saved : []; } catch { return []; }
  });
  const [loginOpen, setLoginOpen] = useState(() => new URLSearchParams(window.location.search).has("auth_error"));
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [accountMessage, setAccountMessage] = useState("");
  const cloudDocuments = trpc.documents.list.useQuery(undefined, { enabled: Boolean(user), staleTime: 15000 });
  // ---- Saved settings: account (next login, any device / installed app) + this device ----
  const userSettingsQuery = trpc.userSettings.get.useQuery(undefined, { enabled: Boolean(user), staleTime: 30000, retry: 1 });
  const saveUserSettingsMutation = trpc.userSettings.save.useMutation();
  const resetUserSettingsMutation = trpc.userSettings.reset.useMutation();
  const [settingsSavedAt, setSettingsSavedAt] = useState<string | null>(null);
  const [settingsSyncState, setSettingsSyncState] = useState<"idle"|"saving"|"saved"|"offline">("idle");
  const settingsHydratedFor = useRef<number | null>(null);
  const applyUserSettings = (raw: unknown, keepDeepLink = false) => {
    const v = normalizeUserSettings(raw);
    if (v.level in gradeOptions) setLevel(v.level as Level);
    setGrade(v.grade); if (v.pathway in pathwaySubjects) setPathway(v.pathway as Pathway);
    setPathwayConfirmed(v.pathwayConfirmed); setSubject(v.subject);
    setSelectedLearningAreas(v.selectedLearningAreas.length ? v.selectedLearningAreas : [v.subject]);
    setGenerationModeChoice(v.generationMode); setShowTextbookPages(v.showTextbookPages);
    try { localStorage.setItem(SHOW_TEXTBOOK_PAGES_STORAGE_KEY, v.showTextbookPages ? "on" : "off"); } catch {}
    if (user?.role === "admin") toggleAdminFreeDownload(v.adminFreeDownload);
    setTerm(v.term); setAcademicYear(v.academicYear); setWeeks(v.weeks); setLessonsPerWeek(v.lessonsPerWeek);
    setLessonDuration(v.lessonDuration); setDoubleLessons(normalizeDoubleLessons(v.doubleLessons, v.lessonsPerWeek));
    setSelectedTextbooks(v.selectedTextbooks); setTextbookPages(v.textbookPages); setAdditionalTextbooks(v.additionalTextbooks); setTextbookTocText(v.textbookTocText);
    setTeacher(v.teacher); setSchool(v.school); setDocType(v.docType); setSelectedDocumentTypes(v.selectedDocumentTypes);
    setDashboardView(v.dashboardView as typeof dashboardView); setFavoriteTypes(v.favoriteTypes); setFavoritesOnly(v.favoritesOnly); setPreviewScale(v.previewScale); setPreviewExpanded(v.previewExpanded);
    setStrand(v.strand); setSubStrand(v.subStrand); setSelectedStrands(v.selectedStrands); setSelectedSubStrands(v.selectedSubStrands);
    setAutomaticTermCoverage(v.automaticTermCoverage); setStartWeek(v.startWeek); setStartLesson(v.startLesson);
    setLastWeek(v.lastWeek); setLastLesson(v.lastLesson); setTermStartDate(v.termStartDate); setTermEndDate(v.termEndDate);
    setMethodology(v.methodology); setAssessmentApproach(v.assessmentApproach); setCompetencies(v.competencies); setPciValues(v.pciValues);
    setDocumentLayout(v.documentLayout); setAdditionalInstructions(v.additionalInstructions); setCurriculumScope(v.curriculumScope);
    setTargetEndTopic(v.targetEndTopic); setSelectedResources(v.selectedResources);
    if (keepDeepLink && exploreInitial?.level && exploreInitial.grade) {
      setLevel(exploreInitial.level); setGrade(exploreInitial.grade);
      setSubject(exploreInitial.area); setSelectedLearningAreas([exploreInitial.area]);
      setTerm(exploreInitial.term); setAcademicYear(exploreInitial.year);
      if (exploreInitial.docType) { setDocType(exploreInitial.docType); setSelectedDocumentTypes([exploreInitial.docType]); }
      setDashboardView(exploreInitial.view);
    }
  };
  const currentUserSettings = (): UserSettings => normalizeUserSettings({
    generationMode: generationModeChoice, showTextbookPages, adminFreeDownload, level, grade, subject, selectedLearningAreas,
    pathway, pathwayConfirmed, term, academicYear, weeks, lessonsPerWeek, lessonDuration, doubleLessons,
    selectedTextbooks, textbookPages, additionalTextbooks, textbookTocText, teacher, school, docType, selectedDocumentTypes,
    favoriteTypes, dashboardView, previewScale, previewExpanded, favoritesOnly, strand, subStrand, selectedStrands,
    selectedSubStrands, automaticTermCoverage, startWeek, startLesson, lastWeek, lastLesson, termStartDate, termEndDate,
    methodology, assessmentApproach, competencies, pciValues, documentLayout, additionalInstructions, curriculumScope, targetEndTopic, selectedResources,
  });
  // On login: server settings apply; first login merges this device's local settings into the account.
  useEffect(() => {
    if (!user || userSettingsQuery.isLoading || settingsHydratedFor.current === user.id) return;
    if (userSettingsQuery.isError) { // offline fallback: local settings
      const local = settingsFromLocalStorage(localStorage); if (local) applyUserSettings(local, true);
      settingsHydratedFor.current = user.id; setSettingsSyncState("offline"); return;
    }
    if (!userSettingsQuery.data) return;
    settingsHydratedFor.current = user.id;
    const local = settingsFromLocalStorage(localStorage);
    if (userSettingsQuery.data.settings) {
      const merged = mergeUserSettings(userSettingsQuery.data.settings, local);
      applyUserSettings(merged, true); setSettingsSavedAt(userSettingsQuery.data.updatedAt); setSettingsSyncState("saved");
      try { localStorage.setItem(USER_SETTINGS_KEY, JSON.stringify(merged)); } catch {}
    } else if (local) {
      applyUserSettings(local, true);
      void saveUserSettingsMutation.mutateAsync({ settings: local as unknown as Record<string, unknown>, mergeLocal: local as unknown as Record<string, unknown> })
        .then(r => { setSettingsSavedAt(r.updatedAt); setSettingsSyncState("saved"); })
        .catch(() => setSettingsSyncState("offline"));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, userSettingsQuery.data, userSettingsQuery.isError, userSettingsQuery.isLoading]);
  // On change (after hydration): save to this device immediately, debounce-save to account.
  useEffect(() => {
    if (!user || settingsHydratedFor.current !== user.id) return;
    const settings = currentUserSettings();
    try { localStorage.setItem(USER_SETTINGS_KEY, JSON.stringify(settings)); } catch {}
    setSettingsSyncState("saving");
    const timer = window.setTimeout(() => {
      void saveUserSettingsMutation.mutateAsync({ settings: settings as unknown as Record<string, unknown> })
        .then(r => { setSettingsSavedAt(r.updatedAt); setSettingsSyncState("saved"); })
        .catch(() => setSettingsSyncState("offline"));
    }, 1200);
    return () => window.clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, generationModeChoice, showTextbookPages, adminFreeDownload, level, grade, subject, selectedLearningAreas, pathway, pathwayConfirmed, term, academicYear, weeks, lessonsPerWeek, lessonDuration, doubleLessons, selectedTextbooks, textbookPages, additionalTextbooks, textbookTocText, teacher, school, docType, selectedDocumentTypes, favoriteTypes, dashboardView, previewScale, previewExpanded, favoritesOnly, strand, subStrand, selectedStrands, selectedSubStrands, automaticTermCoverage, startWeek, startLesson, lastWeek, lastLesson, termStartDate, termEndDate, methodology, assessmentApproach, competencies, pciValues, documentLayout, additionalInstructions, curriculumScope, targetEndTopic, selectedResources]);
  const restoreDefaultSettings = async () => {
    applyUserSettings(DEFAULT_USER_SETTINGS);
    try { localStorage.setItem(USER_SETTINGS_KEY, JSON.stringify(DEFAULT_USER_SETTINGS)); } catch {}
    if (user) { try { const r = await resetUserSettingsMutation.mutateAsync(); setSettingsSavedAt(r.updatedAt); setSettingsSyncState("saved"); } catch { setSettingsSyncState("offline"); } }
    setPreferencesMessage("Settings restored to defaults.");
  };
  const settingsSavedIndicator = user ? (
    <p className="settings-saved-indicator" role="status">
      {settingsSyncState === "saving" ? "Saving settings…" : settingsSyncState === "offline" ? "Settings saved on this device (offline — will sync to your account when online)" : settingsSavedAt ? `Settings saved ✓ Last saved ${new Date(settingsSavedAt).toLocaleString()}` : "Settings will be saved to your account for next login"}
      {" "}<button type="button" onClick={() => void restoreDefaultSettings()}>Restore defaults</button>
    </p>) : (
    <p className="settings-saved-indicator" role="status">Sign in to save your settings for easy access at next login. <button type="button" onClick={() => void restoreDefaultSettings()}>Restore defaults</button></p>);

  const saveCloudDocument = trpc.documents.save.useMutation();
  const deleteCloudDocument = trpc.documents.delete.useMutation({ onSuccess: () => cloudDocuments.refetch() });
  // Every generated resource gets its own typed library entry immediately.
  // Signed-in teachers get a cloud copy; guests retain a device copy.
  const persistGeneratedResource = (type: string, content: string) => {
    if (batchGenerating) return; // Batch generation saves each result in its own loop.
    const savedAt = new Date().toISOString();
    const metadata = { level, grade, pathway, subject, term, weeks, teacher, school, docType: type, showTextbookPages };
    const item: { id: string; title: string; content: string; savedAt: string; meta: string; cloudId?: number; metadata?: Record<string, unknown>; purchased?: boolean } = { id: `generated-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, title: type, content, savedAt, meta: `${grade} · ${subject} · ${term}`, metadata };
    setRecentDocuments(current => {
      const next = [item, ...current.filter(existing => !(existing.title === type && existing.content === content))].slice(0, 100);
      try { localStorage.setItem("britech-document-library", JSON.stringify(next.filter(entry => !entry.cloudId))); } catch { /* Keep the in-memory library available. */ }
      return next;
    });
    if (user) {
      void saveCloudDocument.mutateAsync({ documentType: type, level, grade, pathway, subject, title: `${type} - ${grade} - ${subject}`, content, metadata })
        .then(() => cloudDocuments.refetch())
        .catch(() => setPreferencesMessage("Saved on this device. Cloud sync could not finish; sign in again and retry Save to account."));
    }
  };
  const changePasswordMutation = trpc.auth.changePassword.useMutation({
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setAccountMessage("Your password has been changed successfully.");
    },
    onError: error => setAccountMessage(error.message || "Unable to change your password."),
  });
  const resetPaymentForPreview = () => {
    setPaymentVerified(false);
    setPurchaseId(null);
    setCheckoutRequestId(null);
    setAutoDownloadPending(false);
    setAutoDownloadDone(false);
  };
  // Clearing must remove every trace of the old preview (content, original,
  // payment unlock, quality) and suppress the demo table, otherwise the
  // placeholder scheme makes it look as if Clear did nothing.
  const clearGeneratedPreview = () => {
    setGenerated(false);
    setGeneratedContent("");
    setOriginalGeneratedContent("");
    setEditing(false);
    setDraftSaved(false);
    setGenerationQuality(null);
    setPreviewInfo(null); setDocumentToken(null); setGenerationSource(""); setKnecOnlineFound(null); fullContentRef.current = "";
    setPreviewCleared(true);
    setGenerationError("");
    resetPaymentForPreview();
  };
  const clearStaleKnecPreview = () => { clearGeneratedPreview(); setKnecSelection(null); setKnecOnlineFound(null); setKnecPreviewMode(false); setPreviewTab("preview"); setPaymentStatus(""); };
  const switchDashboardView = (view: typeof dashboardView) => { if (view !== dashboardView) clearStaleKnecPreview(); setDashboardView(view); setMobileNav(false); };
  // Auto-open preview: after every successful generation (any doc type,
  // exam generator, schemes, batch, offline) bring the PDF canvas into
  // view immediately — on mobile the preview sits below the builder, so
  // without this the teacher sees no change and thinks nothing happened.
  const showGeneratedPreview = () => {
    setDashboardView("home"); setActiveStep(4); setChoosingDocuments(false);
    setPreviewTab("preview"); setEditing(false); setMobileNav(false);
    const scroll = () => previewPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.requestAnimationFrame(() => window.setTimeout(scroll, 60));
    window.setTimeout(scroll, 450);
  };
  const applyPreviewGate = (full: string) => {
    const settings = normalizePreviewSettings(previewSettingsQuery.data);
    if (isAdminUser && settings.adminFullPreview) { fullContentRef.current = full; setPreviewInfo({ isPreview: false, percent: 100, lockedWords: 0, totalWords: full.split(/\s+/).filter(Boolean).length, shownWords: full.split(/\s+/).filter(Boolean).length, lockMessage: settings.lockMessage }); return full; }
    const truncated = truncatePreview(full, settings.previewPercent, settings.lockMessage);
    fullContentRef.current = full;
    setPreviewInfo({ isPreview: truncated.isPreview, percent: truncated.percent, lockedWords: truncated.lockedWords, totalWords: truncated.totalWords, shownWords: truncated.shownWords, lockMessage: settings.lockMessage });
    return truncated.content;
  };
  const generateDocument = trpc.generation.generate.useMutation({
    onSuccess: (result, variables) => {
      const activeDocType = variables.docType;
      const content = typeof result.content === "string" ? sanitizeGeneratedContent(result.content, { showTextbookPages: showTextbookPagesFromInstructions(variables.additionalInstructions || "") }).trim() : "";
      // Use exact types here so non-scheme resources can never inherit scheme validation.
      const schemeResult = isSchemeDocumentType(activeDocType);
      const schemeHeader = "| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | Learning Resources | ASSESSMENT | REMARKS |";
      const tableLines = content.split("\n").filter(line => line.trim().startsWith("|") && line.trim().endsWith("|"));
      if (content.length < (schemeResult ? 300 : 80) || (schemeResult && (!content.includes(schemeHeader) || tableLines.length < 4))) {
        setGenerated(false);
        setGeneratedContent("");
        setOriginalGeneratedContent("");
        setGenerationQuality(result.quality ?? null);
        setGenerationError(schemeResult ? "BRITECH received an incomplete scheme response and stopped it from showing as a blank document. Please try Generate again; the automatic engine will rebuild the full lesson table." : "BRITECH received an incomplete document response and stopped it from showing as a blank document. Please try Generate again.");
        return;
      }
      setDocType(activeDocType);
      setGenerationQuality(result.quality ?? null);
      setPreviewInfo((result as any).preview ?? null); setDocumentToken((result as any).documentToken ?? null); setGenerationSource((result as any).source === "uploaded-notes" ? "Admin-uploaded notes" : "BRITECH generation engine"); fullContentRef.current = "";
      setGeneratedContent(content);
      setOriginalGeneratedContent(content);
      setGenerated(true);
      setPreviewCleared(false);
      resetPaymentForPreview();
      setGenerationError("");
      setDraftSaved(true);
      setPaymentVerified(false); setPurchaseId(null); setCheckoutRequestId(null); setAutoDownloadDone(false);
      persistGeneratedResource(activeDocType, content);
      showGeneratedPreview();
    },
    onError: error => {
      setGenerated(false);
      setGeneratedContent("");
      setGenerationError(error.message || "Unable to generate this document. Please try again.");
    },
  });
  const automaticScheme = trpc.generation.generateAutomaticScheme.useMutation({
    onSuccess: (result, variables) => {
      const activeDocType = variables.docType;
      const content = typeof result.content === "string" ? sanitizeGeneratedContent(result.content, { showTextbookPages: showTextbookPagesFromInstructions(variables.additionalInstructions || "") }).trim() : "";
      const schemeHeader = "| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | Learning Resources | ASSESSMENT | REMARKS |";
      const tableLines = content.split("\n").filter(line => line.trim().startsWith("|") && line.trim().endsWith("|"));
      if (content.length < 300 || !content.includes(schemeHeader) || tableLines.length < 4) {
        setGenerated(false);
        setGeneratedContent("");
        setOriginalGeneratedContent("");
        setGenerationQuality(result.quality ?? null);
        setGenerationError("The automatic engine returned an incomplete scheme. No blank preview was saved. Try again after checking the selected grade, subject and topics.");
        return;
      }
      setDocType(activeDocType);
      setGenerationQuality(result.quality ?? null);
      setPreviewInfo((result as any).preview ?? null); setDocumentToken((result as any).documentToken ?? null); setGenerationSource((result as any).source === "uploaded-notes" ? "Admin-uploaded notes" : "BRITECH generation engine"); fullContentRef.current = "";
      setGeneratedContent(content);
      setOriginalGeneratedContent(content);
      setGenerated(true);
      setPreviewCleared(false);
      resetPaymentForPreview();
      setGenerationError("");
      setDraftSaved(true);
      setPaymentVerified(false); setPurchaseId(null); setCheckoutRequestId(null); setAutoDownloadDone(false);
      persistGeneratedResource(activeDocType, content);
      showGeneratedPreview();
    },
    onError: error => { setGenerated(false); setGeneratedContent(""); setGenerationError(error.message || "The automatic scheme engine could not complete this plan."); },
  });
  const downloadPdfMutation = trpc.payments.downloadPdf.useMutation();
  const [markingSchemeBusy, setMarkingSchemeBusy] = useState(false);
  const generatedMarkingScheme = trpc.knecPapers.generatedMarkingScheme.useMutation();
  const downloadAdminFreePdfMutation = trpc.payments.downloadAdminFreePdf.useMutation();
  const downloadReceiptPdfMutation = trpc.payments.downloadReceiptPdf.useMutation();
  const initiatePayment = trpc.payments.initiate.useMutation({
    onSuccess: result => { setPurchaseId(result.purchaseId); setCheckoutRequestId(result.checkoutRequestId || null); setPaymentStatus("STK Push sent. Enter your M-Pesa PIN on your phone; this page will unlock automatically after verification."); },
    onError: error => setPaymentStatus(error.message || "Unable to start the M-Pesa payment."),
  });
  const paymentQuery = trpc.payments.status.useQuery({ purchaseId: purchaseId ?? 0, checkoutRequestId: checkoutRequestId ?? "" }, {
    enabled: Boolean(purchaseId && checkoutRequestId),
    // Keep checking after payment success until the email result is recorded.
    refetchInterval: query => query.state.data?.status === "failed" ? false
      : query.state.data?.status === "success"
        ? (query.state.data.receiptEmailSentAt || query.state.data.emailDeliveryError ? false : 3000)
        : 3000,
  });
  const priceQuery = trpc.payments.price.useQuery({ documentType: docType }, { enabled: Boolean(generated), staleTime: 30000 });
  const paymentConfiguration = trpc.payments.configuration.useQuery();
  const aiProviderStatus = trpc.generation.providerStatus.useQuery(undefined, { staleTime: 300000 });
  const adminGenerationMode = normalizeGenerationMode((aiProviderStatus.data as any)?.generationMode);
  const generationMode: GenerationMode = generationModeChoice ?? adminGenerationMode;
  const availableAiCount = (aiProviderStatus.data as any)?.availableCount ?? aiProviderStatus.data?.configuredCount ?? 0;
  const generationModeSelector = (
    <div className="field generation-mode-field" style={{ gridColumn: "1 / -1" }}>
      <span>Generation mode</span>
      <div className="generation-mode-options" role="radiogroup" aria-label="Generation mode">
        {GENERATION_MODES.map(mode => (
          <button key={mode.value} type="button" role="radio" aria-checked={generationMode === mode.value}
            className={generationMode === mode.value ? "generation-mode-option selected" : "generation-mode-option"}
            onClick={() => setGenerationModeChoice(mode.value)}>
            <strong>{mode.label}{mode.value === adminGenerationMode ? " · Admin default" : ""}</strong>
            <small>{mode.description}</small>
          </button>
        ))}
      </div>
      <small>{availableAiCount} AI provider(s) available (configured API key) — only available AIs are used; unconfigured providers are skipped. Selected: {generationModeLabel(generationMode)}.</small>
    </div>
  );
  useEffect(() => {
    if (!paymentQuery.data) return;
    if (paymentQuery.data.status === "success") {
      setPaymentVerified(true);
      setPaymentStatus("Payment verified successfully. Your document is unlocked and downloading now.");
      setRecentDocuments(current => {
        const savedAt = new Date().toISOString();
        const item = { id: `purchased-${purchaseId}`, title: docType, content: showTextbookPages ? generatedContent : stripTextbookPageCitations(generatedContent), savedAt, meta: `${grade} · ${subject} · ${term} · Purchased resource`, cloudId: undefined, metadata: currentDraftMetadata, purchased: true };
        const next = [item, ...current.filter(existing => !(existing.purchased && existing.title === item.title && existing.meta === item.meta))].slice(0, 100);
        try { localStorage.setItem("britech-document-library", JSON.stringify(next.filter(entry => !entry.cloudId))); } catch { /* The server-side account copy remains permanent. */ }
        return next;
      });
      if (!autoDownloadDone && !autoDownloadPending) setAutoDownloadPending(true);
    }
    else if (paymentQuery.data.status === "failed") setPaymentStatus("The payment was not completed. You can request a new STK Push.");
  }, [paymentQuery.data]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("britech-latest-draft");
      if (!saved) return;
      const draft = JSON.parse(saved);
      if (!draft || typeof draft !== "object") return;
      const restoredShowTextbookPages = draft.showTextbookPages !== undefined ? parseShowTextbookPagesPreference(draft.showTextbookPages) : showTextbookPages;
      try { if (localStorage.getItem(SHOW_TEXTBOOK_PAGES_STORAGE_KEY) !== null && draft.showTextbookPages !== undefined) setShowTextbookPages(restoredShowTextbookPages); } catch { /* keep default Off */ }
      if (typeof draft.content === "string" && draft.content && !generatedContent) {
        setGeneratedContent(sanitizeGeneratedContent(draft.content, { showTextbookPages: restoredShowTextbookPages })); setGenerated(true);
      }
      const restoredLevel = typeof draft.level === "string" && draft.level in gradeOptions ? draft.level as Level : level;
      if (typeof draft.level === "string" && draft.level in gradeOptions) setLevel(draft.level as Level);
      if (typeof draft.grade === "string" && gradeOptions[restoredLevel].includes(draft.grade)) setGrade(draft.grade);
      if (typeof draft.pathway === "string" && draft.pathway in pathwaySubjects) { setPathway(draft.pathway as Pathway); setPathwayConfirmed(true); }
      if (typeof draft.subject === "string") { const restoredAreas = normalizeSingleLearningArea(draft.selectedLearningAreas, draft.subject); setSubject(restoredAreas[0] ?? draft.subject); setSelectedLearningAreas(restoredAreas); }
      if (typeof draft.strand === "string") setStrand(draft.strand);
      if (typeof draft.subStrand === "string") setSubStrand(draft.subStrand);
      if (Array.isArray(draft.selectedStrands)) setSelectedStrands(draft.selectedStrands.filter((item: unknown): item is string => typeof item === "string"));
      if (Array.isArray(draft.selectedSubStrands)) setSelectedSubStrands(draft.selectedSubStrands.filter((item: unknown): item is string => typeof item === "string"));
      setAutomaticTermCoverage(restoredAutomaticTermCoverage({ savedFlag: draft.automaticTermCoverage, selectedSubStrands: Array.isArray(draft.selectedSubStrands) ? draft.selectedSubStrands : [] }));
      if (typeof draft.targetEndTopic === "string") setTargetEndTopic(draft.targetEndTopic);
      if (typeof draft.academicYear === "string") setAcademicYear(draft.academicYear);
      if (typeof draft.lessonsPerWeek === "string") setLessonsPerWeek(draft.lessonsPerWeek);
      if (draft.doubleLessons !== undefined) setDoubleLessons(normalizeDoubleLessons(draft.doubleLessons, typeof draft.lessonsPerWeek === "string" ? draft.lessonsPerWeek : lessonsPerWeek));
      if (typeof draft.lastWeek === "string") setLastWeek(draft.lastWeek);
      if (typeof draft.lastLesson === "string") setLastLesson(draft.lastLesson);
      if (typeof draft.lessonDuration === "string") setLessonDuration(draft.lessonDuration);
      if (typeof draft.startWeek === "string") setStartWeek(draft.startWeek);
      if (typeof draft.startLesson === "string") setStartLesson(draft.startLesson);
      { const restoredDates = normalizeTermDates(typeof draft.termStartDate === "string" ? draft.termStartDate : "", typeof draft.termEndDate === "string" ? draft.termEndDate : "", Number(draft.weeks) || 12); setTermStartDate(restoredDates.error ? "" : restoredDates.start); setTermEndDate(restoredDates.error ? "" : restoredDates.end); }
      if (typeof draft.nonTeachingWeeks === "string") setNonTeachingWeeks(draft.nonTeachingWeeks);
      if (Array.isArray(draft.nonTeachingPeriods)) setNonTeachingPeriods(draft.nonTeachingPeriods.filter((item: any) => Number.isInteger(Number(item.week)) && Number(item.week) >= 1 && Number(item.week) <= 52 && typeof item.name === "string" && Number.isInteger(Number(item.days)) && Number(item.days) >= 1 && Number(item.days) <= 5).map((item: any) => ({ id: String(item.id || `break-${item.week}-${item.name}`), week: Number(item.week), name: item.name, days: Number(item.days) })));
      if (typeof draft.referenceTemplateId === "string") setReferenceTemplateId(draft.referenceTemplateId);
      if (typeof draft.calendarDates === "string") setCalendarDates(draft.calendarDates);
      if (["event", "week", "period"].includes(draft.calendarView)) setCalendarView(draft.calendarView);
      if (Array.isArray(draft.schoolEvents)) setSchoolEvents(sanitizeSchoolEvents(draft.schoolEvents));
      if (typeof draft.availableResources === "string") setAvailableResources(draft.availableResources);
      if (Array.isArray(draft.selectedResources)) setSelectedResources(normalizeMultiSelection(draft.selectedResources, []));
      if (Array.isArray(draft.selectedTextbooks)) setSelectedTextbooks(normalizeMultiSelection(draft.selectedTextbooks, []));
      if (typeof draft.textbookPages === "string") setTextbookPages(normalizeTextbookPageReference(draft.textbookPages));
      if (typeof draft.textbookTocText === "string") setTextbookTocText(draft.textbookTocText);
      if (typeof draft.additionalTextbooks === "string") setAdditionalTextbooks(draft.additionalTextbooks);
      if (draft.methodology !== undefined) setMethodology(normalizeMultiSelection(draft.methodology, ["Learner-centred"]));
      if (draft.assessmentApproach !== undefined) setAssessmentApproach(normalizeMultiSelection(draft.assessmentApproach, ["Formative and performance-based"]));
      if (draft.competencies !== undefined) setCompetencies(normalizeMultiSelection(draft.competencies, ["Communication", "Collaboration", "Critical thinking"]));
      if (draft.pciValues !== undefined) setPciValues(normalizeMultiSelection(draft.pciValues, ["Inclusion", "Safety", "Responsibility"]));
      if (typeof draft.documentLayout === "string") setDocumentLayout(draft.documentLayout);
      if (typeof draft.content === "string") setOriginalGeneratedContent(sanitizeGeneratedContent(draft.content));
      if (typeof draft.docType === "string") setDocType(draft.docType);
      if (typeof draft.term === "string") setTerm(draft.term);
      if (typeof draft.weeks === "string") setWeeks(draft.weeks);
      if (typeof draft.teacher === "string") setTeacher(draft.teacher);
      if (typeof draft.school === "string") setSchool(draft.school);
      if (typeof draft.additionalInstructions === "string") setAdditionalInstructions(draft.additionalInstructions);
      if (typeof draft.curriculumScope === "string") setCurriculumScope(draft.curriculumScope);
      // A shareable explore link wins over the restored draft selection.
      if (exploreInitial?.level && exploreInitial.grade) {
        setLevel(exploreInitial.level); setGrade(exploreInitial.grade);
        setSubject(exploreInitial.area); setSelectedLearningAreas([exploreInitial.area]);
        setTerm(exploreInitial.term); setAcademicYear(exploreInitial.year);
        if (exploreInitial.docType) { setDocType(exploreInitial.docType); setSelectedDocumentTypes([exploreInitial.docType]); }
        setDashboardView(exploreInitial.view);
        if (exploreInitial.view === "home") setActiveStep(3);
      }
    } catch { /* Ignore an invalid or older local draft. */ }
  // Restore the last saved preview once when the workspace opens.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!user) { setRecentDocuments(current => current.filter(item => !item.cloudId)); return; }
    if (cloudDocuments.isFetching) return;
    const rows = cloudDocuments.data ?? [];
    const cloudItems = rows.map((row: any) => ({ id: `cloud-${row.id}`, cloudId: Number(row.id), title: row.documentType || row.title, content: typeof row.content === "string" ? row.content : row.content?.markdown || "", savedAt: row.updatedAt || row.createdAt || new Date().toISOString(), meta: `${row.grade} · ${row.subject} · ${row.content?.metadata?.term || "Saved"} · ${row.status === "purchased" ? "Purchased resource" : "Cloud draft"}`, metadata: row.content?.metadata || {}, purchased: row.status === "purchased" }));
    setRecentDocuments(current => [...cloudItems, ...current.filter(item => !item.cloudId && !cloudItems.some(cloud => cloud.title === item.title && cloud.meta.startsWith(item.meta)))].slice(0, 100));
  }, [cloudDocuments.data, cloudDocuments.isFetching, user?.id]);

  useEffect(() => {
    try { localStorage.setItem("britech-favorite-types", JSON.stringify(favoriteTypes)); } catch { /* Storage may be disabled. */ }
  }, [favoriteTypes]);

  // Double lessons must stay valid for the lessons-per-week setting:
  // prune out-of-range or overlapping pairs whenever it changes.
  useEffect(() => {
    setDoubleLessons(current => {
      const next = normalizeDoubleLessons(current, lessonsPerWeek);
      return next.length === current.length && next.every((item, index) => item === current[index]) ? current : next;
    });
  }, [lessonsPerWeek]);


  useEffect(() => {
    if (!generated || !generatedContent.trim()) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem("britech-latest-draft", JSON.stringify({ level, grade, pathway, subject, selectedLearningAreas, strand, subStrand, selectedStrands, selectedSubStrands, automaticTermCoverage, targetEndTopic, docType, term, weeks, teacher, school, academicYear, lessonsPerWeek, lessonDuration, doubleLessons, lastWeek, lastLesson, startWeek, startLesson, termStartDate, termEndDate, nonTeachingWeeks, nonTeachingPeriods, referenceTemplateId, calendarDates, calendarView, schoolEvents, availableResources, selectedResources, selectedTextbooks, textbookPages, showTextbookPages, textbookTocText, additionalTextbooks, methodology, assessmentApproach, competencies, pciValues, documentLayout, additionalInstructions, curriculumScope, content: showTextbookPages ? generatedContent : stripTextbookPageCitations(generatedContent), savedAt: new Date().toISOString() }));
        setLastAutoSaved(new Date());
      } catch { /* Keep the editor usable when device storage is unavailable. */ }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [generated, generatedContent, level, grade, pathway, subject, selectedLearningAreas, strand, subStrand, selectedStrands, selectedSubStrands, automaticTermCoverage, targetEndTopic, docType, term, weeks, teacher, school, academicYear, lessonsPerWeek, lessonDuration, doubleLessons, lastWeek, lastLesson, startWeek, startLesson, termStartDate, termEndDate, nonTeachingWeeks, nonTeachingPeriods, referenceTemplateId, calendarDates, calendarView, schoolEvents, availableResources, selectedResources, selectedTextbooks, textbookPages, showTextbookPages, textbookTocText, additionalTextbooks, methodology, assessmentApproach, competencies, pciValues, documentLayout, additionalInstructions, curriculumScope]);

  const shortcutActions = useRef({ saveDraft: () => {}, requestGeneration: () => {} });
  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key.toLowerCase() === "s") { event.preventDefault(); shortcutActions.current.saveDraft(); }
      if (event.key === "Enter" && activeStep === 4 && !generateDocument.isPending) { event.preventDefault(); shortcutActions.current.requestGeneration(); }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, [activeStep, generateDocument.isPending]);

  useEffect(() => {
    if (dashboardView !== "home" || activeStep !== 3) return;
    const scrollTimer = window.setTimeout(() => document.getElementById("document-generator")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    return () => window.clearTimeout(scrollTimer);
  }, [dashboardView, activeStep]);

  const wordCount = useMemo(() => generatedContent.trim() ? generatedContent.trim().split(/\s+/).length : 0, [generatedContent]);
  const schemeQualityChecks = useMemo(() => schemeCompleteness(generatedContent), [generatedContent]);
  const schemeStats = useMemo(() => schemeRowStats(generatedContent), [generatedContent]);
  const isSchemeDocument = docType === "Schemes of Work" || docType === "Annual Teaching Plans";
  const gradeList = gradeOptions[level];
  const subjectList = useMemo(() => level === "Senior School" ? pathwaySubjects[pathway] : subjects[level][grade] ?? [], [level, grade, pathway]);
  const strands = useMemo(() => strandOptions[subject] ?? strandOptions.default, [subject]);
  const moeCalendar = useMemo(() => schoolCalendarFor(level, grade, term, academicYear), [level, grade, term, academicYear]);
  useEffect(() => {
    if (!calendarAuto || !moeCalendar) return;
    setWeeks(String(moeCalendar.weeks));
    setTermStartDate(moeCalendar.opens);
    setTermEndDate(moeCalendar.closes);
    setCalendarDates(calendarDatesText(moeCalendar));
    setNonTeachingWeeks(calendarBreaksText(moeCalendar));
  }, [calendarAuto, moeCalendar]);
  const subStrands = useMemo(() => [...new Set((selectedStrands.length ? selectedStrands : strands).flatMap(item => subtopicsForStrand(item, subStrandOptions)))], [selectedStrands, strands]);
  // Default AUTOMATIC term-content selection: preselect this term's
  // workload (sequential block per term) whenever grade/subject/term
  // changes. Manual deselect/reselect sets automaticTermCoverage=false
  // and wins until the teacher re-applies automatic or changes
  // grade/subject/term (which resets automatic on).
  useEffect(() => {
    if (!automaticTermCoverage) return;
    const auto = autoSelectTermContent({ groups: topicGroupsForStrands(strands, subStrandOptions), term, weeks: Number(weeks) || 13, lessonsPerWeek: Number(lessonsPerWeek) || 5 });
    // First-arrival fix: depend on the selection itself, not only on
    // grade/subject/term. Re-entering with the same grade/subject/term
    // as a restored draft clears the selection while automatic is
    // already on and those deps are unchanged, which previously left
    // Step 4 at "automatic … (0 sub-strands)" with Continue disabled.
    if (!automaticSelectionNeedsFill({ automatic: automaticTermCoverage, selectedSubStrands, autoTopics: auto.topics })) return;
    setSelectedStrands(auto.strands);
    setSelectedSubStrands(auto.topics);
    if (auto.strands[0]) setStrand(auto.strands[0]);
    if (auto.topics[0]) setSubStrand(auto.topics[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [automaticTermCoverage, grade, subject, term, strands, selectedSubStrands, weeks, lessonsPerWeek]);
  useEffect(() => {
    if (targetEndTopic && targetEndTopic !== "Final topic for this term" && !subStrands.includes(targetEndTopic)) setTargetEndTopic("");
  }, [subStrands, targetEndTopic]);
  // Restored drafts/preferences can carry strands from another subject
  // (e.g. Mathematics topics under English). Prune anything that does not
  // belong to the current subject so generation never inherits it.
  useEffect(() => {
    const validTopics = new Set(strands.flatMap(item => subtopicsForStrand(item, subStrandOptions)));
    setSelectedStrands(current => {
      const next = current.filter(item => strands.includes(item));
      return next.length === current.length ? current : next;
    });
    setSelectedSubStrands(current => {
      const next = current.filter(item => validTopics.has(item));
      return next.length === current.length ? current : next;
    });
    if (!strands.includes(strand)) setStrand(strands[0]);
    if (!validTopics.has(subStrand)) setSubStrand([...validTopics][0] ?? subStrand);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject, grade, strands]);
  // Last lesson always mirrors the schedule: start + weeks - 1, final
  // lesson of the week (13 weeks x 5/week from week 1 => Week 13, Lesson 5).
  useEffect(() => {
    const weekCount = Math.max(1, Math.min(52, Number(weeks) || 13));
    const firstWeek = Math.max(1, Math.min(52, Number(startWeek) || 1));
    setLastWeek(String(Math.min(52, firstWeek + weekCount - 1)));
    setLastLesson(String(Math.max(1, Math.min(20, Number(lessonsPerWeek) || 5))));
  }, [weeks, startWeek, lessonsPerWeek]);
  // Reference-book options/selection belong to the current grade + single
  // learning area only. This also prunes restored drafts/preferences and
  // direct subject changes (e.g. KNEC catalogue) that bypass the pickers.
  // Teacher-added titles (additionalTextbooks) are deliberately untouched.
  useEffect(() => {
    const next = pruneTextbookSelection(approvedBookCatalog, grade, [subject], selectedTextbooks);
    if (next.length !== selectedTextbooks.length || next.some((title, index) => title !== selectedTextbooks[index])) setSelectedTextbooks(next);
    if (schemeReferenceBook && !next.includes(schemeReferenceBook)) setSchemeReferenceBook(next[0] ?? "");
  }, [level, grade, pathway, subject, selectedLearningAreas, selectedTextbooks, schemeReferenceBook]);
  const visibleDocumentTypes = useMemo(() => documentTypes.filter(([title, description]) => (!favoritesOnly || favoriteTypes.includes(title)) && `${title} ${description}`.toLowerCase().includes(resourceQuery.toLowerCase())), [resourceQuery, favoritesOnly, favoriteTypes]);
  const filteredRecentDocuments = useMemo(() => recentDocuments.filter(item => `${item.title} ${item.meta}`.toLowerCase().includes(recentQuery.toLowerCase())), [recentDocuments, recentQuery]);
  const schemeDocuments = useMemo(() => recentDocuments.filter(item => ["Schemes of Work", "Annual Teaching Plans"].includes(item.title)).filter(item => {
    const matchesQuery = `${item.title} ${item.meta} ${String(item.metadata?.school ?? "")}`.toLowerCase().includes(schemeQuery.toLowerCase());
    const matchesStatus = schemeStatusFilter === "all" || (schemeStatusFilter === "purchased" ? item.purchased : !item.purchased);
    return matchesQuery && matchesStatus;
  }), [recentDocuments, schemeQuery, schemeStatusFilter]);
  const allSchemeDocuments = useMemo(() => recentDocuments.filter(item => ["Schemes of Work", "Annual Teaching Plans"].includes(item.title)), [recentDocuments]);
  const openSavedScheme = (item: typeof recentDocuments[number]) => {
    const metadata = item.metadata as Record<string, any> | undefined;
    setDocType(item.title);
    setSelectedDocumentTypes([item.title]);
    const savedShowTextbookPages = metadata?.showTextbookPages !== undefined ? parseShowTextbookPagesPreference(metadata.showTextbookPages) : showTextbookPages;
    try { if (localStorage.getItem(SHOW_TEXTBOOK_PAGES_STORAGE_KEY) !== null && metadata?.showTextbookPages !== undefined) setShowTextbookPages(savedShowTextbookPages); } catch { /* keep default Off */ }
    setGeneratedContent(sanitizeGeneratedContent(item.content, { showTextbookPages: savedShowTextbookPages }));
    setOriginalGeneratedContent(sanitizeGeneratedContent(item.content));
    setGenerated(Boolean(item.content)); setPreviewCleared(false);
    if (metadata) {
      if (metadata.level && metadata.level in gradeOptions) setLevel(metadata.level);
      if (typeof metadata.grade === "string") setGrade(metadata.grade);
      if (typeof metadata.subject === "string") setSubject(metadata.subject);
      if (typeof metadata.term === "string") setTerm(metadata.term);
      if (typeof metadata.weeks === "string") setWeeks(metadata.weeks);
      if (typeof metadata.academicYear === "string") setAcademicYear(metadata.academicYear);
      if (typeof metadata.teacher === "string") setTeacher(metadata.teacher);
      if (typeof metadata.school === "string") setSchool(metadata.school);
      if (typeof metadata.pathway === "string" && Object.prototype.hasOwnProperty.call(pathwaySubjects, metadata.pathway)) { setPathway(metadata.pathway as Pathway); setPathwayConfirmed(true); }
      if (typeof metadata.lessonsPerWeek === "string") setLessonsPerWeek(metadata.lessonsPerWeek);
      if (typeof metadata.lessonDuration === "string") setLessonDuration(metadata.lessonDuration);
      if (metadata.doubleLessons !== undefined) setDoubleLessons(normalizeDoubleLessons(metadata.doubleLessons, typeof metadata.lessonsPerWeek === "string" ? metadata.lessonsPerWeek : lessonsPerWeek));
    }
    setGenerated(Boolean(item.content)); setPreviewCleared(false);
    setDashboardView("home");
    setActiveStep(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const isScheme = docType === "Schemes of Work";
  const isFreeDocumentEngine = !isSchemeDocumentType(docType);
  const exactSchemeFlow = selectedDocumentTypes.length === 1 && !choosingDocuments;
  const schemeTopicGroups = topicGroupsForStrands(strands, subStrandOptions).map(group => ({ topic: group.strand, subtopics: group.subtopics }));
  const termDates = normalizeTermDates(termStartDate, termEndDate, Number(weeks) || 12);
  const schemeBookOptions = filterTextbooks(approvedBookCatalog, { grade, learningAreas: [subject] });
  const visibleTextbooks = filterTextbooks(approvedBookCatalog, { grade, learningAreas: [subject], query: textbookQuery });
  const teacherAddedTextbooks = parseTeacherAddedTextbooks(additionalTextbooks);
  const selectedCatalogueBook = approvedBookCatalog.find(item => item.title === selectedTextbooks[0]) ?? null;
  const bookPageDataAvailable = Boolean(selectedCatalogueBook?.contents?.length || textbookTocText.trim());
  const textbookPageValidation = validateTextbookPageReference({ selectedTextbooks, additionalTextbooks, textbookPages, textbookTocText, pageDataAvailable: bookPageDataAvailable, showTextbookPages });
  // Auto-select depends on the selected textbook AND the strand/sub-strands
  // the teacher actually selected (Step 4), never on default strand state.
  const autoPageTopics = [...selectedSubStrands, ...selectedStrands].filter(Boolean);
  const autoPage = showTextbookPages && (selectedTextbooks.length || additionalTextbooks.trim())
    ? autoTextbookPages({ book: selectedCatalogueBook, bookTitle: selectedTextbooks[0] ?? parseTeacherAddedTextbooks(additionalTextbooks)[0] ?? "", teacherTocText: textbookTocText, topics: autoPageTopics })
    : null;
  const autoPageBookKey = [grade, pathway, subject, selectedTextbooks.join(";"), additionalTextbooks].join("|");
  const autoPageSelectionKey = [autoPageBookKey, strand, subStrand, selectedStrands.join(";"), selectedSubStrands.join(";")].join("|");
  const lastAutoPageSelectionKey = useRef(autoPageSelectionKey);
  const lastAutoPageBookKey = useRef(autoPageBookKey);
  useEffect(() => {
    if (!showTextbookPages) return; // Pages hidden: keep the stored value for when the teacher turns them back on.
    const selectionChanged = lastAutoPageSelectionKey.current !== autoPageSelectionKey;
    const bookSelectionChanged = lastAutoPageBookKey.current !== autoPageBookKey;
    lastAutoPageSelectionKey.current = autoPageSelectionKey;
    lastAutoPageBookKey.current = autoPageBookKey;
    const next = resolveAutoInsertedPage({ currentValue: textbookPages, autoLabel: autoPage?.label ?? null, autoInsertedValue: autoInsertedPage, manualOverride: textbookPageManual, selectionChanged, bookSelectionChanged });
    if (next.value !== textbookPages) setTextbookPages(next.value);
    if (next.autoInsertedValue !== autoInsertedPage) setAutoInsertedPage(next.autoInsertedValue);
    if (next.manualOverride !== textbookPageManual) setTextbookPageManual(next.manualOverride);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPageSelectionKey, autoPage?.label, textbookTocText, showTextbookPages]);
  useEffect(() => {
    if (!generationError) return;
    if (generated) { setGenerationError(""); return; }
    if (/required page|textbook page/i.test(generationError) && textbookPageValidation.ok) setGenerationError("");
    else if (/term (start|end) date/i.test(generationError) && !termDates.error) setGenerationError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generationError, generated, textbookPageValidation.ok, termDates.error]);
  const genericCoverageSteps = usesGenericCoverageSteps(strands, subStrandOptions);
  const autoPageMessage = !showTextbookPages ? "" : autoPage
    ? `Required page auto-selected from ${autoPage.bookTitle || "your selected book"} for ${autoPage.matches.map(match => `“${match.topic}” pp. ${match.pages}`).join("; ")}${autoPage.unmatchedTopics.length ? `. No sourced page in this book for: ${autoPage.unmatchedTopics.join(", ")} — add it manually if needed` : ""}. Pages are scheme-cited for this book — check your edition. You can edit it — your edit is kept until you change the textbook, grade, pathway, learning area, strand or sub-strand.`
    : (selectedTextbooks.length || additionalTextbooks.trim())
      ? autoPageTopics.length
        ? bookPageDataAvailable
          ? `No page in the contents of ${selectedTextbooks[0] ?? "your selected book"} matches the selected strand/sub-strand yet, so none was auto-selected and none will be guessed. Enter the printed page(s) manually, or paste/upload the book's table of contents below. Generation is not blocked.`
          : `No verified contents page data is stored for ${selectedTextbooks[0] ?? "your selected book"} yet, so the page cannot auto-select and none will be guessed. Paste or upload the book's table of contents and BRITECH will auto-select the page for your strand/sub-strand, or enter the printed page(s) manually. Generation is not blocked.`
        : `Select your strand/sub-strands in the next step and the required page will auto-select itself from ${selectedTextbooks[0] ?? "your selected book"}'s contents. You can also enter it manually now.`
      : "";

  const changeShowTextbookPages = (next: boolean) => {
    setShowTextbookPages(next);
    try { localStorage.setItem(SHOW_TEXTBOOK_PAGES_STORAGE_KEY, next ? "on" : "off"); } catch { /* Storage may be disabled. */ }
    if (!next) {
      // Update the current preview/downloads immediately; the original is
      // kept so turning pages back on can restore the citations.
      setGeneratedContent(current => stripTextbookPageCitations(current));
      setGenerationError(current => /required page|textbook page/i.test(current) ? "" : current);
    } else if (originalGeneratedContent && /\bpp?\.\s*\d/.test(originalGeneratedContent) && !/\bpp?\.\s*\d/.test(generatedContent)) {
      setGeneratedContent(originalGeneratedContent);
    }
  };
  const renderTextbookPageToggle = (placement: "prominent" | "standard" = "standard") => (
    <div className={cn("textbook-page-toggle", placement === "prominent" && "textbook-page-toggle-prominent")} data-testid="textbook-page-toggle">
      <span><span className="textbook-page-toggle-eyebrow">REFERENCE TEXTBOOK PAGE</span><strong>Show reference textbook page automatically</strong><small>{showTextbookPages ? "On: the exact page is auto-selected from your textbook + strand/sub-strand and shown in the scheme." : "Off: no page numbers in the scheme — textbook titles and lesson materials only, and no page is required."}</small></span>
      <div className="textbook-page-toggle-options" role="group" aria-label="Show reference textbook page automatically">
        <button type="button" aria-pressed={showTextbookPages} className={cn(showTextbookPages && "selected")} onClick={() => changeShowTextbookPages(true)}>On</button>
        <button type="button" aria-pressed={!showTextbookPages} className={cn(!showTextbookPages && "selected")} onClick={() => changeShowTextbookPages(false)}>Off</button>
      </div>
    </div>
  );
  const clearStaleTextbookSelection = () => { setSelectedTextbooks([]); setSchemeReferenceBook(""); setTextbookPages(""); setTextbookPageManual(false); setAutoInsertedPage(""); setTextbookTocText(""); setTextbookTocMessage(""); setTextbookQuery(""); /* keep teacher-added additionalTextbooks */ };
  const resetCurriculumFocus = (nextSubject: string) => { if (nextSubject !== subject) { clearStaleTextbookSelection(); clearGeneratedPreview(); } setSubject(nextSubject); setSelectedLearningAreas([nextSubject]); const nextStrand = (strandOptions[nextSubject] ?? strandOptions.default)[0]; const nextSubStrand = (subStrandOptions[nextStrand] ?? subStrandOptions.default)[0]; setStrand(nextStrand); setSubStrand(nextSubStrand); setSelectedStrands([]); setSelectedSubStrands([]); setAutomaticTermCoverage(true); };
  const changeLevel = (next: Level) => { if (next !== level) clearGeneratedPreview(); clearStaleTextbookSelection(); setGenerationError(""); setLevel(next); setPathwayConfirmed(next !== "Senior School"); const nextGrade = gradeOptions[next].includes(grade) ? grade : next === "Primary School" ? "Grade 4" : gradeOptions[next][0]; setGrade(nextGrade); const nextSubjectList = next === "Senior School" ? pathwaySubjects[pathway] : subjects[next][nextGrade] ?? []; resetCurriculumFocus(defaultSubjectForLevel(next, nextSubjectList, pathway)); setActiveStep(1); };
  useEffect(() => {
    if (subjectList.length && !subjectList.includes(subject)) {
      const nextSubject = defaultSubjectForLevel(level, subjectList, pathway);
      clearStaleTextbookSelection();
      setSubject(nextSubject);
      setSelectedLearningAreas([nextSubject]);
      const nextStrand = (strandOptions[nextSubject] ?? strandOptions.default)[0];
      const nextSubStrand = (subStrandOptions[nextStrand] ?? subStrandOptions.default)[0];
      setStrand(nextStrand);
      setSubStrand(nextSubStrand);
      setSelectedStrands([]);
      setSelectedSubStrands([]);
      setAutomaticTermCoverage(true);
    }
  }, [subjectList, subject]);
  const changeGrade = (next: string) => { if (next !== grade) clearGeneratedPreview(); clearStaleTextbookSelection(); setGrade(next); const list = level === "Senior School" ? pathwaySubjects[pathway] : subjects[level][next] ?? []; resetCurriculumFocus(list.includes(subject) ? subject : defaultSubjectForLevel(level, list, pathway)); };  const changePathway = (next: Pathway) => { setPathway(next); setPathwayConfirmed(true); const list = pathwaySubjects[next]; resetCurriculumFocus(list.includes(subject) ? subject : defaultSubjectForLevel("Senior School", list, next)); };
  const editAutomaticCoverage = () => {
    const allTopics = [...new Set(strands.flatMap(item => subtopicsForStrand(item, subStrandOptions)))];
    setSelectedStrands(strands);
    setSelectedSubStrands(allTopics);
    setStrand(strands[0] ?? strand);
    setSubStrand(allTopics[0] ?? subStrand);
    setAutomaticTermCoverage(false);
  };
  const useAutomaticCoverage = () => {
    const auto = autoSelectTermContent({ groups: topicGroupsForStrands(strands, subStrandOptions), term, weeks: Number(weeks) || 13, lessonsPerWeek: Number(lessonsPerWeek) || 5 });
    setSelectedStrands(auto.strands);
    setSelectedSubStrands(auto.topics);
    if (auto.strands[0]) setStrand(auto.strands[0]);
    if (auto.topics[0]) setSubStrand(auto.topics[0]);
    setTargetEndTopic("");
    setAutomaticTermCoverage(true);
  };
  const focusDocumentGenerator = () => {
    window.setTimeout(() => document.getElementById("document-generator")?.scrollIntoView({ behavior: "smooth", block: "start" }), 40);
  };
  const openGenerator = (nextDocType?: string, startStep = 1) => {
    if (nextDocType) { selectDocumentType(nextDocType); setSelectedDocumentTypes([nextDocType]); }
    // "Choose documents" (startStep 2) must show the document-type list.
    // Without this, the exact 6-step flow reinterpreted step 2 as
    // "Select Grade" and CATs/exams/marking schemes were unreachable.
    clearStaleKnecPreview();
    setChoosingDocuments(startStep === 2);
    if (startStep === 2) { setResourceQuery(""); setFavoritesOnly(false); }
    setDashboardView("home");
    // Every document type now follows the same guided four-stage procedure as Schemes of Work.
    // Shortcuts open at curriculum selection so teachers can confirm level, grade and subject first.
    setActiveStep(startStep);
    focusDocumentGenerator();
  };
  // Explore hub / deep-link target: preselect the real flow for the
  // chosen grade + category, show the selection, and make the URL
  // shareable. Form 3/4 land on KCSE papers/practice with a label.
  const applyExploreTarget = (target: ExploreTarget) => {
    setExploreMessage(target.notice ?? `${target.gradeLabel} · ${target.area} · ${target.term} ${target.year} · ${target.categoryLabel} selected — check the details below, then continue.`);
    try {
      window.history.replaceState(null, "", `${window.location.pathname}${serializeExploreParams({ gradeId: target.gradeId, categoryId: target.categoryId, term: target.term, year: target.year, area: target.area })}`);
      document.title = `${target.gradeLabel} ${target.area} ${target.categoryLabel} ${target.year} | BRITECH EDU RESOURCES`;
    } catch { /* URL update is best-effort */ }
    if (target.view === "pastpapers") {
      const knecLevel = target.gradeId.startsWith("form-") || target.level === "Senior School" ? "KCSE"
        : target.grade === "Grade 9" ? "KJSEA" : target.grade === "Grade 6" ? "KPSEA" : null;
      if (!knecLevel) {
        // KNEC national papers exist for Grade 6 (KPSEA), Grade 9 (KJSEA)
        // and KCSE — other grades get honest exam practice instead.
        setExploreMessage(`${target.gradeLabel} has no KNEC national paper yet (KPSEA is Grade 6, KJSEA is Grade 9). Opening Exam Generator practice for ${target.gradeLabel} ${target.area}.`);
        if (target.level && target.grade) setExamSeed({ level: target.level, grade: target.grade, area: target.area, term: target.term });
        setDashboardView("examgenerator");
        window.setTimeout(() => document.querySelector(".exam-generator-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
        return;
      }
      setKnecSeed(knecLevel);
      setDashboardView("pastpapers");
      window.setTimeout(() => document.querySelector(".knec-real-papers-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      return;
    }
    if (target.view === "examgenerator" && target.level && target.grade) {
      setExamSeed({ level: target.level, grade: target.grade, area: target.area, term: target.term });
      setDashboardView("examgenerator");
      window.setTimeout(() => document.querySelector(".exam-generator-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      return;
    }
    if (!target.level || !target.grade) return;
    const area = target.level === "Senior School" && !pathwaySubjects[pathway].includes(target.area)
      ? defaultSubjectForLevel(target.level, pathwaySubjects[pathway], pathway)
      : target.area;
    if (area !== target.area) setExploreMessage(`${target.area} is not in your current ${pathway} pathway, so ${area} was selected instead — change pathway in Step 3 if needed.`);
    clearStaleKnecPreview();
    setLevel(target.level);
    setGrade(target.grade);
    setTerm(target.term);
    setAcademicYear(target.year);
    setAutomaticTermCoverage(true);
    resetCurriculumFocus(area);
    if (target.docType) { selectDocumentType(target.docType); setSelectedDocumentTypes([target.docType]); }
    setChoosingDocuments(false);
    setDashboardView("home");
    setActiveStep(3);
    focusDocumentGenerator();
  };
  const savePreferences = () => {
    try { localStorage.setItem("britech-teacher-preferences", JSON.stringify({ level, grade, pathway, subject, selectedLearningAreas, strand, subStrand, selectedStrands, selectedSubStrands, automaticTermCoverage, targetEndTopic, term, weeks, teacher, school, academicYear, lessonsPerWeek, lessonDuration, doubleLessons, lastWeek, lastLesson, startWeek, startLesson, termStartDate, termEndDate, nonTeachingWeeks, nonTeachingPeriods, referenceTemplateId, calendarDates, calendarView, schoolEvents, availableResources, selectedResources, selectedTextbooks, textbookPages, showTextbookPages, textbookTocText, additionalTextbooks, methodology, assessmentApproach, competencies, pciValues, documentLayout, curriculumScope, additionalInstructions })); setPreferencesMessage("Your teaching preferences have been saved on this device."); }
    catch { setPreferencesMessage("This browser does not allow local storage. Your current selections remain active until you leave."); }
  };
  const applyPreferences = () => {
    try {
      const p = JSON.parse(localStorage.getItem("britech-teacher-preferences") || "null");
      if (!p) { setPreferencesMessage("No saved preferences were found on this device."); return; }
      const restoredLevel = p.level && p.level in gradeOptions ? p.level as Level : level;
      const restoredPathway = typeof p.pathway === "string" && p.pathway in pathwaySubjects ? p.pathway as Pathway : pathway;
      const restoredSubjectList = restoredLevel === "Senior School" ? pathwaySubjects[restoredPathway] : subjects[restoredLevel][typeof p.grade === "string" ? p.grade : grade] ?? [];
      const restorable = typeof p.grade === "string" && typeof p.subject === "string" && isRestorableSelection({ level: restoredLevel, grade: p.grade, subject: p.subject, gradeOptions, subjectList: restoredSubjectList });
      if (p.level && p.level in gradeOptions) setLevel(p.level);
      if (restorable) { setGrade(p.grade); setSubject(p.subject); }
      if (typeof p.pathway === "string" && p.pathway in pathwaySubjects) { setPathway(p.pathway); setPathwayConfirmed(true); }
      if (Array.isArray(p.selectedLearningAreas)) { const restoredAreas = normalizeSingleLearningArea(p.selectedLearningAreas, restorable ? p.subject : undefined, restoredSubjectList); if (restoredAreas.length) { setSelectedLearningAreas(restoredAreas); if (restorable) setSubject(restoredAreas[0]); } }
      if (typeof p.strand === "string") setStrand(p.strand);
      if (typeof p.subStrand === "string") setSubStrand(p.subStrand);
      if (Array.isArray(p.selectedStrands)) setSelectedStrands(p.selectedStrands.filter((item: unknown): item is string => typeof item === "string"));
      if (Array.isArray(p.selectedSubStrands)) setSelectedSubStrands(p.selectedSubStrands.filter((item: unknown): item is string => typeof item === "string"));
      setAutomaticTermCoverage(restoredAutomaticTermCoverage({ savedFlag: p.automaticTermCoverage, selectedSubStrands: Array.isArray(p.selectedSubStrands) ? p.selectedSubStrands : [] }));
      if (typeof p.targetEndTopic === "string") setTargetEndTopic(p.targetEndTopic);
      if (typeof p.startWeek === "string") setStartWeek(p.startWeek);
      if (typeof p.startLesson === "string") setStartLesson(p.startLesson);
      { const restoredDates = normalizeTermDates(typeof p.termStartDate === "string" ? p.termStartDate : "", typeof p.termEndDate === "string" ? p.termEndDate : "", Number(p.weeks) || 12); setTermStartDate(restoredDates.error ? "" : restoredDates.start); setTermEndDate(restoredDates.error ? "" : restoredDates.end); }
      if (typeof p.nonTeachingWeeks === "string") setNonTeachingWeeks(p.nonTeachingWeeks);
      if (Array.isArray(p.nonTeachingPeriods)) setNonTeachingPeriods(p.nonTeachingPeriods.filter((item: any) => Number.isInteger(Number(item.week)) && Number(item.week) >= 1 && Number(item.week) <= 52 && typeof item.name === "string" && Number.isInteger(Number(item.days)) && Number(item.days) >= 1 && Number(item.days) <= 5).map((item: any) => ({ id: String(item.id || `break-${item.week}-${item.name}`), week: Number(item.week), name: item.name, days: Number(item.days) })));
      if (typeof p.referenceTemplateId === "string") setReferenceTemplateId(p.referenceTemplateId);
      if (typeof p.calendarDates === "string") setCalendarDates(p.calendarDates);
      if (["event", "week", "period"].includes(p.calendarView)) setCalendarView(p.calendarView);
      if (Array.isArray(p.schoolEvents)) setSchoolEvents(sanitizeSchoolEvents(p.schoolEvents));
      if (typeof p.availableResources === "string") setAvailableResources(p.availableResources);
      if (Array.isArray(p.selectedResources)) setSelectedResources(normalizeMultiSelection(p.selectedResources, []));
      if (Array.isArray(p.selectedTextbooks)) setSelectedTextbooks(normalizeMultiSelection(p.selectedTextbooks, []));
      if (typeof p.textbookPages === "string") setTextbookPages(normalizeTextbookPageReference(p.textbookPages));
      if (localStorage.getItem(SHOW_TEXTBOOK_PAGES_STORAGE_KEY) !== null && p.showTextbookPages !== undefined) setShowTextbookPages(parseShowTextbookPagesPreference(p.showTextbookPages));
      if (typeof p.textbookTocText === "string") setTextbookTocText(p.textbookTocText);
      if (typeof p.additionalTextbooks === "string") setAdditionalTextbooks(p.additionalTextbooks);
      if (typeof p.curriculumScope === "string") setCurriculumScope(p.curriculumScope);
      if (typeof p.additionalInstructions === "string") setAdditionalInstructions(p.additionalInstructions);
      if (typeof p.term === "string") setTerm(p.term);
      if (typeof p.weeks === "string") setWeeks(p.weeks);
      if (typeof p.teacher === "string") setTeacher(p.teacher);
      if (typeof p.school === "string") setSchool(p.school);
      if (typeof p.academicYear === "string") setAcademicYear(p.academicYear);
      if (typeof p.lessonsPerWeek === "string") setLessonsPerWeek(p.lessonsPerWeek);
      if (typeof p.lessonDuration === "string") setLessonDuration(p.lessonDuration);
      if (p.doubleLessons !== undefined) setDoubleLessons(normalizeDoubleLessons(p.doubleLessons, typeof p.lessonsPerWeek === "string" ? p.lessonsPerWeek : lessonsPerWeek));
      if (typeof p.lastWeek === "string") setLastWeek(p.lastWeek);
      if (typeof p.lastLesson === "string") setLastLesson(p.lastLesson);
      if (p.methodology !== undefined) setMethodology(normalizeMultiSelection(p.methodology, ["Learner-centred"]));
      if (p.assessmentApproach !== undefined) setAssessmentApproach(normalizeMultiSelection(p.assessmentApproach, ["Formative and performance-based"]));
      if (p.competencies !== undefined) setCompetencies(normalizeMultiSelection(p.competencies, ["Communication", "Collaboration", "Critical thinking"]));
      if (p.pciValues !== undefined) setPciValues(normalizeMultiSelection(p.pciValues, ["Inclusion", "Safety", "Responsibility"]));
      if (typeof p.documentLayout === "string") setDocumentLayout(p.documentLayout);
      setPreferencesMessage("Saved teaching preferences applied.");
    } catch { setPreferencesMessage("Saved preferences could not be read."); }
  };
  const toggleFavorite = (title: string) => setFavoriteTypes(current => current.includes(title) ? current.filter(item => item !== title) : [...current, title]);
  const currentDraftMetadata = { level, grade, pathway, subject, selectedLearningAreas, strand, subStrand, selectedStrands, selectedSubStrands, automaticTermCoverage, targetEndTopic, term, weeks, teacher, school, academicYear, lessonsPerWeek, lessonDuration, startWeek, startLesson, lastWeek, lastLesson, schemeReferenceBook, doubleLessons, schemeBreaks, termStartDate, termEndDate, nonTeachingWeeks, nonTeachingPeriods, referenceTemplateId, calendarDates, calendarView, schoolEvents, availableResources, selectedResources, selectedTextbooks, textbookPages, showTextbookPages, textbookTocText, additionalTextbooks, methodology, assessmentApproach, competencies, pciValues, documentLayout, additionalInstructions, curriculumScope };
  const saveDraft = async () => {
    if (!generatedContent.trim()) { setGenerationError("Generate or enter document content before saving."); return; }
    const savedAt = new Date().toISOString();
    const draft = { ...currentDraftMetadata, docType, content: showTextbookPages ? generatedContent : stripTextbookPageCitations(generatedContent), savedAt };
    try { localStorage.setItem("britech-latest-draft", JSON.stringify(draft)); } catch { setGenerationError("Unable to save this draft. Check available storage on your device."); return; }
    const item = { id: `${Date.now()}`, title: docType, content: showTextbookPages ? generatedContent : stripTextbookPageCitations(generatedContent), savedAt, meta: `${grade} · ${subject} · ${term}`, cloudId: undefined, purchased: false, metadata: currentDraftMetadata };
    const next = [item, ...recentDocuments.filter(doc => !(doc.title === item.title && doc.meta === item.meta && !doc.cloudId))].slice(0, 100);
    try { localStorage.setItem("britech-document-library", JSON.stringify(next.filter(doc => !doc.cloudId))); } catch { /* Cloud copy can still be saved. */ }
    setRecentDocuments(next);
    if (user) {
      try {
        await saveCloudDocument.mutateAsync({ documentType: docType, level, grade, pathway, subject, title: `${docType} - ${grade} - ${subject} - ${term} ${displayYear}`, content: showTextbookPages ? generatedContent : stripTextbookPageCitations(generatedContent), metadata: currentDraftMetadata });
        await cloudDocuments.refetch();
        setPaymentStatus("Draft saved on this device and synced to your BRITECH account.");
      } catch { setPaymentStatus("Draft saved on this device. Cloud sync failed; check your connection and retry."); }
    } else setPaymentStatus("Draft saved on this device. Sign in to sync it across devices.");
    setDraftSaved(true);
  };
  const deleteSavedDocument = async (id: string) => {
    const item = recentDocuments.find(entry => entry.id === id);
    if (item?.purchased) { setGenerationError("Purchased resources are retained in your account library."); return; }
    if (item?.cloudId) {
      try { await deleteCloudDocument.mutateAsync({ draftId: item.cloudId }); }
      catch { setGenerationError("Unable to delete the account copy. Please retry."); return; }
    }
    const next = recentDocuments.filter(item => item.id !== id);
    try { localStorage.setItem("britech-document-library", JSON.stringify(next.filter(item => !item.cloudId))); } catch { /* Keep the current view usable. */ }
    setRecentDocuments(next);
  };
  const copyDocument = async () => {
    if (!generatedContent.trim()) return;
    try { await navigator.clipboard.writeText(sanitizeGeneratedContent(generatedContent, { showTextbookPages })); setPaymentStatus(previewInfo?.isPreview && !paymentVerified ? `Preview text copied (${previewInfo.percent}%). Pay to unlock the full document.` : "Document text copied to clipboard."); }
    catch { setPaymentStatus("Clipboard access is unavailable. Select and copy the preview text instead."); }
  };

  const toggleDocumentType = (title: string) => setSelectedDocumentTypes(current => current.includes(title) ? current.filter(item => item !== title) : [...current, title]);
  const selectDocumentType = (title: string) => {
    if (title !== docType) clearGeneratedPreview();
    setDocType(title);
    setGenerated(false); setGeneratedContent(""); setOriginalGeneratedContent(""); setEditing(false);
    setGenerationQuality(null); setGenerationError(""); setDraftSaved(false);
    setPaymentVerified(false); setPurchaseId(null); setCheckoutRequestId(null);
    setAutoDownloadPending(false); setAutoDownloadDone(false);
    setPaymentStatus(`Selected ${title}. Generate and review this resource before payment.`);
  };
  const generateSelectedDocuments = async () => {
    const types = [...new Set(selectedDocumentTypes.length ? selectedDocumentTypes : [docType])];
    if (types.length < 2) { requestGeneration(); return; }
    if (!window.confirm(`Generate ${types.length} separate teaching resources? Each will be saved as a preview. You will pay separately for each download.`)) return;
    const weekCount = Number(weeks);
    if (!Number.isInteger(weekCount) || weekCount < 1 || weekCount > 52 || !Number.isInteger(Number(lessonsPerWeek)) || Number(lessonsPerWeek) < 1 || Number(lessonsPerWeek) > 20) { setGenerationError("Check the teaching weeks and lessons per week before generating."); return; }
    if (!textbookPageValidation.ok) { setGenerationError(textbookPageValidation.error || "Enter the required textbook page(s) before generating."); setActiveStep(3); return; }
    const batchTermDates = normalizeTermDates(termStartDate, termEndDate, weekCount);
    const batchGuardError = validateScheduleWeeks(Number(startWeek), weekCount) || validatePathwaySelection(level, pathwayConfirmed) || batchTermDates.error;
    if (batchGuardError) { setGenerationError(batchGuardError); setActiveStep(3); return; }
    if (batchTermDates.derived) { setTermStartDate(batchTermDates.start); setTermEndDate(batchTermDates.end); }
    const availableStrands = strandOptions[subject] ?? strandOptions.default;
    const planTopics = resolvePlanTopics({ groups: topicGroupsForStrands(availableStrands, subStrandOptions), selectedStrands, selectedSubStrands });
    const automaticTopicSelection = planTopics.automatic;
    const strandsForPlan = planTopics.strands;
    const topicsForPlan = planTopics.topics;
    const planningDetails = `${automaticTopicSelection ? `AUTOMATIC TERM COVERAGE: No strands or sub-strands were manually selected. Select and sequence the appropriate strands and sub-strands for ${grade} ${subject} in ${term}, distributing coverage across ${weeks} teaching weeks. Do not limit the plan to the first/default strand. ` : ""}Coverage mode: ${automaticTopicSelection ? "automatic full-term selection" : "teacher-edited selection"}. Learning areas/sections: ${subject}. Primary curriculum focus: Strand ${strandsForPlan.join("; ")}; Sub-strand ${topicsForPlan.join("; ")}. Selected strands: ${strandsForPlan.join("; ")}. Selected topics/sub-strands: ${topicsForPlan.join("; ")}. Final topic to cover up to: ${targetEndTopic || (automaticTopicSelection ? "Cover the suitable term scope" : topicsForPlan[topicsForPlan.length - 1]) || "Not specified"}. Additional curriculum scope: ${curriculumScope || ""}. Academic year: ${academicYear}. Term date range: ${batchTermDates.start || "Not supplied"} to ${batchTermDates.end || "Not supplied"}. Teaching weeks: ${weeks}. Lesson frequency: ${lessonsPerWeek} per week; lesson duration: ${lessonDuration} minutes. ${doubleLessonsPlanningText(doubleLessons, lessonsPerWeek)} Schedule begins at week ${startWeek}, lesson ${startLesson}, and ends at week ${Number(startWeek) + Number(weeks) - 1}, lesson ${lessonsPerWeek}. Non-teaching weeks / breaks: ${[...nonTeachingPeriods.map(item => `Week ${item.week}: ${item.name} (${item.days === 5 ? "whole week" : item.days + " day(s)"})`), nonTeachingWeeks].filter(Boolean).join("; ") || "None specified"}. Reference scheme/template ID: ${referenceTemplateId || "Not supplied"}. Calendar dates: ${calendarDates || "Not supplied"}. Calendar view: ${calendarView}. School events: ${schoolEvents.map(event => event.title + " (" + event.category + ") " + event.date + (event.endDate ? " to " + event.endDate : "") + (event.repeat ? " weekly" : "") + (event.notes ? " — " + event.notes : "")).join("; ")}. Selected learning resources: ${selectedResources.join("; ")}. Selected textbook(s): ${selectedTextbooks.map(title => { const book = approvedBookCatalog.find(item => item.title === title); return book ? `${title} (${book.publisher})` : title; }).join("; ")}. Show reference textbook page automatically: ${showTextbookPages ? "On" : "Off"}. Textbook page(s)/reference range: ${showTextbookPages ? normalizeTextbookPageReference(textbookPages) : "Not shown"}. Auto-selected textbook pages by sub-strand: ${showTextbookPages && autoPage ? autoPage.matches.map(match => `${match.topic}: pp. ${match.pages}`).join("; ") : "none (no verified contents match)"}. ${showTextbookPages ? "In every lesson/week row, cite the selected textbook with the auto-selected page for that row's sub-strand where listed." : "Do not include any textbook page numbers anywhere in this document; list textbook titles and lesson materials only."} Additional textbooks: ${additionalTextbooks}. Verified textbook reference data (internal only): ${showTextbookPages ? textbookTocText : ""}. Use it only to verify printed page ranges for the first selected textbook; never guess page numbers or attribute them to another book. If no verified match exists, use the selected book title without a page number. Do not copy this instruction, textbook contents, page-matching guidance, or metadata into the generated Learning Resources cell. Additional available resources: ${availableResources}. Learning Resources must contain concrete lesson-specific details for every teaching lesson: ${showTextbookPages ? "the exact selected textbook and verified printed pages where available" : "the exact selected textbook title without page numbers"}, plus the equipment, charts, diagrams, specimens, worksheets, exercise books or other materials actually needed for that lesson. Use short comma-separated resource names, not instructions or explanations. Never copy page-matching guidance or metadata into this cell. Do not leave it blank unless the row is a break/interruption row. Keep teacher remarks blank. Preferred methodologies: ${methodology.join("; ")}. Assessment approaches: ${assessmentApproach.join("; ")}. Core competencies: ${competencies.join("; ")}. PCIs and values: ${pciValues.join("; ")}. Strand topic map: ${topicGroupsForStrands(availableStrands, subStrandOptions).map(group => `${group.strand}=${group.subtopics.filter(topic => topicsForPlan.includes(topic)).join(";")}`).filter(pair => !pair.endsWith("=")).join(";;")}. Layout: ${documentLayout}. ${grade === "Grade 8" && subject.trim().toLowerCase() === "mathematics" && topicsForPlan.some(topic => /integers/i.test(topic)) ? "For Grade 8 Mathematics Integers, preserve the approved specific learning outcomes and build a six-lesson progression using number lines, Kenyan real-life contexts and observable assessment." : ""}`;
    setBatchGenerating(true); setGenerationError(""); setBatchProgress(`Preparing 0 of ${types.length} resources…`);
    const savedAt = new Date().toISOString();
    const created: Array<{ id: string; title: string; content: string; savedAt: string; meta: string; cloudId?: number; purchased?: boolean; metadata?: Record<string, unknown> }> = [];
    try {
      for (let index = 0; index < types.length; index++) {
        const type = types[index]; setDocType(type); setBatchProgress(`Generating ${index + 1} of ${types.length}: ${type}`);
        const generationInput = { level, grade, pathway, subject, docType: type, term, weeks: weekCount, teacher, school, generationMode, additionalInstructions: `${planningDetails}\\n${additionalInstructions}` };
        const result = generationMode === "engines-only" && !isSchemeDocumentType(type) && !/lesson notes/i.test(type)
          ? { content: generateOfflineDocumentResource({ level, grade, pathway, subject, term, weeks: weekCount, teacher, school, docType: type, additionalInstructions: generationInput.additionalInstructions, lessonDuration: Number(lessonDuration), lessonsPerWeek: Number(lessonsPerWeek) }), quality: null }
          : isSchemeDocumentType(type)
            ? await automaticScheme.mutateAsync({ ...generationInput, docType: type })
            : await generateDocument.mutateAsync(generationInput);
        if (index === types.length - 1) setGenerationQuality(result.quality ?? null);
        const metadata = { ...currentDraftMetadata, docType: type };
        const rawContent = sanitizeGeneratedContent(typeof result.content === "string" ? result.content : "", { showTextbookPages: isSchemeDocumentType(type) ? showTextbookPages : true });
        const cleanContent = (result as any).preview ? rawContent : applyPreviewGate(rawContent);
        created.push({ id: `batch-${Date.now()}-${index}`, title: type, content: cleanContent, savedAt, meta: `${grade} · ${subject} · ${term}`, metadata });
        if (user) { try { await saveCloudDocument.mutateAsync({ documentType: type, level, grade, pathway, subject, title: `${type} - ${grade} - ${subject}`, content: cleanContent, metadata }); } catch { /* Keep generated local copy if cloud sync is unavailable. */ } }
      }
      if (user) await cloudDocuments.refetch();
      const next = dedupeRecentDocuments([...created, ...recentDocuments]).slice(0, 100); setRecentDocuments(next);
      try { localStorage.setItem("britech-document-library", JSON.stringify(next.filter(item => !item.cloudId))); } catch { /* Preview remains in memory. */ }
      const last = created[created.length - 1]; if (last) { setDocType(last.title); setSelectedDocumentTypes([last.title]); setGeneratedContent(last.content); setOriginalGeneratedContent(last.content); setGenerated(true); setPreviewCleared(false); resetPaymentForPreview(); setActiveStep(4); showGeneratedPreview(); }
      setDraftSaved(true); setBatchProgress(`Completed ${created.length} resources. Each preview is saved in Recent work; purchase each document separately.`);
    } catch (error) {
      if (created.length) {
        const partial = dedupeRecentDocuments([...created, ...recentDocuments]).slice(0, 100);
        setRecentDocuments(partial);
        try { localStorage.setItem("britech-document-library", JSON.stringify(partial.filter(item => !item.cloudId))); } catch { /* Preview remains in memory. */ }
        const lastDone = created[created.length - 1];
        setDocType(lastDone.title); setGeneratedContent(lastDone.content); setOriginalGeneratedContent(lastDone.content); setGenerated(true); setPreviewCleared(false); showGeneratedPreview();
      }
      setGenerationError(error instanceof Error ? error.message : "A selected resource could not be generated.");
      setBatchProgress(`Generated ${created.length} of ${types.length} resources. Completed items were saved in Recent work.`);
    }
    finally { setBatchGenerating(false); }
  };
  const requestGeneration = (breaksOverride?: string) => {
    if (generateDocument.isPending || automaticScheme.isPending || batchGenerating) return;
    const weekCount = Number(weeks);
    if (!Number.isInteger(Number(lessonsPerWeek)) || Number(lessonsPerWeek) < 1 || Number(lessonsPerWeek) > 20) { setGenerationError("Lessons per week must be a whole number from 1 to 20."); return; }
    if (!Number.isInteger(Number(lessonDuration)) || Number(lessonDuration) < 10 || Number(lessonDuration) > 240) { setGenerationError("Lesson duration must be between 10 and 240 minutes."); return; }
    const scheduleError = validateScheduleWeeks(Number(startWeek), Number(weeks));
    if (scheduleError) { setGenerationError(scheduleError); return; }
    const pathwayError = validatePathwaySelection(level, pathwayConfirmed);
    if (pathwayError) { setGenerationError(pathwayError); setActiveStep(1); return; }
    if (!Number.isInteger(Number(startLesson)) || Number(startLesson) < 1 || Number(startLesson) > Number(lessonsPerWeek)) { setGenerationError("Starting lesson must be between 1 and the lessons-per-week value."); return; }
    const batchTermDates = normalizeTermDates(termStartDate, termEndDate, Number(weeks) || 12);
    if (batchTermDates.error) { setGenerationError(batchTermDates.error); setActiveStep(3); return; }
    if (batchTermDates.derived) { setTermStartDate(batchTermDates.start); setTermEndDate(batchTermDates.end); }
    if (teacher.length > 120 || school.length > 160) { setGenerationError("Teacher or school name is too long."); return; }
    if (!Number.isInteger(weekCount) || weekCount < 1 || weekCount > 52) { setGenerationError("Teaching weeks must be a whole number between 1 and 52."); return; }
    if (!subject.trim()) { setGenerationError("Choose a learning area or subject before generating."); return; }
    if (!textbookPageValidation.ok) { setGenerationError(textbookPageValidation.error || "Enter the required textbook page(s) before generating."); setActiveStep(3); return; }
    setGenerationError("");
    const availableStrands = strandOptions[subject] ?? strandOptions.default;
    const planTopics = resolvePlanTopics({ groups: topicGroupsForStrands(availableStrands, subStrandOptions), selectedStrands, selectedSubStrands });
    const automaticTopicSelection = planTopics.automatic;
    const strandsForPlan = planTopics.strands;
    const topicsForPlan = planTopics.topics;
    const automaticCoverageInstruction = automaticTopicSelection ? `AUTOMATIC TERM COVERAGE: No strands or sub-strands were manually selected. Select and sequence the appropriate strands and sub-strands for ${grade} ${subject} in ${term}, distributing coverage across ${weeks} teaching weeks. Do not limit the plan to the first/default strand. ` : "";
    const planningDetails = `${automaticCoverageInstruction}Coverage mode: ${automaticTopicSelection ? "automatic full-term selection" : "teacher-edited selection"}. Curriculum focus: Strand ${strandsForPlan.join("; ")}; Sub-strand ${topicsForPlan.join("; ")}. Selected strands: ${strandsForPlan.join("; ")}. Selected topics/sub-strands: ${topicsForPlan.join("; ")}. Final topic to cover up to: ${targetEndTopic || topicsForPlan[topicsForPlan.length - 1] || "Not specified"}. Additional curriculum scope: ${curriculumScope || ""}. Academic year: ${academicYear}. Term date range: ${batchTermDates.start || "Not supplied"} to ${batchTermDates.end || "Not supplied"}. Teaching weeks: ${weeks}. Lesson frequency: ${lessonsPerWeek} per week; lesson duration: ${lessonDuration} minutes. ${doubleLessonsPlanningText(doubleLessons, lessonsPerWeek)} Schedule begins at week ${startWeek}, lesson ${startLesson}, and ends at week ${Number(startWeek) + Number(weeks) - 1}, lesson ${lessonsPerWeek}. Non-teaching weeks / breaks: ${breaksOverride || [...nonTeachingPeriods.map(item => `Week ${item.week}: ${item.name} (${item.days === 5 ? "whole week" : item.days + " day(s)"})`), nonTeachingWeeks].filter(Boolean).join("; ") || "None specified"}. Reference scheme/template ID: ${referenceTemplateId || "Not supplied"}. Calendar dates: ${calendarDates || "Not supplied"}. Calendar view: ${calendarView}. School events: ${schoolEvents.map(event => event.title + " (" + event.category + ") " + event.date + (event.endDate ? " to " + event.endDate : "") + (event.repeat ? " weekly" : "") + (event.notes ? " — " + event.notes : "")).join("; ")}. Selected learning resources: ${selectedResources.join("; ")}. Selected textbook(s): ${selectedTextbooks.map(title => { const book = approvedBookCatalog.find(item => item.title === title); return book ? `${title} (${book.publisher})` : title; }).join("; ")}. Show reference textbook page automatically: ${showTextbookPages ? "On" : "Off"}. Textbook page(s)/reference range: ${showTextbookPages ? normalizeTextbookPageReference(textbookPages) : "Not shown"}. Auto-selected textbook pages by sub-strand: ${showTextbookPages && autoPage ? autoPage.matches.map(match => `${match.topic}: pp. ${match.pages}`).join("; ") : "none (no verified contents match)"}. ${showTextbookPages ? "In every lesson/week row, cite the selected textbook with the auto-selected page for that row's sub-strand where listed." : "Do not include any textbook page numbers anywhere in this document; list textbook titles and lesson materials only."} Additional textbooks: ${additionalTextbooks}. Verified textbook reference data (internal only): ${showTextbookPages ? textbookTocText : ""}. Use it only to verify printed page ranges for the first selected textbook; never guess page numbers or attribute them to another book. If no verified match exists, use the selected book title without a page number. Do not copy this instruction, textbook contents, page-matching guidance, or metadata into the generated Learning Resources cell. Additional available resources: ${availableResources}. Learning Resources must contain concrete lesson-specific details for every teaching lesson: ${showTextbookPages ? "the exact selected textbook and verified printed pages where available" : "the exact selected textbook title without page numbers"}, plus the equipment, charts, diagrams, specimens, worksheets, exercise books or other materials actually needed for that lesson. Use short comma-separated resource names, not instructions or explanations. Never copy page-matching guidance or metadata into this cell. Do not leave it blank unless the row is a break/interruption row. Keep teacher remarks blank. Preferred methodologies: ${methodology.join("; ")}. Assessment approaches: ${assessmentApproach.join("; ")}. Core competencies: ${competencies.join("; ")}. PCIs and values: ${pciValues.join("; ")}. Strand topic map: ${topicGroupsForStrands(availableStrands, subStrandOptions).map(group => `${group.strand}=${group.subtopics.filter(topic => topicsForPlan.includes(topic)).join(";")}`).filter(pair => !pair.endsWith("=")).join(";;")}. Layout: ${documentLayout}. ${grade === "Grade 8" && subject.trim().toLowerCase() === "mathematics" && topicsForPlan.some(topic => /integers/i.test(topic)) ? "For Grade 8 Mathematics Integers, preserve the approved specific learning outcomes and build a six-lesson progression using number lines, Kenyan real-life contexts and observable assessment." : ""}`;
    const generationInput = { level, grade, pathway, subject, docType, term, weeks: weekCount, teacher, school, generationMode, additionalInstructions: `${planningDetails}\\n${additionalInstructions}` };
    showGeneratedPreview();
    if (generationMode === "engines-only" && !isSchemeDocumentType(docType) && !/lesson notes/i.test(docType)) {
      const content = generateOfflineDocumentResource({ level, grade, pathway, subject, term, weeks: weekCount, teacher, school, docType, additionalInstructions: generationInput.additionalInstructions, lessonDuration: Number(lessonDuration), lessonsPerWeek: Number(lessonsPerWeek) });
      setGenerationQuality(null);
      const gatedContent = applyPreviewGate(sanitizeGeneratedContent(content, { showTextbookPages }));
      setDocumentToken(null); setGenerationSource("BRITECH generation engine");
      setGeneratedContent(gatedContent);
      setOriginalGeneratedContent(gatedContent);
      setGenerated(true);
      setPreviewCleared(false);
      resetPaymentForPreview();
      setGenerationError("");
      setDraftSaved(true);
      setPaymentVerified(false); setPurchaseId(null); setCheckoutRequestId(null); setAutoDownloadDone(false);
      persistGeneratedResource(docType, gatedContent);
      showGeneratedPreview();
      setPaymentStatus("Offline preview created and saved to Recent work. No API key or AI service was used.");
      return;
    }
    if (isSchemeDocumentType(docType)) automaticScheme.mutate({ ...generationInput, docType });
    else generateDocument.mutate(generationInput);
  };
  // KNEC: official paper preview only + download/payment tab.
  const openKnecExamItem = (itemLevel: Level, itemGrade: string, itemSubject: string, itemDocType: string, bundle = false, forceAllAi = false, onlineFound?: any, selection?: { levelKey: string; area: string; year: string }, forceRegenerate = false) => {
    // OFFICIAL ONLY: no BRITECH practice generation/preview in KNEC flow.
    const mode = itemDocType === "Marking Schemes" ? "answers" as const : "papers" as const;
    const sel: OfficialKnecSelection | null = selection ? { ...selection, mode, bundle } : null;
    if (sel) setKnecSelection(sel);
    clearGeneratedPreview();
    clearStaleTextbookSelection();
    setLevel(itemLevel); setGrade(itemGrade); setSubject(itemSubject); setSelectedLearningAreas([itemSubject]);
    if (itemLevel === "Senior School") setPathwayConfirmed(true);
    setDocType(itemDocType); setSelectedDocumentTypes([itemDocType]);
    setKnecOnlineFound(onlineFound && typeof onlineFound.then !== "function" ? onlineFound : null);
    if (onlineFound && typeof onlineFound.then === "function") onlineFound.then((found: any) => { if (found) setKnecOnlineFound(found); }).catch(() => {});
    setDashboardView("home"); setActiveStep(4); setChoosingDocuments(false); setKnecPreviewMode(true); setPreviewOrigin("knec"); setPreviewTab("preview");
    if (sel) { const marker = encodeOfficialKnecSelection(sel); setGeneratedContent(marker); setOriginalGeneratedContent(marker); fullContentRef.current = marker; setGenerated(true); setPreviewCleared(false); setGenerationSource("Official KNEC paper"); }
    showGeneratedPreview();
    setGenerationError("");
    setPaymentStatus(sel ? `${officialKnecTitle(sel)} preview inside BRITECH. Pay with M-Pesa to download the full copy — it will also be sent to your email together with your receipt${isAdminUser ? ", or switch on Admin free download" : ""}.` : "Official KNEC paper preview inside BRITECH.");
  };
  const openExamGeneratorItem = (sel: ExamSelection) => {
    clearGeneratedPreview(); clearStaleTextbookSelection();
    setLevel(sel.level as Level); setGrade(sel.grade); setSubject(sel.area); setSelectedLearningAreas([sel.area]); setTerm(sel.term);
    if (sel.level === "Senior School") setPathwayConfirmed(true);
    const nextStrand = (strandOptions[sel.area] ?? strandOptions.default)[0];
    setStrand(nextStrand); setSubStrand((subStrandOptions[nextStrand] ?? subStrandOptions.default)[0]);
    setSelectedStrands([]); setSelectedSubStrands([]); setAutomaticTermCoverage(true);
    setDocType(sel.docType); setSelectedDocumentTypes(sel.bundle ? [sel.docType, "Marking Schemes"] : [sel.docType]);
    setKnecOnlineFound(null); setKnecSelection(null);
    setDashboardView("home"); setActiveStep(4); setChoosingDocuments(false); setKnecPreviewMode(true); setPreviewOrigin("exam"); setPreviewTab("preview");
    if (!Number.isInteger(Number(weeks)) || Number(weeks) < 1 || Number(weeks) > 52) setWeeks("12");
    showGeneratedPreview();
    setGenerationError("");
    setPaymentStatus(`Generating ${sel.grade} ${sel.area} ${sel.docType} preview… Download unlocks after M-Pesa payment${isAdminUser ? ", or switch on Admin free download" : ""}.`);
    if (generateDocument.isPending) return;
    const examStrands = strandOptions[sel.area] ?? strandOptions.default;
    const examAuto = autoSelectTermContent({ groups: topicGroupsForStrands(examStrands, subStrandOptions), term: sel.term, weeks: Number(weeks) || 13, lessonsPerWeek: Number(lessonsPerWeek) || 5 });
    generateDocument.mutate({ level: sel.level as Level, grade: sel.grade, pathway, subject: sel.area, docType: sel.docType, term: sel.term, weeks: Number(weeks) || 12, teacher, school, generationMode, additionalInstructions: `Exam Generator request: ${sel.grade} ${sel.area} ${sel.term}. Marks and duration auto by format. Selected strands: ${examAuto.strands.join("; ")}. Selected topics/sub-strands: ${examAuto.topics.join("; ")}. ${sel.bundle ? "Include the marking scheme bundle: full answers with mark allocation after the paper." : ""} Original BRITECH KNEC-format practice, not an official KNEC paper.\n${additionalInstructions}` });
  };
  const downloadPdf = async () => {
    if (!generatedContent.trim()) { setGenerationError("Generate a document before downloading it."); return; }
    const useAdminFree = isAdminUser && adminFreeDownload;
    if (!useAdminFree && (!paymentVerified || !purchaseId || !checkoutRequestId)) { setPaymentStatus("Complete the M-Pesa payment first. Downloads unlock automatically after backend verification."); return; }
    try {
      const file = useAdminFree
        ? await downloadAdminFreePdfMutation.mutateAsync({ adminFree: true, documentType: docType, title: `${docType} - ${grade} - ${subject} - ${term} ${displayYear}`, grade, subject, content: fullContentRef.current || generatedContent, documentToken: documentToken ?? undefined, emailCopy: knecPreviewMode && previewOrigin === "knec" ? knecEmailCopy : undefined })
        : await downloadPdfMutation.mutateAsync({ purchaseId: purchaseId!, checkoutRequestId: checkoutRequestId! });
      const binary = atob(file.contentBase64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = file.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      setPaymentStatus(useAdminFree ? ((file as any).emailed ? "Admin free download ready — copy also sent to your email. No payment was taken." : "Admin free download ready — no payment was taken.") : "Your PDF is ready and downloaded. A copy was also sent to your email together with your receipt.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to prepare the PDF. Please try again.";
      setPaymentStatus(useAdminFree ? `Admin free download failed: ${message} Sign in again with your administrator account, or switch Admin free download off to pay like other teachers.` : message);
      setGenerationError(useAdminFree ? `Admin free download failed: ${message}` : "");
    }
  };
  const buildReceiptHtml = () => {
    const payment = paymentQuery.data;
    if (!payment || payment.status !== "success" || !paymentVerified) return "";
    const esc = (value: unknown) => String(value ?? "—").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const receiptNumber = payment.mpesaReceipt || `BRITECH-${payment.id}-VERIFIED`;
    const paidAt = payment.verifiedAt ? new Date(String(payment.verifiedAt)).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" }) : new Date().toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" });
    const rawPhone = String(paymentPhone || "");
    const maskedPhone = rawPhone.length >= 9 ? `${rawPhone.slice(0, 3)}••••${rawPhone.slice(-3)}` : rawPhone;
    const receiptId = `BR-${new Date(String(payment.createdAt || Date.now())).getFullYear()}-${payment.id}`;
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BRITECH Official Payment Receipt</title><style>
@page{size:A4 portrait;margin:12mm}
*{box-sizing:border-box}
body{font:14px Arial,Helvetica,sans-serif;color:#17324d;background:#edf3fb;margin:0;padding:28px}
.receipt{position:relative;max-width:760px;margin:0 auto;background:#fff;border:5px solid #123c66;border-radius:22px;padding:9px;box-shadow:0 16px 45px rgba(15,45,75,.16)}
.receipt-inner{position:relative;overflow:hidden;border:1px solid #d5e2f0;border-radius:14px;padding:30px;background:linear-gradient(180deg,#fff 0%,#fff 76%,#f6f9fd 100%)}
.receipt-inner:before{content:"";position:absolute;right:-52px;top:120px;width:180px;height:180px;border:18px solid rgba(23,105,170,.045);border-radius:50%}
.topbar{height:8px;margin:-30px -30px 25px;background:linear-gradient(90deg,#0c3762,#087e9b,#13a77a,#f3b33d)}
.brandline{display:flex;align-items:center;gap:13px}
.logo{width:58px;height:58px;object-fit:contain;border-radius:12px;background:#fff}
.brand{font-weight:900;letter-spacing:1.8px;font-size:16px;color:#123c66}
.sub{color:#637b93;margin-top:5px;font-size:10px;letter-spacing:1px}
.ribbon{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:24px 0 12px;flex-wrap:wrap}
.paid{display:inline-flex;align-items:center;gap:7px;background:#e4f8ee;color:#087747;border:1px solid #9bd9b8;border-radius:30px;padding:9px 15px;font-weight:900;font-size:11px;letter-spacing:.5px}
.receipt-id{font-size:11px;color:#637b93;font-weight:700}
.amount-panel{margin:14px 0 22px;padding:20px 22px;border-radius:14px;background:linear-gradient(120deg,#103d68,#126da0 62%,#138a83);color:#fff;position:relative}
.amount-label{font-size:10px;text-transform:uppercase;letter-spacing:1.5px;opacity:.85}
.amount{font-size:36px;font-weight:900;margin-top:5px;letter-spacing:.2px}
.amount-note{font-size:10px;opacity:.85;margin-top:4px}
.section-title{font-size:11px;color:#0d5485;font-weight:900;letter-spacing:1.1px;text-transform:uppercase;margin:20px 0 8px}
.details{border:1px solid #dce6f0;border-radius:12px;overflow:hidden}
.row{display:grid;grid-template-columns: minmax(130px, .85fr) minmax(0,1.4fr);gap:16px;padding:12px 14px;border-bottom:1px solid #e8eef5;background:#fff}
.row:nth-child(even){background:#f6f9fc}
.row:last-child{border-bottom:0}
.row span{color:#6b7f93;font-size:11px}
.row strong{text-align:right;overflow-wrap:anywhere;color:#1c3550;font-size:11px}
.verification{display:flex;gap:12px;align-items:center;margin-top:18px;padding:13px;border:1px solid #b8e1ce;border-radius:12px;background:#effaf4}
.seal{flex:0 0 42px;width:42px;height:42px;border:2px solid #15945e;border-radius:50%;display:grid;place-items:center;color:#12804f;font-weight:900;font-size:20px}
.verify-copy strong{display:block;color:#087747;font-size:11px}
.verify-copy span{display:block;color:#567466;font-size:10px;margin-top:4px;line-height:1.45}
.footer{text-align:center;color:#73869a;font-size:10px;margin-top:24px;line-height:1.7}
.footer strong{color:#1a557d}
@media(max-width:560px){body{padding:8px}.receipt{border-width:3px;border-radius:15px}.receipt-inner{padding:18px}.topbar{margin:-18px -18px 20px}.brand{font-size:13px}.logo{width:48px;height:48px}.amount{font-size:30px}.row{grid-template-columns:1fr;gap:5px}.row strong{text-align:left}}
@media print{body{background:#fff;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}.receipt{box-shadow:none;max-width:none;break-inside:avoid}.receipt-inner{break-inside:avoid}.amount-panel,.topbar,.paid,.verification,.row{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
.wallet-dashboard{display:grid;gap:22px}.wallet-summary-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.wallet-summary-grid article{background:#fff;border:1px solid #e5eaf1;border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:8px}.wallet-summary-grid article span,.wallet-code small{font-size:10px;font-weight:800;letter-spacing:.08em;color:#64748b}.wallet-summary-grid article strong{font-size:25px;color:#102d52}.wallet-summary-grid article small{font-size:12px;color:#64748b;line-height:1.5}.wallet-summary-grid .wallet-balance{background:linear-gradient(135deg,#073b66,#087f8c);color:white}.wallet-summary-grid .wallet-balance span,.wallet-summary-grid .wallet-balance strong,.wallet-summary-grid .wallet-balance small{color:white}.wallet-referral-card,.wallet-transactions{background:#fff;border:1px solid #e5eaf1;border-radius:18px;padding:22px}.wallet-referral-card h3{margin:8px 0;color:#102d52}.wallet-referral-card p{color:#64748b;font-size:13px;max-width:650px}.wallet-code{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#f1f7fa;border-radius:12px;padding:14px;margin:16px 0}.wallet-code strong{font-size:20px;letter-spacing:.12em;color:#087f8c}.wallet-code button{border:1px solid #cbd5e1;border-radius:8px;padding:7px 12px;background:white}.wallet-link-row{display:flex;gap:8px}.wallet-link-row input{flex:1;min-width:0;border:1px solid #dbe3ed;border-radius:10px;padding:10px}.wallet-transaction{display:flex;justify-content:space-between;gap:12px;padding:13px 0;border-bottom:1px solid #edf1f5}.wallet-transaction span{display:grid;gap:4px}.wallet-transaction small,.wallet-empty,.wallet-terms{font-size:12px;color:#64748b}.wallet-transaction b{color:#07845b;white-space:nowrap}.wallet-terms{line-height:1.6}@media(max-width:900px){.wallet-summary-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){.wallet-summary-grid{grid-template-columns:1fr 1fr}.wallet-summary-grid article{padding:12px}.wallet-summary-grid article strong{font-size:19px}.wallet-referral-card,.wallet-transactions{padding:15px}.wallet-link-row{flex-direction:column}}</style></head><body><main class="receipt"><div class="receipt-inner"><div class="topbar"></div><div class="brandline"><img class="logo" src="/brand/britech-icon.png" alt="BRITECH logo"><div><div class="brand">BRITECH EDU RESOURCES</div><div class="sub">BRIAN TECH EDUCATION · OFFICIAL PAYMENT RECEIPT</div></div></div><div class="ribbon"><span class="paid">✓ PAYMENT SUCCESSFUL · VERIFIED</span><span class="receipt-id">RECEIPT ID: ${esc(receiptId)}</span></div><div class="amount-panel"><div class="amount-label">Total amount received</div><div class="amount">KSh ${esc(Number(payment.amountKes).toLocaleString("en-KE"))}</div><div class="amount-note">One-time payment · Safaricom M-Pesa</div></div><div class="section-title">Transaction details</div><div class="details"><div class="row"><span>Customer</span><strong>${esc(user?.name || user?.email || "BRITECH customer")}</strong></div><div class="row"><span>Purchased resource</span><strong>${esc(docType)} – ${esc(grade)} – ${esc(subject)}</strong></div><div class="row"><span>M-Pesa receipt code</span><strong>${esc(receiptNumber)}</strong></div><div class="row"><span>Checkout reference</span><strong>${esc(checkoutRequestId || "—")}</strong></div><div class="row"><span>Payment phone</span><strong>${esc(maskedPhone)}</strong></div><div class="row"><span>Payment method</span><strong>Safaricom M-Pesa STK Push</strong></div><div class="row"><span>Payment date</span><strong>${esc(paidAt)} (EAT)</strong></div><div class="row"><span>Payment status</span><strong>Verified and completed</strong></div></div><div class="verification"><div class="seal">✓</div><div class="verify-copy"><strong>VERIFIED PAYMENT RECORD</strong><span>This receipt was generated after successful server-side payment verification. Keep it as proof of purchase and reference it when contacting support.</span></div></div><div class="footer"><strong>Thank you for choosing BRITECH EDU RESOURCES.</strong><br>Supporting teachers with quality CBE teaching resources.<br>Official digital receipt · East Africa Time (EAT) · Please keep this record safely.</div></div></main></body></html>`;
  };
  const downloadReceipt = async () => {
    if (!purchaseId || !checkoutRequestId || !paymentVerified) { setPaymentStatus("Your receipt is available after M-Pesa payment verification."); return; }
    try {
      const file = await downloadReceiptPdfMutation.mutateAsync({ purchaseId, checkoutRequestId });
      const binary = atob(file.contentBase64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = file.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (error) {
      setPaymentStatus(error instanceof Error ? error.message : "Unable to prepare your receipt PDF.");
    }
  };
  const printReceipt = () => {
    const html = buildReceiptHtml();
    if (!html) { setPaymentStatus("Your receipt will be available once M-Pesa confirms the payment."); return; }
    const printWindow = window.open("", "_blank");
    if (!printWindow) { downloadReceipt(); setPaymentStatus("Receipt downloaded. Open it and choose Print / Save as PDF."); return; }
    printWindow.document.open(); printWindow.document.write(html); printWindow.document.close();
    printWindow.onload = () => { printWindow.focus(); printWindow.print(); };
  };
  useEffect(() => {
    if (!autoDownloadPending || !paymentVerified || !purchaseId) return;
    void downloadPdf().finally(() => { setAutoDownloadPending(false); setAutoDownloadDone(true); });
  }, [autoDownloadPending, paymentVerified, purchaseId]);
  const submitPasswordChange = () => {
    setAccountMessage("");
    if (newPassword.length < 8) { setAccountMessage("Use at least 8 characters for your new password."); return; }
    if (newPassword !== confirmPassword) { setAccountMessage("The new password and confirmation do not match."); return; }
    changePasswordMutation.mutate({ currentPassword, newPassword });
  };
  const handleLogout = async () => {
    try {
      await logout();
      setDashboardView("home");
      setAccountMessage("You have been signed out.");
    } catch {
      setAccountMessage("Unable to sign out right now. Please try again.");
    }
  };
  const requestMpesa = () => {
    if (!user) {
      setPaymentStatus("Please sign in or create an account with your email address before paying. Your receipt will be sent to that email.");
      setLoginOpen(true);
      return;
    }
    if (!user.email) {
      setPaymentStatus("Add a valid email address to your account before paying so BRITECH can email your receipt.");
      setDashboardView("profile");
      return;
    }
    if (!paymentConfiguration.data?.configured) { setPaymentStatus("M-Pesa payments are not configured at the moment. Please contact the site administrator."); return; }
    if (!priceQuery.data?.isActive) { setPaymentStatus("The administrator has not activated pricing for this document type yet."); return; }
    const normalizedPhone = normalizeKenyanPhone(paymentPhone);
    if (!normalizedPhone) { setPaymentStatus("Enter a valid Kenyan M-Pesa number, for example 0712345678."); return; }
    setPaymentPhone(normalizedPhone);
    setPaymentVerified(false);
    setPurchaseId(null);
    setCheckoutRequestId(null);
    const isKnecOfficial = knecPreviewMode && previewOrigin === "knec" && knecSelection;
    initiatePayment.mutate({ documentType: docType, level, grade, pathway, subject, title: isKnecOfficial ? officialKnecTitle(knecSelection) : `${docType} - ${grade} - ${subject} - ${term} ${displayYear}`, content: isKnecOfficial ? encodeOfficialKnecSelection(knecSelection) : (showTextbookPages ? (fullContentRef.current || generatedContent) : stripTextbookPageCitations(fullContentRef.current || generatedContent)), documentToken: isKnecOfficial ? undefined : documentToken ?? undefined, phoneNumber: normalizedPhone });
  };

  shortcutActions.current = { saveDraft: () => { void saveDraft(); }, requestGeneration: () => requestGeneration() };
  const renderExactSchemeFlow = () => {
    const flowLabel = isScheme ? "Scheme" : docType;
    const stepTitles = ["Select Level", "Select Grade", `${flowLabel} Details`, "Select Topics", "Lessons' Structure", "Breaks"];
    const go = (step: number) => { if (textbookPageValidation.ok) setGenerationError(current => /required page|textbook page/i.test(current) ? "" : current); setActiveStep(step); window.setTimeout(() => document.getElementById("document-generator")?.scrollIntoView({ behavior: "smooth", block: "start" }), 20); };
    const setTopicSelection = (topic: string, checked: boolean) => {
      const next = toggleStrandSelection(topicGroupsForStrands(strands, subStrandOptions), selectedSubStrands, topic, checked);
      setAutomaticTermCoverage(false);
      setSelectedStrands(next.selectedStrands);
      setSelectedSubStrands(next.selectedSubStrands);
      setStrand(topic); setSubStrand(next.selectedSubStrands[0] ?? subtopicsForStrand(topic, subStrandOptions)[0] ?? "");
    };
    const setBreak = (index: number, key: "title" | "week" | "duration", value: string) => setSchemeBreaks(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item));
    const generateScheme = () => { if (level === "Senior School") setPathwayConfirmed(true); const breaks = schemeBreaks.filter(item => item.title.trim() && item.week).map(item => `${item.title.trim()} (Week ${item.week}, ${item.duration})`).join("; "); setNonTeachingWeeks(breaks); requestGeneration(breaks); };
    return <div className="exact-scheme-builder" aria-label={`${flowLabel} creation flow`}>
      <div className="exact-scheme-header"><button type="button" aria-label="Back" onClick={() => go(Math.max(1, activeStep - 1))} disabled={activeStep === 1}><ArrowRight size={19} className="exact-back-icon" /></button><div><strong>{stepTitles[activeStep - 1]}</strong><small>{activeStep} of 6</small></div><div className="exact-progress-dots">{stepTitles.map((_, index) => <span key={index} className={cn(index + 1 <= activeStep && "active")} />)}</div></div>
      <div className="exact-scheme-content">{generationError && <p className="generation-error" role="alert" aria-live="assertive">{generationError}</p>}
        {activeStep === 1 && <div className="exact-screen"><p className="exact-eyebrow">{flowLabel.toUpperCase()} GENERATOR</p><h2>Select Level</h2><p className="exact-subtitle">What level are you teaching?</p><p className="exact-instruction">Choose a level to get started</p><div className="exact-level-cards">{([[
          "Primary", "Playgroup, PP1, PP2 & Grade 1–6", BookOpen, "teal", "Primary School"], ["Junior Secondary", "Grade 7–9", FileText, "green", "Junior School"], ["Senior Secondary", "Grade 10–12 (CBC)", GraduationCap, "purple", "Senior School"]] as const).map(([title, subtitle, Icon, tone, value]) => <button type="button" key={title} className={`exact-level-card ${tone} ${level === value ? "selected" : ""}`} onClick={() => { changeLevel(value); go(2); }}><Icon size={25} /><span><strong>{title}</strong><small>{subtitle}</small></span><ArrowRight size={18} /></button>)}</div></div>}
        {activeStep === 2 && <div className="exact-screen"><h2>Select Grade / Form</h2><p className="exact-subtitle">{grade} · {subject}</p><p className="exact-instruction">Tap a grade to load its subjects</p><div className="exact-grade-grid">{gradeList.map(item => <button type="button" key={item} className={cn("exact-grade-card", grade === item && "selected")} onClick={() => { changeGrade(item); go(3); }}>{item}</button>)}</div></div>}
        {activeStep === 3 && <div className="exact-screen"><h2>{flowLabel} Details</h2><p className="exact-subtitle">{grade} · {subject} · {term} {academicYear} — fill in your {flowLabel.toLowerCase()} details</p>{moeCalendar ? <p className="exact-info-banner" role="status">📅 {calendarSummary(moeCalendar)} Teaching weeks: {weeks}. {calendarAuto ? "Applied automatically — edit term dates to override." : "Your manual dates are kept."} <button type="button" onClick={() => setCalendarAuto(!calendarAuto)}>{calendarAuto ? "Use my own dates" : "Re-apply Ministry calendar"}</button></p> : <p className="exact-info-banner" role="status">📅 No published Ministry of Education calendar for {academicYear} in BRITECH yet — set term dates manually.</p>}<div className="exact-form">{renderTextbookPageToggle("prominent")}<label>School Name<input value={school} onChange={e => setSchool(e.target.value)} placeholder="KIWANJA NDEGE PRIMARY/ JSS SCHOOL" /></label><div className="exact-two-col"><label>Term<select value={term} onChange={e => { setTerm(e.target.value); setAutomaticTermCoverage(true); }}><option>Term 1</option><option>Term 2</option><option>Term 3</option></select></label><label>Year<select value={academicYear} onChange={e => setAcademicYear(e.target.value)}>{[...new Set([...academicYearOptions(), academicYear])].sort().map(year => <option key={year}>{year}</option>)}</select></label></div>{level === "Senior School" && <label>Senior School pathway<select value={pathway} onChange={e => changePathway(e.target.value as Pathway)}>{(Object.keys(pathwaySubjects) as Pathway[]).map(item => <option key={item} value={item}>{item}</option>)}</select><small>{pathwayDescriptions[pathway]}</small></label>}<label>Primary learning area / subject<select value={subject} onChange={e => resetCurriculumFocus(e.target.value)}>{subjectList.map(item => <option key={item}>{item}</option>)}</select></label><div className="exact-reference-picker exact-learning-area-picker"><span>Learning area / section <small>Select one learning area for this document. Strands, sub-strands, reference books, pricing and generation use only the selected learning area.</small></span><div className="exact-reference-options" role="radiogroup" aria-label="Learning area — select one">{subjectList.map(item => <label key={item}><input type="radio" name="learning-area" value={item} checked={subject === item} aria-checked={subject === item} onChange={() => resetCurriculumFocus(item)} /><span><strong>{item}</strong><small>{item === subject ? "Selected learning area" : "Select to change learning area"}</small></span></label>)}</div><div className="exact-reference-selected"><strong>1 learning area selected</strong><span>{subject}</span></div></div><div className="exact-reference-picker"><span>Reference Books <small>Select every book used for this document. The first selected book is used for verified page matching; other books are listed separately without guessed pages.</small></span>{schemeBookOptions.length ? <div className="exact-reference-options" key={`${level}|${grade}|${subject}`}>{schemeBookOptions.map(book => <label key={`${book.grade}|${book.subject}|${book.title}`}><input type="checkbox" checked={selectedTextbooks.includes(book.title)} onChange={event => { const next = event.target.checked ? [...selectedTextbooks, book.title] : selectedTextbooks.filter(item => item !== book.title); setSelectedTextbooks(next); setSchemeReferenceBook(next[0] || ""); }} /><span><strong>{book.title}</strong><small>{book.publisher} · {book.source}</small></span></label>)}</div> : <p className="exact-reference-empty">No exact catalogue match is listed for this grade and learning area. You can still add your class textbook in the detailed textbook section below; this does not block topic selection or document generation.</p>}{selectedTextbooks.length > 0 && <div className="exact-reference-selected"><strong>{selectedTextbooks.length} book{selectedTextbooks.length === 1 ? "" : "s"} selected</strong><span>{selectedTextbooks.join(" · ")}</span></div>}<label>Other exact textbook title(s) used — teacher-added<input value={additionalTextbooks} onChange={e => setAdditionalTextbooks(e.target.value)} placeholder="Exact title, publisher and edition; separate several titles with ;" /><small>Use this if your class book is not listed above (for example Grade 12). Teacher-added titles are shown as your class textbook, not as KICD-approved, and never block generation.</small></label>{showTextbookPages && <><label>Required page(s){textbookPageValidation.pageRequired ? " *" : " (required once a textbook is selected)"}<input value={textbookPages} onChange={e => editTextbookPages(e.target.value)} onBlur={normalizeTextbookPagesOnBlur} placeholder="Auto-selects itself from textbook + strand/sub-strand, or e.g. pp. 34–38" aria-required={textbookPageValidation.pageRequired} aria-invalid={!textbookPageValidation.ok} /><small>Printed page(s) in your selected textbook for this topic, auto-inserted from the book's contents when available. BRITECH never guesses page numbers.</small>{autoPageMessage && <small role="status">{autoPageMessage}</small>}{!textbookPageValidation.ok && <small role="alert">{textbookPageValidation.error}</small>}</label><label>Book table of contents (optional — enables automatic page insertion)<textarea rows={4} maxLength={12000} value={textbookTocText} onChange={e => setTextbookTocText(e.target.value)} placeholder={"Paste the contents of your selected book, one line per topic, e.g.\nUnit 1 | Laboratory safety | 12-14"} /><small>When contents are provided, BRITECH automatically inserts the printed page for your selected topic above. Without contents/page data, enter the page manually — pages are never guessed.</small></label></>}<div className="exact-two-col"><label>Term starts (optional)<input type="date" value={termStartDate} onChange={e => { setCalendarAuto(false); setTermStartDate(e.target.value); }} /></label><label>Term ends (optional)<input type="date" value={termEndDate} min={termStartDate || undefined} onChange={e => setTermEndDate(e.target.value)} /></label></div>{(termStartDate || termEndDate) && <button type="button" onClick={() => { setTermStartDate(""); setTermEndDate(""); }}>Clear term dates</button>}{termDates.error ? <small role="alert">{termDates.error}</small> : <small role="status">{termDates.message}</small>}</div></div><button type="button" className="exact-primary-cta" onClick={() => { if (level === "Senior School") setPathwayConfirmed(true); go(4); }}>Load Topics <ArrowRight size={17} /></button></div>}
        {activeStep === 4 && <div className="exact-screen"><div className="exact-screen-heading"><div><h2>Select Topics</h2><p className="exact-subtitle">{genericCoverageSteps ? "Select coverage steps (lesson phases)" : "Select Subtopics"}</p></div><span className="exact-counter" role="status">{selectedSubStrands.length} selected</span></div><div className="exact-chip-row" role="group" aria-label="Topic selection shortcuts"><button type="button" className="exact-chip" onClick={editAutomaticCoverage}>Select all topics</button><button type="button" className={cn("exact-chip", automaticTermCoverage && "selected")} onClick={useAutomaticCoverage}>Automatic {term} selection</button><button type="button" className="exact-chip" disabled={!selectedSubStrands.length} onClick={() => { setSelectedStrands([]); setSelectedSubStrands([]); setAutomaticTermCoverage(false); }}>Clear selection</button></div><div className="exact-chip-row">{[["Term 1", "Term I"], ["Term 2", "Term II"], ["Term 3", "Term III"]].map(([value, label]) => <button type="button" key={value} className={cn("exact-chip", term === value && "selected")} onClick={() => { setTerm(value); setAutomaticTermCoverage(true); }}>{label}</button>)}</div><p className="exact-info-banner" role="status">{automaticTermCoverage ? `Automatic ${term} content selected for ${grade} ${subject} (${selectedSubStrands.length} sub-strands for this term workload). Untick or tick any item to reselect according to your interest; your changes will be kept.` : "Your manual selection is kept. Tap Automatic selection above to restore the automatic term workload."}</p>{genericCoverageSteps && <div className="exact-info-banner"><CircleHelp size={17} /> BRITECH does not store official sub-strand names for this subject yet, so the items under each strand are generic coverage steps (lesson phases), not official KICD sub-strands. Check the current KICD curriculum design for the exact sub-strands before classroom use.</div>}<div className="exact-topic-list">{schemeTopicGroups.map(({ topic, subtopics }) => { const selected = subtopics.every(item => selectedSubStrands.includes(item)); const expanded = schemeExpandedTopics.includes(topic); return <div className="exact-topic-card" key={topic}><button type="button" className="exact-topic-row" aria-expanded={expanded} onClick={() => setSchemeExpandedTopics(current => current.includes(topic) ? current.filter(item => item !== topic) : [...current, topic])}><input type="checkbox" checked={selected} onChange={e => setTopicSelection(topic, e.target.checked)} onClick={e => e.stopPropagation()} /><span><strong>{topic}</strong><small>{subtopics.filter(item => selectedSubStrands.includes(item)).length} of {subtopics.length} {genericCoverageSteps ? "coverage steps" : "subtopics"} selected</small></span><ChevronDown size={17} className={cn(expanded && "rotated")} /></button>{expanded && <div className="exact-subtopic-list">{subtopics.map(item => <label key={item}><input type="checkbox" checked={selectedSubStrands.includes(item)} onChange={e => { const next = toggleSubStrandSelection(topicGroupsForStrands(strands, subStrandOptions), selectedSubStrands, item, e.target.checked); setAutomaticTermCoverage(false); setSelectedSubStrands(next.selectedSubStrands); setSelectedStrands(next.selectedStrands); setStrand(topic); setSubStrand(item); }} /><span>{item}</span></label>)}</div>}</div>; })}</div><div className="exact-more-topics"><strong>More Topics</strong><small>Optionally include content from an adjacent grade or revision material.</small><div><button type="button" onClick={() => setGrade(gradeList[Math.max(0, gradeList.indexOf(grade) - 1)] || grade)}>← Previous grade</button><button type="button" onClick={() => setGrade(gradeList[Math.min(gradeList.length - 1, gradeList.indexOf(grade) + 1)] || grade)}>Next grade →</button></div></div>{<p className="exact-info-banner" role="status">Reference textbook page: {showTextbookPages ? "On — exact pages from your selected book are inserted below and in the scheme." : "Off — no page numbers will appear in the scheme. Turn it on in Step 3 (Scheme Details) if you want pages inserted."}</p>}{showTextbookPages && (selectedTextbooks.length > 0 || additionalTextbooks.trim()) && <div className="exact-reference-picker"><span>Required page(s) — auto-selected by textbook + strand/sub-strand</span><label>Required page(s){textbookPageValidation.pageRequired ? " *" : ""}<input value={textbookPages} onChange={e => editTextbookPages(e.target.value)} onBlur={normalizeTextbookPagesOnBlur} placeholder="Auto-selected from your book's contents once you select sub-strands" aria-required={textbookPageValidation.pageRequired} aria-invalid={!textbookPageValidation.ok} /></label>{autoPageMessage && <small role="status">{autoPageMessage}</small>}{!textbookPageValidation.ok && <small role="alert">{textbookPageValidation.error}</small>}</div>}<button type="button" className="exact-primary-cta" disabled={!selectedSubStrands.length} onClick={() => go(5)}>{selectedSubStrands.length ? "Continue to lesson structure" : genericCoverageSteps ? "Select coverage steps to continue" : "Select subtopics to continue"} <ArrowRight size={17} /></button></div>}
        {activeStep === 5 && <div className="exact-screen"><h2>Lessons' Structure</h2><p className="exact-subtitle">Lessons' Structure Details</p><p className="exact-instruction">Set how lessons for this scheme are scheduled through the term</p><div className="exact-form"><label>Lessons Per Week<select value={lessonsPerWeek} onChange={e => setLessonsPerWeek(e.target.value)}>{["1", "2", "3", "4", "5", "6"].map(item => <option key={item} value={item}>{item} lesson{item === "1" ? "" : "s"}</option>)}</select></label><div className="exact-two-col"><label>First Lesson – Week<select value={startWeek} onChange={e => setStartWeek(e.target.value)}>{Array.from({length: 52}, (_, index) => String(index + 1)).map(item => <option key={item}>{item}</option>)}</select></label><label>Lesson<select value={startLesson} onChange={e => setStartLesson(e.target.value)}>{Array.from({length: Number(lessonsPerWeek) || 5}, (_, index) => String(index + 1)).map(item => <option key={item}>{item}</option>)}</select></label></div><div className="exact-two-col"><label>Last Lesson – Week<select value={lastWeek} onChange={e => { setLastWeek(e.target.value); setWeeks(String(Math.max(1, Number(e.target.value) - Number(startWeek) + 1))); }}>{Array.from({length: 52}, (_, index) => String(index + 1)).map(item => <option key={item}>{item}</option>)}</select></label><label>Lesson<select value={lastLesson} onChange={e => setLastLesson(e.target.value)}>{Array.from({length: Number(lessonsPerWeek) || 5}, (_, index) => String(index + 1)).map(item => <option key={item}>{item}</option>)}</select></label></div><div><span className="exact-field-label">Double Lessons <small>Optional — tap to merge two consecutive lessons into one block.</small></span><div className="exact-chip-row">{doubleLessonOptions(lessonsPerWeek).map(item => <button type="button" key={item} aria-pressed={doubleLessons.includes(item)} className={cn("exact-chip", doubleLessons.includes(item) && "selected")} onClick={() => setDoubleLessons(current => toggleDoubleLesson(current, item, lessonsPerWeek))}>{item.replace("-", "–")}</button>)}</div><small className="exact-status">{Number(lessonsPerWeek) < 2 ? "Add at least 2 lessons per week to set a double lesson." : `${doubleLessonsSummary(doubleLessons, lessonsPerWeek, lessonDuration)}${doubleLessons.length ? " — each pair becomes one merged scheme row. Overlapping pairs replace each other." : ""}`}</small></div></div><button type="button" className="exact-primary-cta" onClick={() => go(6)}>Continue to Breaks <ArrowRight size={17} /></button></div>}
        {activeStep === 6 && <div className="exact-screen"><h2>Breaks</h2><p className="exact-subtitle">Term Breaks & Interruptions</p><p className="exact-instruction">Add midterm breaks, exams, reporting days, etc.</p><div className="exact-info-banner"><CircleHelp size={17} /> Optional. No breaks this term? Just continue — empty breaks are ignored.</div><div className="exact-break-list">{schemeBreaks.map((item, index) => <div className="exact-break-card" key={index}><strong>Break {index + 1}</strong><label>Break Title<input value={item.title} onChange={e => setBreak(index, "title", e.target.value)} placeholder="e.g. Midterm Break, Exams, Reporting…" /></label><span className="exact-field-label">Duration</span><div className="exact-chip-row"><button type="button" className={cn("exact-chip", item.duration === "Exactly 1 week" && "selected")} onClick={() => setBreak(index, "duration", "Exactly 1 week")}>Exactly 1 week</button><button type="button" className={cn("exact-chip", item.duration === "More/less than 1 week" && "selected")} onClick={() => setBreak(index, "duration", "More/less than 1 week")}>More/less than 1 week</button></div><label>Which week?<select value={item.week} onChange={e => setBreak(index, "week", e.target.value)}><option value="">Select week</option>{Array.from({length: Number(weeks) || 13}, (_, week) => <option key={week + 1}>{week + 1}</option>)}</select></label></div>)}</div><button type="button" className="exact-outline-cta" onClick={() => setSchemeBreaks(current => [...current, { title: "", week: "", duration: "Exactly 1 week" }])}><Plus size={16} /> Add Another Break</button><div className="exact-bottom-actions"><button type="button" className="exact-outline-cta" onClick={() => go(5)}>← Back</button><button type="button" className="exact-primary-cta" onClick={generateScheme} disabled={automaticScheme.isPending || generateDocument.isPending}>Generate {flowLabel} <Sparkles size={17} /></button></div></div>}
      </div>
    </div>;
  };

  return <div className="app-shell">
    <a className="skip-to-generator" href="#document-generator">Skip to document generator</a>
    <EmailLoginDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
    <header className={cn("topbar", mobileNav && "mobile-nav-open")}>
      <BrandLogo className="topbar-brand" />
      <nav className="dashboard-nav" aria-label="Dashboard navigation"><button className={cn(dashboardView === "home" && "active")} onClick={() => switchDashboardView("home")}>Home</button><button className={cn(dashboardView === "schemes" && "active")} onClick={() => switchDashboardView("schemes")}>Schemes</button><button className={cn(dashboardView === "plans" && "active")} onClick={() => switchDashboardView("plans")}>Plans</button><button className={cn(dashboardView === "examgenerator" && "active")} onClick={() => switchDashboardView("examgenerator")}>Exam Generator</button><button className={cn(dashboardView === "pastpapers" && "active")} onClick={() => switchDashboardView("pastpapers")}>KNEC Past Papers</button><button className={cn(dashboardView === "answers" && "active")} onClick={() => switchDashboardView("answers")}>Answers & Marking Schemes</button><button className={cn(dashboardView === "calendar" && "active")} onClick={() => switchDashboardView("calendar")}>📅 School Calendar & Holidays</button><button className={cn(dashboardView === "profile" && "active")} onClick={() => switchDashboardView("profile")}>Account Settings</button><button className={cn(dashboardView === "resources" && "active")} onClick={() => switchDashboardView("resources")}>Official Resources</button></nav>
      <div className="topbar-actions"><div className="status-pill"><span className="status-dot" /> CBE resource library live</div><button className="icon-btn mobile-menu" onClick={() => setMobileNav(!mobileNav)}>{mobileNav ? <X /> : <Menu />}</button><Button variant="outline" size="sm" className="account-btn" onClick={() => user ? setDashboardView("profile") : setLoginOpen(true)}>{<UserRound size={15} />} {authLoading ? "Checking..." : user ? user.name?.split(" ")[0] : "Teacher login"}</Button>{user?.role === "admin" && <Button variant="outline" size="sm" onClick={() => { window.location.href = "/admin"; }}>Admin</Button>}{user && <Button variant="outline" size="sm" className="logout-btn" onClick={handleLogout}><LogOut size={15} /> Log Out</Button>}</div>
    </header>
    <div className="workspace">
      <aside className="sidebar">
        <div className="rail-label">CREATE A RESOURCE</div>
        <nav className="step-nav">
          {[['01', 'Curriculum context', 'Start with the class'], ['02', 'Resource type', 'Choose an output'], ['03', 'Build & preview', 'Review before you pay']].map(([num, title, desc], index) => <button key={num} className={cn("step-item", activeStep === index + 1 && "active", activeStep > index + 1 && "complete")} onClick={() => { if (index === 1) { setChoosingDocuments(true); setResourceQuery(""); setFavoritesOnly(false); setActiveStep(2); } else { setChoosingDocuments(false); setActiveStep(index + 1); } }}><span className="step-number">{activeStep > index + 1 ? <Check size={14} /> : num}</span><span><strong>{title}</strong><small>{desc}</small></span></button>)}
        </nav>
        <div className="rail-divider" />
        <div className="rail-label">YOUR WORKSPACE</div>
        <button className="rail-link" onClick={() => setDashboardView("schemes")}><LayoutDashboard size={16} /> My documents <span>{recentDocuments.length}</span></button><button className="rail-link" onClick={() => setDashboardView("wallet")}><WalletCards size={16} /> Wallet & referrals</button><button className="rail-link" onClick={() => setDashboardView("resources")}><BookOpen size={16} /> Official curriculum links</button>
        <button className="rail-link" onClick={savePreferences}><ClipboardCheck size={16} /> Save preferences</button><button className="rail-link" onClick={applyPreferences}><RefreshCw size={16} /> Apply saved preferences</button>{preferencesMessage && <p className="preferences-message" role="status">{preferencesMessage}</p>}{settingsSavedIndicator}
        <div className="sidebar-bottom"><div className="help-card"><CircleHelp size={18} /><div><strong>Need a hand?</strong><p>Our document team can help you get started.</p><a href="mailto:hello@britechedu.co.ke">Talk to us <ArrowRight size={13} /></a><p className="shortcut-help">Shortcuts: Ctrl/⌘+S save draft · Ctrl/⌘+Enter generate (step 4)</p></div></div><div className="rail-footer"><ShieldCheck size={14} /> Built for Kenya's CBE curriculum</div></div>
      </aside>
      <main className="main-content">
        <section id="dashboard-overview" className="dashboard-overview">
          <div className="dashboard-heading"><div><span className="eyebrow"><span className="eyebrow-line" /> TEACHER DASHBOARD</span><h2>{dashboardView === "home" ? "Plan your next great lesson." : dashboardView === "schemes" ? "Your teaching schemes." : dashboardView === "plans" ? "Choose a plan that fits your school." : dashboardView === "resources" ? "Official curriculum and assessment sources." : dashboardView === "examgenerator" ? "Exam Generator." : dashboardView === "pastpapers" ? "KNEC past papers." : dashboardView === "answers" ? "Answers & marking schemes." : dashboardView === "calendar" ? "Kenya school calendar & public holidays." : dashboardView === "wallet" ? "Your teacher wallet and referral rewards." : "Your BRITECH profile."}</h2><p>Pick up where you left off or start a new classroom-ready resource.</p></div><div className="dashboard-heading-actions"><button type="button" className="back-link" onClick={() => setHelpPanelOpen(value => !value)} aria-expanded={helpPanelOpen}>{helpPanelOpen ? "Close help" : "Help & guidance"}</button><button type="button" className="back-link" onClick={() => setShortcutsOpen(value => !value)} aria-expanded={shortcutsOpen}>{shortcutsOpen ? "Close shortcuts" : "Keyboard shortcuts"}</button><Button size="sm" onClick={() => openGenerator("Schemes of Work")}><Plus size={15} /> Create scheme</Button></div></div>
          {helpPanelOpen && <section id="help-centre" className="dashboard-help-panel" aria-label="BRITECH help and guidance"><strong>Quick help</strong><p>Choose your education level, select the grade and learning area, pick the document type, complete the planning details and review the preview before payment. When you select a reference book, paste or upload its table of contents and BRITECH automatically inserts the printed page for your topic; without contents data, enter the page manually — pages are never guessed. Term dates are optional: set one date and the other is worked out from your teaching weeks.</p><ul><li>Use <b>Save draft</b> to keep work on this device and sync it to your account when signed in.</li><li>Use the Recent work search to reopen a saved document.</li><li>Check the official KICD curriculum design before using generated learning outcomes in class.</li><li>Only download a purchased document after M-Pesa payment is verified.</li></ul><button type="button" onClick={() => setDashboardView("resources")}>Open official curriculum resources</button></section>}
          {shortcutsOpen && <section className="dashboard-help-panel" aria-label="Keyboard shortcuts"><strong>Keyboard shortcuts</strong><ul><li><kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>S</kbd> — Save the current draft.</li><li><kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>Enter</kbd> — Generate from the review step.</li><li>Use <kbd>Tab</kbd> and <kbd>Shift</kbd> + <kbd>Tab</kbd> to move between controls.</li><li>Use <kbd>Enter</kbd> or <kbd>Space</kbd> to activate focused buttons.</li></ul></section>}
          {exploreMessage && <p className="explore-notice" role="status">{exploreMessage}</p>}
          {dashboardView === "home" && <ExploreResources currentGrade={grade} currentTerm={term} recentDocuments={recentDocuments} onExplore={applyExploreTarget} onViewRecent={() => setDashboardView("schemes")} />}
          {dashboardView === "home" && <section className="workspace-metrics" aria-label="Workspace summary"><div><strong>{recentDocuments.length}</strong><span>Saved resources</span></div><div><strong>{recentDocuments.filter(item => !item.purchased).length}</strong><span>Drafts</span></div><div><strong>{recentDocuments.filter(item => item.purchased).length}</strong><span>Purchased</span></div><div className="workspace-preference-actions"><button type="button" onClick={savePreferences}>Save my setup</button><button type="button" onClick={applyPreferences}>Restore setup</button></div></section>}
          {preferencesMessage && <p className="preferences-message" role="status">{preferencesMessage}</p>}
          <div className={dashboardCardContainerClass(dashboardCardSettings)} style={{ "--card-anim-duration": dashboardCardAnimationDuration(dashboardCardSettings.speed) } as React.CSSProperties}><button className="dash-card dash-card-1" onClick={() => openGenerator("Schemes of Work")}><span className="quick-icon"><Table2 size={18} /></span><span><strong>Create a scheme</strong><small>Plan weeks, lessons and assessment</small></span><ArrowRight size={15} /></button><button className="dash-card dash-card-2" onClick={() => openGenerator("Lesson Plans")}><span className="quick-icon"><FileText size={18} /></span><span><strong>Create a lesson plan</strong><small>Build a timed classroom flow</small></span><ArrowRight size={15} /></button><button className="dash-card dash-card-3" onClick={() => openGenerator(undefined, 2)}><span className="quick-icon"><BookOpen size={18} /></span><span><strong>Choose documents</strong><small>Choose from {documentTypes.length} CBE document types</small></span><ArrowRight size={15} /></button><button className="dash-card dash-card-5" onClick={() => openGenerator("CATs")}><span className="quick-icon"><ClipboardCheck size={18} /></span><span><strong>Create CATs</strong><small>Class tests with blueprint and marking scheme</small></span><ArrowRight size={15} /></button><button className="dash-card dash-card-12" onClick={() => { setDashboardView("examgenerator"); window.setTimeout(() => document.querySelector(".exam-generator-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }), 40); }}><span className="quick-icon"><ClipboardCheck size={18} /></span><span><strong>Exam Generator</strong><small>CAT, exam & KNEC practice — marks auto</small></span><ArrowRight size={15} /></button><button className="dash-card dash-card-6" onClick={() => openGenerator("Lesson Notes")}><span className="quick-icon"><BookOpen size={18} /></span><span><strong>Create notes</strong><small>Complete notes — BY BRITECH</small></span><ArrowRight size={15} /></button><button className="dash-card dash-card-10" onClick={() => { setDashboardView("pastpapers"); window.setTimeout(() => document.querySelector(".knec-real-papers-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }), 40); }}><span className="quick-icon"><GraduationCap size={18} /></span><span><strong>KNEC Past Papers</strong><small>KPSEA, KJSEA, KCPE & KCSE — official preview inside BRITECH</small></span><ArrowRight size={15} /></button><button className="dash-card dash-card-11" onClick={() => { setDashboardView("answers"); window.setTimeout(() => document.querySelector(".knec-answers-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }), 40); }}><span className="quick-icon"><Check size={18} /></span><span><strong>Answers & Marking Schemes</strong><small>Learning area + year only</small></span><ArrowRight size={15} /></button>{isAdminUser && <button className="dash-card dash-card-9" aria-pressed={adminFreeDownload} onClick={() => toggleAdminFreeDownload(!adminFreeDownload)}><span className="quick-icon"><ShieldCheck size={18} /></span><span><strong>Admin free download</strong><small>{adminFreeDownload ? "On — download free, no payment" : "Off — pay like other teachers"}</small></span><ArrowRight size={15} /></button>}</div>
          {dashboardView === "home" && <div className="dashboard-lower"><div className="recent-card"><div className="section-title"><span><strong>Recent work</strong><small>Your latest drafts and purchased resources · {recentDocuments.length} saved · {recentDocuments.filter(item => item.purchased).length} purchased</small></span><button onClick={() => setDashboardView("schemes")}>View all</button></div>{recentDocuments.length ? <><label className="recent-search"><Search size={14} /><input value={recentQuery} onChange={e => setRecentQuery(e.target.value)} placeholder="Search saved documents" /><span>{filteredRecentDocuments.length} found</span>{recentQuery && <button type="button" onClick={() => setRecentQuery("")}>Clear search</button>}</label><div className="recent-list">{filteredRecentDocuments.slice(0, 6).map(item => <div className="recent-empty" key={item.id}><button onClick={() => { setDocType(item.title); setGeneratedContent(sanitizeGeneratedContent(item.content)); setOriginalGeneratedContent(sanitizeGeneratedContent(item.content)); setGenerated(Boolean(item.content)); setPreviewCleared(false); if (item.metadata) { const m = item.metadata as any; if (m.level && m.level in gradeOptions) setLevel(m.level); if (typeof m.grade === "string") setGrade(m.grade); if (typeof m.pathway === "string" && m.pathway in pathwaySubjects) { setPathway(m.pathway as Pathway); setPathwayConfirmed(true); } if (typeof m.subject === "string") setSubject(m.subject); if (typeof m.strand === "string") setStrand(m.strand); if (typeof m.subStrand === "string") setSubStrand(m.subStrand); if (Array.isArray(m.selectedStrands)) setSelectedStrands(m.selectedStrands); if (Array.isArray(m.selectedSubStrands)) setSelectedSubStrands(m.selectedSubStrands); setAutomaticTermCoverage(restoredAutomaticTermCoverage({ savedFlag: m.automaticTermCoverage, selectedSubStrands: Array.isArray(m.selectedSubStrands) ? m.selectedSubStrands : [] })); if (typeof m.targetEndTopic === "string") setTargetEndTopic(m.targetEndTopic); if (typeof m.term === "string") setTerm(m.term); if (typeof m.weeks === "string") setWeeks(m.weeks); if (typeof m.academicYear === "string") setAcademicYear(m.academicYear); if (typeof m.lessonsPerWeek === "string") setLessonsPerWeek(m.lessonsPerWeek); if (typeof m.lessonDuration === "string") setLessonDuration(m.lessonDuration); if (typeof m.startWeek === "string") setStartWeek(m.startWeek); if (typeof m.calendarDates === "string") setCalendarDates(m.calendarDates); if (typeof m.availableResources === "string") setAvailableResources(m.availableResources); if (Array.isArray(m.selectedResources)) setSelectedResources(normalizeMultiSelection(m.selectedResources, [])); if (Array.isArray(m.selectedTextbooks)) setSelectedTextbooks(normalizeMultiSelection(m.selectedTextbooks, [])); if (typeof m.textbookPages === "string") setTextbookPages(m.textbookPages); if (typeof m.additionalTextbooks === "string") setAdditionalTextbooks(m.additionalTextbooks); if (m.methodology !== undefined) setMethodology(normalizeMultiSelection(m.methodology, ["Learner-centred"])); if (m.assessmentApproach !== undefined) setAssessmentApproach(normalizeMultiSelection(m.assessmentApproach, ["Formative and performance-based"])); if (m.competencies !== undefined) setCompetencies(normalizeMultiSelection(m.competencies, ["Communication", "Collaboration", "Critical thinking"])); if (m.pciValues !== undefined) setPciValues(normalizeMultiSelection(m.pciValues, ["Inclusion", "Safety", "Responsibility"])); if (typeof m.documentLayout === "string") setDocumentLayout(m.documentLayout); if (typeof m.additionalInstructions === "string") setAdditionalInstructions(m.additionalInstructions); if (typeof m.curriculumScope === "string") setCurriculumScope(m.curriculumScope); } setDashboardView("home"); setActiveStep(3); }}><FileText size={18} /><span><strong>{item.title}</strong><small>{item.meta} · {new Date(item.savedAt).toLocaleDateString()}</small></span></button>{!item.purchased && <button aria-label={`Delete ${item.title}`} onClick={() => deleteSavedDocument(item.id)}>×</button>}</div>)}</div>{filteredRecentDocuments.length === 0 && <p className="recent-no-results">No saved documents match that search.</p>}</> : <div className="recent-empty"><Clock3 size={18} /><span><strong>No documents yet</strong><small>Your generated schemes and lesson plans will appear here.</small></span><button onClick={() => openGenerator()}>Start creating <ArrowRight size={13} /></button></div>}</div><div className="balance-card"><WalletCards size={20} /><span><small>RESOURCE CREDITS</small><strong>Free previews</strong><em>Preview before you pay</em></span></div></div>}
          {dashboardView === "schemes" && <div className="scheme-workspace">
            <section className="scheme-welcome">
              <div><span className="eyebrow"><span className="eyebrow-line" /> SCHEME PLANNING WORKSPACE</span><h3>Organise your teaching term by term.</h3><p>Create a CBE-aligned scheme, keep your drafts together and reopen any saved plan when you need to update it.</p></div>
              <Button onClick={() => openGenerator("Schemes of Work")}><Plus size={16}/> Create new scheme</Button>
            </section>
            <section className="scheme-stats">
              <div><span className="scheme-stat-icon"><Table2 size={18}/></span><span><small>ALL SCHEMES</small><strong>{allSchemeDocuments.length}</strong></span></div>
              <div><span className="scheme-stat-icon scheme-stat-draft"><Pencil size={18}/></span><span><small>SAVED DRAFTS</small><strong>{allSchemeDocuments.filter(item => !item.purchased).length}</strong></span></div>
              <div><span className="scheme-stat-icon scheme-stat-paid"><ShieldCheck size={18}/></span><span><small>UNLOCKED</small><strong>{allSchemeDocuments.filter(item => item.purchased).length}</strong></span></div>
            </section>
            <section className="scheme-create-panel">
              <div className="scheme-section-heading"><span><strong>Start a scheme for your class</strong><small>Choose the education level to open the correct CBE grade and subject options.</small></span></div>
              <div className="scheme-level-grid">
                <button onClick={() => { changeLevel("Primary School"); openGenerator("Schemes of Work", 2); }}><BookOpen size={21}/><span><strong>Primary School</strong><small>Playgroup – Grade 6</small></span><ArrowRight size={16}/></button>
                <button onClick={() => { changeLevel("Junior School"); openGenerator("Schemes of Work", 2); }}><FlaskConical size={21}/><span><strong>Junior School</strong><small>Grades 7 – 9</small></span><ArrowRight size={16}/></button>
                <button onClick={() => { changeLevel("Senior School"); openGenerator("Schemes of Work", 2); }}><GraduationCap size={21}/><span><strong>Senior School</strong><small>Grades 10 – 12</small></span><ArrowRight size={16}/></button>
              </div>
            </section>
            <section className="scheme-library-panel">
              <div className="scheme-section-heading"><span><strong>My schemes library</strong><small>Find, reopen and continue working on your saved schemes and annual teaching plans.</small></span><span className="scheme-result-count">{schemeDocuments.length} shown</span></div>
              <div className="scheme-library-controls">
                <label className="scheme-search"><Search size={16}/><input value={schemeQuery} onChange={event => setSchemeQuery(event.target.value)} placeholder="Search by subject, grade, school or term…"/>{schemeQuery && <button onClick={() => setSchemeQuery("")} aria-label="Clear search"><X size={15}/></button>}</label>
                <div className="scheme-filter-tabs" role="group" aria-label="Filter schemes">
                  <button className={schemeStatusFilter === "all" ? "active" : ""} onClick={() => setSchemeStatusFilter("all")}>All</button>
                  <button className={schemeStatusFilter === "drafts" ? "active" : ""} onClick={() => setSchemeStatusFilter("drafts")}>Drafts</button>
                  <button className={schemeStatusFilter === "purchased" ? "active" : ""} onClick={() => setSchemeStatusFilter("purchased")}>Unlocked</button>
                </div>
              </div>
              {schemeDocuments.length ? <div className="scheme-card-grid">{schemeDocuments.map(item => {
                const metadata = item.metadata as Record<string, any> | undefined;
                const gradeLabel = metadata?.grade || item.meta.split(" · ")[0] || "Grade not set";
                const subjectLabel = metadata?.subject || item.meta.split(" · ")[1] || "Subject not set";
                const termLabel = metadata?.term || item.meta.split(" · ")[2] || "Term not set";
                const schoolLabel = metadata?.school || "School not specified";
                return <article className="scheme-document-card" key={item.id}>
                  <div className="scheme-document-top"><span className="scheme-document-icon"><Table2 size={19}/></span><span className={item.purchased ? "scheme-status unlocked" : "scheme-status draft"}>{item.purchased ? "Unlocked" : "Draft"}</span></div>
                  <h4>{item.title}</h4><p>{schoolLabel}</p>
                  <div className="scheme-card-details"><span><GraduationCap size={14}/>{gradeLabel}</span><span><BookOpen size={14}/>{subjectLabel}</span><span><CalendarDays size={14}/>{termLabel}</span></div>
                  <div className="scheme-card-footer"><small><Clock3 size={13}/>{new Date(item.savedAt).toLocaleDateString()}</small><div><Button size="sm" variant="outline" onClick={() => openSavedScheme(item)}><Pencil size={13}/> Open &amp; edit</Button>{!item.purchased && <button className="scheme-delete" onClick={() => deleteSavedDocument(item.id)} aria-label={`Delete ${item.title}`}>Delete</button>}</div></div>
                </article>;
              })}</div> : <div className="scheme-empty-state"><span><Table2 size={26}/></span><strong>{allSchemeDocuments.length ? "No matching schemes found" : "Your schemes will appear here"}</strong><p>{allSchemeDocuments.length ? "Try a different search term or change the filter above." : "Start by selecting Primary, Junior or Senior School above. Your saved drafts and purchased schemes will be listed here for easy access."}</p>{allSchemeDocuments.length ? <Button variant="outline" size="sm" onClick={() => { setSchemeQuery(""); setSchemeStatusFilter("all"); }}>Clear filters</Button> : <Button size="sm" onClick={() => openGenerator("Schemes of Work")}><Plus size={14}/> Create your first scheme</Button>}</div>}
            </section>
          </div>}
          {dashboardView === "wallet" && <div className="dashboard-panel wallet-dashboard">
            <div className="wallet-summary-grid">
              <article className="wallet-balance"><span>AVAILABLE RESOURCE CREDITS</span><strong>{walletQuery.isLoading ? "Loading…" : "KSh " + Number(walletQuery.data?.balanceKes || 0).toLocaleString("en-KE")}</strong><small>Referral credits are earned from verified first purchases by teachers you invite.</small></article>
              <article><span>TOTAL REFERRALS</span><strong>{walletQuery.data?.referrals.total ?? 0}</strong><small>Teachers registered with your referral code</small></article>
              <article><span>SUCCESSFUL REFERRALS</span><strong>{walletQuery.data?.referrals.credited ?? 0}</strong><small>First purchase verified</small></article>
              <article><span>REWARDS EARNED</span><strong>KSh {Number(walletQuery.data?.referrals.earned || 0).toLocaleString("en-KE")}</strong><small>Pending: KSh {Number(walletQuery.data?.referrals.pending || 0).toLocaleString("en-KE")}</small></article>
            </div>
            <section className="wallet-referral-card"><div><span className="eyebrow">INVITE ANOTHER TEACHER</span><h3>Earn KSh 5 for each successful referral</h3><p>Share your personal referral link. Your reward is credited once the invited teacher completes their first verified BRITECH purchase.</p></div><div className="wallet-code"><small>YOUR REFERRAL CODE</small><strong>{walletQuery.data?.referralCode || "Preparing…"}</strong><button onClick={() => walletQuery.data?.referralCode && void navigator.clipboard.writeText(walletQuery.data.referralCode)}>Copy code</button></div><div className="wallet-link-row"><input readOnly value={walletQuery.data?.referralLink || ""} aria-label="Your referral link"/><Button size="sm" disabled={!walletQuery.data?.referralLink} onClick={() => walletQuery.data?.referralLink && void navigator.clipboard.writeText(walletQuery.data.referralLink)}>Copy referral link</Button></div></section>
            <section className="wallet-transactions"><div className="section-title"><span><strong>Wallet activity</strong><small>Recent referral credits and wallet transactions</small></span><Button size="sm" variant="outline" onClick={() => void walletQuery.refetch()}>Refresh</Button></div>{walletQuery.data?.transactions?.length ? walletQuery.data.transactions.map((item: any, index: number) => <div className="wallet-transaction" key={item.id || index}><span><strong>{item.description}</strong><small>{new Date(item.createdAt).toLocaleString("en-KE")}</small></span><b>+ KSh {Number(item.amountKes).toLocaleString("en-KE")}</b></div>) : <p className="wallet-empty">No wallet transactions yet. Your verified referral rewards will appear here.</p>}</section>
            <p className="wallet-terms">Credits are non-withdrawable. Redemption against document purchases is the next wallet rollout step. Referral rewards are issued only after server-verified M-Pesa success.</p>
          </div>}
          {dashboardView === "examgenerator" && <ExamGenerator key={examSeed ? `${examSeed.level}|${examSeed.grade}|${examSeed.area}|${examSeed.term}` : "default"} initial={examSeed ?? undefined} onGenerate={openExamGeneratorItem} />}
          {dashboardView === "pastpapers" && <RealKnecPastPapers key={knecSeed ?? "default"} initialLevelKey={knecSeed ?? undefined} onGeneratePractice={(l,g,sub,dt,bundle,forceAllAi,online,sel) => openKnecExamItem(l as Level, g, sub, dt || "KNEC Past Paper Practice", bundle, forceAllAi, online, sel)} onPrepareUploaded={paper => { selectDocumentType("KNEC Past Paper Practice"); setSelectedDocumentTypes(["KNEC Past Paper Practice"]); setGeneratedContent(paper.content); setOriginalGeneratedContent(paper.content); setGenerated(true); setPreviewCleared(false); setPreviewInfo(paper.preview as typeof previewInfo); setDocumentToken(paper.documentToken); setGenerationSource("Real KNEC past paper (admin upload)"); fullContentRef.current = ""; resetPaymentForPreview(); setDashboardView("home"); setActiveStep(4); setKnecPreviewMode(true); setPreviewOrigin("knec"); setPreviewTab("preview"); showGeneratedPreview(); setPaymentStatus(`${paper.title} preview ready. Pay to download the full paper${isAdminUser ? ", or switch on Admin free download" : ""}.`); }} />}
          {dashboardView === "answers" && <RealKnecPastPapers mode="answers" onGeneratePractice={(l,g,sub,dt,bundle,forceAllAi,online,sel) => openKnecExamItem(l as Level, g, sub, dt || "Marking Schemes", bundle, forceAllAi, online, sel)} onPrepareUploaded={paper => { selectDocumentType("Marking Schemes"); setSelectedDocumentTypes(["Marking Schemes"]); setGeneratedContent(paper.content); setOriginalGeneratedContent(paper.content); setGenerated(true); setPreviewCleared(false); setPreviewInfo(paper.preview as typeof previewInfo); setDocumentToken(paper.documentToken); setGenerationSource("Answers & marking scheme (admin upload)"); fullContentRef.current = ""; resetPaymentForPreview(); setDashboardView("home"); setActiveStep(4); setKnecPreviewMode(true); setPreviewOrigin("knec"); setPreviewTab("preview"); showGeneratedPreview(); setPaymentStatus(`${paper.title} preview ready. Pay to download the full marking scheme${isAdminUser ? ", or switch on Admin free download" : ""}.`); }} />}
          {dashboardView === "calendar" && <SchoolCalendarDashboard />}
          {dashboardView === "plans" && <div className="dashboard-panel plan-options"><div><strong>Preview first, purchase when ready.</strong><p>BRITECH keeps generation open to everyone. Create and review a draft before choosing a paid download.</p></div><div className="plan-badge">PAY AS YOU GO<br /><b>From KSh 150</b></div></div>}
          {dashboardView === "resources" && <div id="curriculum-library" className="dashboard-panel official-resources-panel">
            <div className="section-title"><span><strong>Official Kenyan education resources</strong><small>Use the latest official curriculum designs, assessment guidance and learning materials. Checked against official sources.</small></span></div>
            <div className="official-resource-grid">
              <a className="official-resource-card" href="https://kicd.ac.ke/cbc-materials/curriculum-designs/" target="_blank" rel="noopener noreferrer"><strong>KICD Curriculum Designs</strong><span>Official designs for Pre-Primary, Primary, Junior School, Senior School, Special Needs Education and teacher education.</span><small>Kenya Institute of Curriculum Development ↗</small></a>
              <a className="official-resource-card" href="https://kicd.ac.ke/cbc-materials/curriculum-designs/regular-curriculum-designs/" target="_blank" rel="noopener noreferrer"><strong>Regular Curriculum by Grade</strong><span>Browse the official learning areas and designs for each education level and grade.</span><small>Primary · Junior · Senior ↗</small></a>
              <a className="official-resource-card" href="https://kicd.ac.ke/cbc-materials/curriculum-designs/sne-curriculum-designs/" target="_blank" rel="noopener noreferrer"><strong>Special Needs Education Designs</strong><span>Adapted designs and guidance for inclusive teaching and diverse learner needs.</span><small>HI · PI · VI · Prevocational · Vocational ↗</small></a>
              <a className="official-resource-card" href="https://kicd.ac.ke/cbc-materials/" target="_blank" rel="noopener noreferrer"><strong>Approved Course & Complementary Materials</strong><span>Check approved textbooks, supplementary resources and current KICD notices.</span><small>KICD materials library ↗</small></a>
              <a className="official-resource-card" href="https://kec.ac.ke/course/index.php" target="_blank" rel="noopener noreferrer"><strong>Kenya Education Cloud</strong><span>Explore digital learning content, curriculum reports, accessible textbooks and approved-material references.</span><small>Kenya Education Cloud ↗</small></a>
              <a className="official-resource-card" href="https://www.knec.ac.ke/" target="_blank" rel="noopener noreferrer"><strong>KNEC Assessment Guidance</strong><span>Check current national assessment notices, KPSEA/KJSEA guidance and assessment frameworks.</span><small>Kenya National Examinations Council ↗</small></a>
              <a className="official-resource-card" href="https://www.education.go.ke/" target="_blank" rel="noopener noreferrer"><strong>Ministry of Education</strong><span>Official policy, circulars, school calendar and education-sector announcements.</span><small>Ministry of Education ↗</small></a>
              <a className="official-resource-card" href="https://www.tsc.go.ke/" target="_blank" rel="noopener noreferrer"><strong>Teachers Service Commission</strong><span>Teacher professional standards, TPAD and official teacher-service information.</span><small>TSC Kenya ↗</small></a>
            </div>
            <p className="curriculum-source-note">BRITECH-generated documents are editable planning aids. Always compare the selected grade, learning area, strand, sub-strand and specific learning outcomes with the current official design before classroom use.</p>
          </div>}
          {dashboardView === "profile" && <div className="dashboard-panel account-settings-panel">
            <div className="account-settings-heading"><UserRound size={21} /><div><strong>Account settings</strong><small>{user ? `Signed in as ${user.email || user.name || "your BRITECH account"}` : "Sign in to manage your account."}</small></div></div>
            {user ? <div className="password-change-form">
              <h3>Change password</h3>              <p>Use your current password to set a new password for future sign-ins.</p>
              <label className="field"><span>Current password</span><input type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="Enter current password" /></label>
              <label className="field"><span>New password</span><input type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="At least 8 characters" /></label>              <label className="field"><span>Confirm new password</span><input type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Re-enter new password" /></label>
              <div className="account-settings-actions"><Button onClick={submitPasswordChange} disabled={changePasswordMutation.isPending || !currentPassword || !newPassword || !confirmPassword}>{changePasswordMutation.isPending ? "Updating password…" : "Update password"}</Button><Button variant="outline" onClick={handleLogout}><LogOut size={15} /> Log Out</Button></div>
              {accountMessage && <p className="account-message" role="status">{accountMessage}</p>}
              <small className="account-security-note">Passwords are securely hashed. Your new password is never sent by email.</small>            </div> : <Button onClick={() => setLoginOpen(true)}>Sign in to manage your account</Button>}
          </div>}
        </section>
        <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" /> TEACHING DOCUMENT STUDIO</div><h1>From curriculum<br /><em>to classroom-ready.</em></h1><p className="lede">Build thoughtful, structured teaching documents for your class in minutes — shaped around Kenya's Competency-Based Education curriculum.</p></div><div className="welcome-note"><Sparkles size={18} /><span><strong>Preview first.</strong><br />Pay only when it is ready.</span></div></section>
        <section id="document-generator" className="studio-grid">
          {knecPreviewMode ? <div className="builder-panel knec-preview-bar"><strong>{knecSelection ? `${knecSelection.levelKey} ${knecSelection.year} ${knecSelection.area}` : `${docType} · ${grade} · ${subject}`}</strong><small>Preview only — no wizard steps. Download below unlocks after M-Pesa payment{isAdminUser ? ", or Admin free download" : ""}.</small><div className="knec-preview-bar-actions"><button type="button" className="back-link" onClick={() => { const back = previewOrigin === "exam" ? "examgenerator" : docType === "Marking Schemes" ? "answers" : "pastpapers"; clearStaleKnecPreview(); setDashboardView(back); }}>← {previewOrigin === "exam" ? "Back to Exam Generator" : "Back to learning area + year"}</button><Button onClick={() => previewOrigin === "exam" ? openExamGeneratorItem({ level, grade, area: subject, term, docType, bundle: selectedDocumentTypes.length > 1 }) : openKnecExamItem(level, grade, subject, docType, selectedDocumentTypes.length > 1, docType === "Marking Schemes", knecOnlineFound, knecSelection ?? undefined, isAdminUser)} disabled={generateDocument.isPending}><Sparkles size={16} /> {previewOrigin === "knec" ? "Reload official preview" : generateDocument.isPending ? "Generating preview…" : generated ? (isAdminUser ? "Regenerate preview (admin force)" : "Reload shared preview") : "Generate preview"}</Button></div>{generationError && <p className="generation-error" role="alert">{generationError}</p>}</div> : <div className={cn("builder-panel", exactSchemeFlow && "exact-scheme-active")}>
            {exactSchemeFlow && renderExactSchemeFlow()}
            <div className="panel-heading"><div><span className="panel-kicker">TEACHER WORKSPACE · STEP {String(activeStep).padStart(2, "0")}</span><h2>{activeStep === 1 ? "Select curriculum" : activeStep === 2 ? "Choose your documents" : activeStep === 3 ? "Set your planning details" : "Review & generate"}</h2></div><span className="progress-copy">{activeStep} of 4</span></div>
            <nav className="wizard-stepper" aria-label="Document creation steps">
              {[{ number: 1, label: "Curriculum" }, { number: 2, label: "Documents" }, { number: 3, label: "Schedule & details" }, { number: 4, label: "Preview & download" }].map((step, index) => <button type="button" key={step.number} className={cn("wizard-step", activeStep === step.number && "is-current", activeStep > step.number && "is-complete")} aria-current={activeStep === step.number ? "step" : undefined} disabled={step.number > activeStep} onClick={() => { setChoosingDocuments(step.number === 2); if (step.number === 2) { setResourceQuery(""); setFavoritesOnly(false); } setActiveStep(step.number); }}><span className="wizard-step-index">{activeStep > step.number ? <Check size={13} /> : step.number}</span><span className="wizard-step-label">{step.label}</span>{index < 3 && <span className="wizard-step-line" />}</button>)}
            </nav>
            <div className="wizard-action-bar" role="toolbar" aria-label="Wizard navigation">
              <button type="button" className="wizard-action wizard-back" onClick={() => setActiveStep(current => Math.max(1, current - 1))} disabled={activeStep === 1}><span>Back</span><small>Previous stage</small></button>
              <button type="button" className="wizard-action wizard-preview" onClick={() => setActiveStep(4)} disabled={!generated}><span>Preview</span><small>{generated ? "Open live preview" : "Generate first"}</small></button>
              <button type="button" className="wizard-action wizard-next" onClick={() => activeStep < 4 ? setActiveStep(current => current + 1) : requestGeneration()} disabled={activeStep === 4 ? generateDocument.isPending || automaticScheme.isPending || batchGenerating : activeStep === 2 && selectedDocumentTypes.length === 0 || activeStep === 1 && level === "Senior School" && !pathwayConfirmed}><span>{activeStep === 4 ? "Generate" : "Next"}</span><small>{activeStep === 4 ? "Create preview" : "Continue setup"}</small><ArrowRight size={15} /></button>
            </div>
            {activeStep === 1 && <div className="form-stack"><div className="field-block"><span className="field-label">Curriculum section</span><div className="level-cards">{(Object.keys(gradeOptions) as Level[]).map(item => <button key={item} className={cn("level-card", level === item && "selected")} onClick={() => changeLevel(item)}><span className="level-icon"><SectionIcon level={item} /></span><span><strong>{item}</strong><small>{item === "Primary School" ? "PP1 — Grade 6" : item === "Junior School" ? "Grade 7 — 9" : "Grade 10 — 12"}</small></span>{level === item && <Check size={16} className="selected-check" />}</button>)}</div></div><div className="form-grid"><div className="essential-curriculum-fields">{level === "Senior School" && !pathwayConfirmed ? <><div className="level-cards senior-pathway-cards">{(Object.keys(pathwaySubjects) as Pathway[]).map(item => <button type="button" key={item} className={cn("level-card", pathway === item && "selected")} onClick={() => changePathway(item)}><span className="level-icon"><GraduationCap size={21} /></span><span><strong>{item}</strong><small>{pathwayDescriptions[item]}</small></span>{pathway === item && <Check size={16} className="selected-check" />}</button>)}</div><small className="curriculum-source-note">Choose one pathway to unlock Grade 10–12 and its learning areas. You can change the pathway at any time.</small></> : <><SelectField label="Grade" value={grade} onChange={changeGrade} options={gradeList} />{level === "Senior School" && <><SelectField label="Pathway" value={pathway} onChange={value => changePathway(value as Pathway)} options={Object.keys(pathwaySubjects)} /><small className="curriculum-source-note">{pathwayDescriptions[pathway]}</small></>}<SelectField label="Learning area / subject" value={subject} onChange={resetCurriculumFocus} options={subjectList} /></>}</div><section className="curriculum-topic-selector" aria-label="Choose strands and sub-strands"><div className="curriculum-topic-heading"><strong>Term content and curriculum coverage</strong><span>{automaticTermCoverage ? `Automatic term coverage is on for ${term}. BRITECH will select the suitable strands and topics for the full term.` : "Manual coverage is on. Adjust the checked strands and topics below."}</span></div><div className={cn("coverage-mode-card", automaticTermCoverage && "automatic")}><div><strong>{automaticTermCoverage ? "Automatic term selection" : "Editable term selection"}</strong><small>{automaticTermCoverage ? "Recommended: let the curriculum engine distribute appropriate term content, then switch to editable selection whenever you need to remove or add coverage." : "Remove any strand or topic you do not need, or tick additional items to add them to the scheme."}</small></div><div className="coverage-mode-actions">{automaticTermCoverage ? <button type="button" onClick={editAutomaticCoverage}>Edit automatic selection</button> : <button type="button" onClick={useAutomaticCoverage}>Use automatic term content</button>}</div></div><div className="field"><span>Strands (select all that apply)</span><div className="multi-select-options">{strands.map(option => <label key={option} className="multi-select-option"><input type="checkbox" checked={selectedStrands.includes(option)} onChange={event => { setAutomaticTermCoverage(false); const next = toggleStrandSelection(topicGroupsForStrands(strands, subStrandOptions), selectedSubStrands, option, event.target.checked); setSelectedStrands(next.selectedStrands); setSelectedSubStrands(next.selectedSubStrands); setStrand(next.selectedStrands[0] ?? strands[0]); setSubStrand(next.selectedSubStrands[0] ?? subStrands[0]); }} /><span>{option}</span></label>)}</div></div>{genericCoverageSteps && <p className="curriculum-source-note">BRITECH does not store official sub-strand names for this subject yet, so the items below are generic coverage steps (lesson phases) for each strand, not official KICD sub-strands. Check the current KICD curriculum design for the exact sub-strands.</p>}<div className="field"><span>{genericCoverageSteps ? "Coverage steps / lesson phases (select all that apply)" : "Topics / sub-strands (select all that apply)"}</span><div className="multi-select-options">{subStrands.map(option => <label key={option} className="multi-select-option"><input type="checkbox" checked={selectedSubStrands.includes(option)} onChange={event => { setAutomaticTermCoverage(false); const next = toggleSubStrandSelection(topicGroupsForStrands(strands, subStrandOptions), selectedSubStrands, option, event.target.checked); setSelectedSubStrands(next.selectedSubStrands); setSelectedStrands(next.selectedStrands); setSubStrand(next.selectedSubStrands[0] ?? subStrands[0]); }} /><span>{option}</span></label>)}</div></div></section></div><div className="form-actions"><span className="helper-text"><ShieldCheck size={14} /> Choose specific topics, or leave them untouched for automatic term-based strand and sub-strand coverage.</span><Button onClick={() => setActiveStep(2)} disabled={level === "Senior School" && !pathwayConfirmed}>Continue to documents <ArrowRight size={16} /></Button></div></div>}
            {activeStep === 2 && <div className="form-stack"><div className="document-search"><Search size={17} /><input placeholder="Search resource types" value={resourceQuery} onChange={e => setResourceQuery(e.target.value)} /><span>{visibleDocumentTypes.length} of {documentTypes.length}</span>{resourceQuery && <button type="button" onClick={() => setResourceQuery("")}>Clear search</button>}</div><div className="document-filter-row"><span className="text-sm text-muted-foreground">{selectedDocumentTypes.length} selected · {documentTypes.length - selectedDocumentTypes.length} not selected</span><button onClick={() => setSelectedDocumentTypes(current => [...new Set([...current, ...visibleDocumentTypes.map(([title]) => title)])])}>Select visible ({visibleDocumentTypes.length})</button><button onClick={() => setSelectedDocumentTypes([])}>Clear selection</button><button onClick={() => setSelectedDocumentTypes(documentTypes.filter(([title]) => favoriteTypes.includes(title)).map(([title]) => title))}>Select favourites</button><button onClick={() => setSelectedDocumentTypes(["Schemes of Work", "Lesson Plans", "Lesson Notes"])}>Teaching essentials</button><button className={cn(!favoritesOnly && "active")} onClick={() => setFavoritesOnly(false)}>All resources</button><button className={cn(favoritesOnly && "active")} onClick={() => setFavoritesOnly(true)}>★ Favourites ({favoriteTypes.length})</button></div><div className="document-selection-summary" role="status"><strong>{selectedDocumentTypes.length} resource{selectedDocumentTypes.length === 1 ? "" : "s"} ready</strong><span>{selectedDocumentTypes.length ? selectedDocumentTypes.join(" · ") : "Select at least one resource to continue."}</span></div><div className="document-list">{visibleDocumentTypes.map(([title, description]) => <div key={title} className="document-option-wrap"><label className="document-multi-check"><input type="checkbox" checked={selectedDocumentTypes.includes(title)} onChange={() => toggleDocumentType(title)} aria-label={`Include ${title} in batch generation`} /></label><button className={cn("document-option", docType === title && "selected")} onClick={() => { selectDocumentType(title); setSelectedDocumentTypes([title]); setChoosingDocuments(false); setActiveStep(1); focusDocumentGenerator(); }}><span className="doc-icon"><FileText size={17} /></span><span><strong>{title}</strong><small>{description}</small></span>{docType === title && <Check size={16} className="selected-check" />}</button><button className={cn("favorite-toggle", favoriteTypes.includes(title) && "active")} onClick={() => toggleFavorite(title)} aria-label={favoriteTypes.includes(title) ? `Remove ${title} from favourites` : `Add ${title} to favourites`} title="Save as favourite">{favoriteTypes.includes(title) ? "★" : "☆"}</button></div>)}{visibleDocumentTypes.length === 0 && <div className="recent-empty"><Search size={18} /><span><strong>No matching resources</strong><small>Try “assessment”, “plan”, or “scheme”.</small></span></div>}</div><div className="form-actions"><button className="back-link" onClick={() => setActiveStep(1)}>Back to curriculum</button><Button className="wizard-next-button" onClick={() => { const chosen = selectedDocumentTypes.includes(docType) ? docType : selectedDocumentTypes[0]; if (chosen) selectDocumentType(chosen); setChoosingDocuments(false); setActiveStep(selectedDocumentTypes.length === 1 ? 1 : 3); }} disabled={selectedDocumentTypes.length === 0}>Next: Set teaching schedule ({selectedDocumentTypes.length} resource{selectedDocumentTypes.length === 1 ? "" : "s"}) <ArrowRight size={16} /></Button></div></div>}
            {activeStep === 3 && <div className="form-stack"><p className="wizard-guidance">Step 3 of 4 · Set the term dates, teaching schedule and school calendar for every selected document. {automaticTermCoverage ? "BRITECH will automatically select suitable term content." : "Your edited strands and topics will guide the generated coverage."} You can change the coverage above at any time. Optional school details can be added below.</p>{moeCalendar ? <p className="exact-info-banner" role="status">📅 {calendarSummary(moeCalendar)} {calendarAuto ? "Applied automatically to this scheme — edit weeks, term dates or breaks to override." : "Your manual calendar edits are kept."} <button type="button" onClick={() => setCalendarAuto(!calendarAuto)}>{calendarAuto ? "Use my own dates" : "Re-apply Ministry calendar"}</button></p> : <p className="exact-info-banner" role="status">📅 No published Ministry of Education calendar for {academicYear} in BRITECH yet — set teaching weeks and term dates manually below.</p>}{moeCalendar && publicHolidaysInTerm(moeCalendar).length > 0 && <p className="exact-info-banner" role="status">🎉 Breaks preview — public holidays this term (auto-updated): {publicHolidaysInTerm(moeCalendar).map(h => `${h.name} (week ${h.week})`).join(" · ")}{moeCalendar.halfTerm ? ` · Half-term break week ${moeCalendar.halfTerm.week}` : ""}. Single-day holidays do not remove a whole teaching week.</p>}<div className="selected-resource"><span className="doc-icon"><FileText size={17} /></span><div><span>Generating for</span><strong>{docType}</strong><small>{level} · {grade} · {subject} · {automaticTermCoverage ? "Automatic term coverage" : selectedStrands.length ? selectedStrands.join(", ") : "Manual topic selection"} · {automaticTermCoverage ? "BRITECH selects suitable term sub-strands" : selectedSubStrands.length ? selectedSubStrands.join(", ") : "No sub-strands selected"}</small>{level === "Junior School" && <small className="curriculum-source-note">Current KICD Junior School catalogue: 8 common learning areas, religious education options and optional languages.</small>}</div><button onClick={() => { setChoosingDocuments(true); setResourceQuery(""); setFavoritesOnly(false); setActiveStep(2); }}>Change</button></div><div className="form-grid">{generationModeSelector}<SelectField label="Academic term" value={term} onChange={value => { setTerm(value); setAutomaticTermCoverage(true); }} options={["Term 1", "Term 2", "Term 3"]} /><label className="field"><span>Teaching weeks</span><input value={weeks} onChange={e => { setCalendarAuto(false); setWeeks(e.target.value); }} /></label><label className="field"><span>Teacher name</span><input value={teacher} onChange={e => setTeacher(e.target.value)} /></label><label className="field"><span>School name</span><input value={school} onChange={e => setSchool(e.target.value)} /></label><label className="field"><span>Academic year</span><input value={academicYear} onChange={e => setAcademicYear(e.target.value)} /></label><label className="field"><span>Term starts (optional)</span><input type="date" value={termStartDate} onChange={e => setTermStartDate(e.target.value)} /></label><label className="field"><span>Term ends (optional)</span><input type="date" value={termEndDate} onChange={e => { setCalendarAuto(false); setTermEndDate(e.target.value); }} min={termStartDate || undefined} />{(termStartDate || termEndDate) && <button type="button" onClick={() => { setTermStartDate(""); setTermEndDate(""); }}>Clear term dates</button>}{termDates.error ? <small role="alert">{termDates.error}</small> : <small role="status">{termDates.message}</small>}</label><label className="field"><span>Lessons per week</span><input type="number" min="1" max="20" value={lessonsPerWeek} onChange={e => setLessonsPerWeek(e.target.value)} /></label><label className="field"><span>Starting week</span><input type="number" min="1" max="52" value={startWeek} onChange={e => setStartWeek(e.target.value)} /></label><label className="field"><span>Starting lesson</span><input type="number" min="1" max={lessonsPerWeek} value={startLesson} onChange={e => setStartLesson(e.target.value)} /></label><div className="field non-teaching-planner" style={{gridColumn:"1 / -1"}}>
  <span>Non-teaching weeks / breaks (optional)</span>
  <small>Select the affected week, enter the event name and choose how many days will be lost. You can add more than one event.</small>
  <div className="form-grid">
    <label className="field"><span>Week</span><select value={newNonTeachingWeek} onChange={e=>setNewNonTeachingWeek(e.target.value)}>{Array.from({length:52},(_,i)=>i+1).map(week=><option key={week} value={String(week)}>Week {week}</option>)}</select></label>
    <label className="field"><span>Event name</span><input value={newNonTeachingName} onChange={e=>setNewNonTeachingName(e.target.value)} maxLength={80} placeholder="e.g. Mid-term break, examinations"/></label>
    <label className="field"><span>Duration</span><select value={newNonTeachingDays} onChange={e=>setNewNonTeachingDays(e.target.value)}><option value="5">Whole week (5 days)</option><option value="4">4 days</option><option value="3">3 days</option><option value="2">2 days</option><option value="1">1 day</option></select></label>
    <div className="field" style={{justifyContent:"end"}}><span>&nbsp;</span><button type="button" disabled={!newNonTeachingName.trim()} onClick={()=>{if(!newNonTeachingName.trim())return;setNonTeachingPeriods(current=>[...current,{id:Date.now().toString()+Math.random().toString(36).slice(2),week:Number(newNonTeachingWeek),name:newNonTeachingName.trim(),days:Number(newNonTeachingDays)}].sort((a,b)=>a.week-b.week));setNewNonTeachingName("");}}>+ Add break / event</button></div>
  </div>
  {nonTeachingPeriods.length>0 ? <div className="calendar-event-list"><strong>Added non-teaching periods ({nonTeachingPeriods.length})</strong>{nonTeachingPeriods.map(item=><div className="calendar-event-row" key={item.id}><label className="field"><span>Week</span><select value={String(item.week)} onChange={e=>setNonTeachingPeriods(current=>current.map(row=>row.id===item.id?{...row,week:Number(e.target.value)}:row))}>{Array.from({length:52},(_,i)=>i+1).map(week=><option key={week} value={String(week)}>Week {week}</option>)}</select></label><label className="field"><span>Event name</span><input value={item.name} maxLength={80} onChange={e=>setNonTeachingPeriods(current=>current.map(row=>row.id===item.id?{...row,name:e.target.value}:row))}/></label><label className="field"><span>Days</span><select value={String(item.days)} onChange={e=>setNonTeachingPeriods(current=>current.map(row=>row.id===item.id?{...row,days:Number(e.target.value)}:row))}><option value="5">Whole week (5 days)</option><option value="4">4 days</option><option value="3">3 days</option><option value="2">2 days</option><option value="1">1 day</option></select></label><button type="button" onClick={()=>setNonTeachingPeriods(current=>current.filter(row=>row.id!==item.id))}>Remove</button></div>)}</div> : <p className="calendar-hint">No breaks added. Leave this section empty if all scheduled weeks are teaching weeks.</p>}
  {nonTeachingWeeks && <label className="field"><span>Additional notes (legacy free-text)</span><input value={nonTeachingWeeks} onChange={e=>setNonTeachingWeeks(e.target.value)} placeholder="Optional extra calendar notes"/></label>}
</div><label className="field"><span>Reference scheme / template ID (optional)</span><input value={referenceTemplateId} onChange={e => setReferenceTemplateId(e.target.value)} placeholder="Enter a previous scheme or template ID" /></label></div>{(docType === "Lesson Plans" || docType === "Lesson Notes") && <p className="wizard-guidance">{docType} are generated by the dedicated BRITECH Lesson Engine — a CBE-structured {docType === "Lesson Notes" ? "student notes maker" : "lesson plan generator"} for {level}{level === "Senior School" ? ` (${pathway} pathway)` : ""} {docType === "Lesson Notes" ? "that works without an AI key and gives learners complete copyable notes for every selected strand and sub-strand." : "that works without an AI key and includes your selected textbook and required page(s) in every lesson."}</p>}<section className="textbook-workspace" aria-label="Textbook and teaching resources">
<div className="advanced-title"><BookOpen size={17} /><span><strong>Textbook selection & page references</strong><small>Select the exact book edition used by your class. Reference textbook pages are Off by default; turn them On in Step 3 (Scheme Details) to insert exact pages from your selected book.</small></span></div>
<div className="field textbook-picker"><span>Textbooks used (select multiple editions)</span><small>Showing verified catalogue titles for {grade} · {subject}{level === "Senior School" ? ` · ${pathway} pathway` : ""}. You may select several books; page matching uses the first selected book or your required page reference below. For Primary and Senior Secondary grades/areas with no embedded verified title, add the exact book your class uses — it is saved with your draft and never labelled KICD-approved.</small><label className="field"><span>Search textbooks</span><input value={textbookQuery} onChange={e => setTextbookQuery(e.target.value)} placeholder="Search by title, publisher or learning area" /></label><div className="multi-select-options" key={`${level}|${grade}|${subject}`}>{visibleTextbooks.map(book => <label key={`${book.grade}|${book.subject}|${book.title}`} className="multi-select-option"><input type="checkbox" checked={selectedTextbooks.includes(book.title)} onChange={event => setSelectedTextbooks(current => event.target.checked ? [...current, book.title] : current.filter(item => item !== book.title))} /><span><strong>{book.title}</strong><small>{book.publisher} · {book.subject} · {book.source}</small></span></label>)}</div>{schemeBookOptions.length === 0 && <p className="textbook-catalog-note">No verified title is currently embedded for {grade} {subject}. Add your exact class textbook below (title, publisher and edition) and its required page(s) — generation is not blocked — or check the official KICD catalogue for the latest approved titles.</p>}{schemeBookOptions.length > 0 && visibleTextbooks.length === 0 && <p className="textbook-catalog-note">No catalogue title matches “{textbookQuery}” for {grade}. Clear the search, or add the exact title below.</p>}<div className="textbook-actions"><a href={KICD_BOOKS_URL} target="_blank" rel="noreferrer">Browse official KICD approved course materials ↗</a></div>{showTextbookPages && <label className="field"><span>Required page(s){textbookPageValidation.pageRequired ? " *" : " (required once a textbook is selected)"}</span><input value={textbookPages} onChange={e => editTextbookPages(e.target.value)} onBlur={normalizeTextbookPagesOnBlur} placeholder="Auto-selects itself from textbook + strand/sub-strand, or e.g. pp. 34–38" aria-required={textbookPageValidation.pageRequired} aria-invalid={!textbookPageValidation.ok} /><small>Auto-inserted from your selected book's contents when page data is available; otherwise enter the printed page(s), or paste/upload its table of contents below and the page will be auto-inserted for your topic. BRITECH never guesses page numbers.</small>{autoPageMessage && <small role="status">{autoPageMessage}</small>}{!textbookPageValidation.ok && <small role="alert">{textbookPageValidation.error}</small>}</label>}<label className="field"><span>Other exact textbook title(s) used — teacher-added</span><input value={additionalTextbooks} onChange={e => setAdditionalTextbooks(e.target.value)} placeholder="Exact title, publisher and edition; separate several titles with ;" /><small>Use this for Primary and Senior Secondary books not in the catalogue above. Teacher-added titles are saved with your draft/preferences and shown as your class textbook, not as KICD-approved.</small></label>{teacherAddedTextbooks.length > 0 && <small>{teacherAddedTextbooks.length} teacher-added title{teacherAddedTextbooks.length === 1 ? "" : "s"}: {teacherAddedTextbooks.join(" · ")}</small>}</div>
{showTextbookPages && <div className="textbook-selection-preview" style={{ gridColumn: "1 / -1" }}>
<strong>Optional: upload textbook table-of-contents pictures</strong>
<p>Upload the contents for the first selected textbook as one PDF or up to 5 clear JPG, PNG or WebP photos (4 MB each). BRITECH matches printed page numbers to selected sub-strands. If using several books, upload the contents for the book whose page references you want matched in this scheme.</p>
<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" multiple onChange={async event => {
  const files = Array.from(event.currentTarget.files || []).slice(0, 5);
  if (!files.length) return;
  if (files.some(file => file.size > 4 * 1024 * 1024)) { setTextbookTocMessage("Each PDF or picture must be 4 MB or smaller."); event.currentTarget.value = ""; return; }
  try {
    const images = await Promise.all(files.map(file => new Promise<{ mimeType: "application/pdf" | "image/jpeg" | "image/png" | "image/webp"; data: string }>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => { const value = String(reader.result || ""); const match = value.match(/^data:(application\/pdf|image\/(?:jpeg|png|webp));base64,(.+)$/); if (!match) reject(new Error("One picture could not be read.")); else resolve({ mimeType: match[1] as "application/pdf" | "image/jpeg" | "image/png" | "image/webp", data: match[2] }); };
      reader.onerror = () => reject(new Error("Could not read a selected picture."));
      reader.readAsDataURL(file);
    })));
    setTextbookTocMessage("Reading table of contents…");
    extractTextbookToc.mutate({ bookTitle: selectedTextbooks[0] || additionalTextbooks || "Teacher-uploaded textbook", images: images as Array<{ mimeType: "application/pdf" | "image/jpeg" | "image/png" | "image/webp"; data: string }> });
  } catch (error) { setTextbookTocMessage(error instanceof Error ? error.message : "Could not read selected pictures."); }
  event.currentTarget.value = "";
}} />
{extractTextbookToc.isPending && <small>Reading your contents pictures…</small>}
{textbookTocMessage && <small role="status">{textbookTocMessage}</small>}
<label className="field" style={{ marginTop: 10 }}><span>Extracted contents and page numbers (review/edit before generation)</span><textarea rows={6} maxLength={12000} value={textbookTocText} onChange={event => setTextbookTocText(event.target.value)} placeholder="Your extracted chapter, topic and printed page references will appear here. You can also paste or correct them manually." /></label>
<small>Only the contents text is used in the scheme prompt. Check unclear page numbers against the physical book. Uploaded pictures are processed for extraction and are not saved to your public resource library.</small>
</div>}{selectedTextbooks.length > 0 && <div className="textbook-selection-preview"><strong>{selectedTextbooks.length} textbook{selectedTextbooks.length === 1 ? "" : "s"} selected for this scheme</strong><ul>{selectedTextbooks.map(title => <li key={title}><span>{title}</span><button type="button" onClick={() => setSelectedTextbooks(current => current.filter(item => item !== title))}>Remove</button></li>)}</ul><button type="button" onClick={() => { setSelectedTextbooks([]); setTextbookPages(""); setTextbookPageManual(false); setAutoInsertedPage(""); }}>Clear all selected books</button>{textbookPages && <small>Reference pages: {textbookPages}</small>}{additionalTextbooks && <small>Additional titles: {additionalTextbooks}</small>}</div>}
<div className="field"><span>Learning resources (select multiple)</span><div className="multi-select-options">{learningResourceOptions.map(option => <label key={option} className="multi-select-option"><input type="checkbox" checked={selectedResources.includes(option)} onChange={event => setSelectedResources(current => event.target.checked ? [...current, option] : current.filter(item => item !== option))} /><span>{option}</span></label>)}</div><label className="field"><span>Other resources available (optional)</span><input value={availableResources} onChange={e => setAvailableResources(e.target.value)} placeholder="Add other resources, separated by commas" /></label></div>
</section><details className="wizard-optional"><summary>More planning options (optional): curriculum coverage, calendar, textbooks and teaching approaches</summary><div className="form-grid"><label className="field"><span>Final topic / sub-strand to cover up to</span><select value={targetEndTopic} onChange={e => setTargetEndTopic(e.target.value)}><option value="">Select the final topic to cover</option>{subStrands.map(option => <option key={option} value={option}>{option}</option>)}<option value="Final topic for this term">Final topic for this term (let BRITECH determine the final topic)</option></select><small>Options update automatically from the selected learning area and strand(s). The scheme will plan coverage from your selected topics through this final topic.</small></label></div><div className="form-grid"><label className="field" style={{ gridColumn: "1 / -1" }}><span>Additional curriculum strands / sub-strands to cover (optional)</span><textarea rows={3} maxLength={1200} value={curriculumScope} onChange={e => setCurriculumScope(e.target.value)} placeholder={"Add the complete term coverage from the current KICD design, one strand or sub-strand per line."} /><small>Use exact names from the current KICD curriculum design. Any uncertain official learning outcome must be flagged for teacher verification.</small></label></div><div className="form-grid scheme-preferences"><label className="field"><span>Lesson duration (minutes)</span><input type="number" min="10" max="240" value={lessonDuration} onChange={e => setLessonDuration(e.target.value)} /></label><label className="field"><span>Starting week</span><input type="number" min="1" max="52" value={startWeek} onChange={e => setStartWeek(e.target.value)} /></label><div className="field"><span>Teaching methodologies (select multiple)</span><div className="multi-select-options">{methodologyOptions.map(option => <label key={option} className="multi-select-option"><input type="checkbox" checked={methodology.includes(option)} onChange={event => setMethodology(current => event.target.checked ? [...current, option] : current.filter(item => item !== option))} /><span>{option}</span></label>)}</div><small>Select every approach you intend to combine in your lessons.</small></div><div className="field"><span>Assessment approaches (select multiple)</span><div className="multi-select-options">{assessmentOptions.map(option => <label key={option} className="multi-select-option"><input type="checkbox" checked={assessmentApproach.includes(option)} onChange={event => setAssessmentApproach(current => event.target.checked ? [...current, option] : current.filter(item => item !== option))} /><span>{option}</span></label>)}</div></div></div><div className="advanced-options"><div className="advanced-title"><Table2 size={16} /><span><strong>Advanced planning options</strong><small>These shared planning details apply to every document you generate.</small></span></div><p className="helper-text">Combine teaching approaches above to suit the learning outcomes, available resources and learner needs.</p><div className="form-grid"><div className="school-calendar-planner" style={{gridColumn:"1 / -1"}}><div className="advanced-title"><CalendarDays size={17}/><span><strong>School calendar planner</strong><small>Plan events, teaching weeks and term periods.</small></span></div><div className="calendar-view-options" role="group" aria-label="Calendar view"><button type="button" className={calendarView==="event"?"active":""} aria-pressed={calendarView==="event"} onClick={()=>setCalendarView("event")}>Event</button><button type="button" className={calendarView==="week"?"active":""} aria-pressed={calendarView==="week"} onClick={()=>setCalendarView("week")}>Week</button><button type="button" className={calendarView==="period"?"active":""} aria-pressed={calendarView==="period"} onClick={()=>setCalendarView("period")}>Period</button></div><label className="field"><span>Term / period dates</span><input value={calendarDates} onChange={e=>setCalendarDates(e.target.value)} placeholder="e.g. 6 Jan–28 Mar"/></label>{calendarView==="week" && <p className="calendar-hint">Week view uses the starting week and teaching-weeks settings above.</p>}{calendarView==="period" && <p className="calendar-hint">Period view records term dates, breaks and examination periods.</p>}<div className="calendar-add-event"><strong>Add event</strong><div className="form-grid"><label className="field"><span>Event name</span><input value={newEventTitle} onChange={e=>setNewEventTitle(e.target.value)} placeholder="e.g. Mid-term break"/></label><label className="field"><span>Event type</span><select value={newEventCategory} onChange={e=>setNewEventCategory(e.target.value)}>{["School event","Opening day","Closing day","Public holiday","Half-term break","Examination","Sports","Staff meeting","Parents meeting","Assessment","Other"].map(x=><option key={x}>{x}</option>)}</select></label><label className="field"><span>Start date</span><input type="date" value={newEventDate} onChange={e=>setNewEventDate(e.target.value)}/></label><label className="field"><span>End date</span><input type="date" min={newEventDate||undefined} value={newEventEndDate} onChange={e=>setNewEventEndDate(e.target.value)}/></label><label className="field" style={{gridColumn:"1 / -1"}}><span>Notes (optional)</span><input value={newEventNotes} onChange={e=>setNewEventNotes(e.target.value)} placeholder="Scheduling notes"/></label></div><label className="calendar-repeat"><input type="checkbox" checked={newEventRepeat} onChange={e=>setNewEventRepeat(e.target.checked)}/> Repeat weekly</label><button type="button" disabled={!newEventTitle.trim()||!newEventDate||(!!newEventEndDate&&newEventEndDate<newEventDate)} onClick={()=>{if(!newEventTitle.trim()||!newEventDate)return;if(isDuplicateCalendarEvent(schoolEvents,{title:newEventTitle.trim(),date:newEventDate,endDate:newEventEndDate||undefined,category:newEventCategory})){setCalendarMessage("That event is already in your school calendar — duplicate not added.");return;}setSchoolEvents(current=>[...current,{id:Date.now().toString()+Math.random().toString(36).slice(2),title:newEventTitle.trim(),date:newEventDate,endDate:newEventEndDate,category:newEventCategory,repeat:newEventRepeat,notes:newEventNotes.trim()}].sort((a,b)=>a.date.localeCompare(b.date)));setNewEventTitle("");setNewEventDate("");setNewEventEndDate("");setNewEventNotes("");setNewEventRepeat(false);setCalendarMessage("Event added.");}}>+ Add event</button>{calendarMessage && <small role="status">{calendarMessage}</small>}</div><div className="calendar-event-list"><strong>Planned events ({schoolEvents.length})</strong>{schoolEvents.length ? schoolEvents.map(event=><div className="calendar-event-row" key={event.id}><span>{event.date}{event.endDate?" – "+event.endDate:""}</span><span><strong>{event.title}</strong><small>{event.category}{event.repeat?" · Weekly":""}{event.notes?" · "+event.notes:""}</small></span><button type="button" onClick={()=>setSchoolEvents(current=>current.filter(item=>item.id!==event.id))}>Remove</button></div>) : <p className="calendar-hint">No events added yet.</p>}</div></div><label className="field"><span>Document layout</span><select value={documentLayout} onChange={e => setDocumentLayout(e.target.value)}><option>Professional table</option><option>Compact table</option><option>Detailed portrait</option><option>Print-ready landscape</option></select></label></div><div className="field"><span>Core competencies (select multiple)</span><div className="multi-select-options">{competencyOptions.map(option => <label key={option} className="multi-select-option"><input type="checkbox" checked={competencies.includes(option)} onChange={event => setCompetencies(current => event.target.checked ? [...current, option] : current.filter(item => item !== option))} /><span>{option}</span></label>)}</div></div><div className="field"><span>PCIs and values (select multiple)</span><div className="multi-select-options">{pciValueOptions.map(option => <label key={option} className="multi-select-option"><input type="checkbox" checked={pciValues.includes(option)} onChange={event => setPciValues(current => event.target.checked ? [...current, option] : current.filter(item => item !== option))} /><span>{option}</span></label>)}</div></div><textarea value={additionalInstructions} onChange={e => setAdditionalInstructions(e.target.value)} placeholder="Anything else the teacher should consider? e.g. school calendar dates, available resources..." /></div></details><div className="form-actions"><button className="back-link" onClick={() => setActiveStep(2)}>Back</button><Button onClick={() => setActiveStep(4)}>Continue to review <ArrowRight size={16} /></Button></div></div>}
            {activeStep === 4 && <div className="form-stack review-step">
              <div className="review-intro"><span className="review-check-icon"><ClipboardCheck size={22} /></span><div><strong>Review your document setup</strong><small>Check the details below before BRITECH prepares your preview. You can go back and change any selection.</small></div></div>
              <div className="review-summary-grid">
                <div className="review-summary-card"><span>DOCUMENT{selectedDocumentTypes.length === 1 ? "" : "S"}</span><strong>{selectedDocumentTypes.length ? selectedDocumentTypes.join(", ") : docType}</strong><button onClick={() => { setChoosingDocuments(true); setResourceQuery(""); setFavoritesOnly(false); setActiveStep(2); }}>Change</button></div>
                <div className="review-summary-card"><span>CURRICULUM</span><strong>{level} · {grade}</strong><small>{level === "Senior School" ? pathway + " · " : ""}{subject}</small><button onClick={() => setActiveStep(1)}>Change</button></div>
                <div className="review-summary-card"><span>TOPICS SELECTED</span><strong>{automaticTermCoverage ? "Automatic term coverage" : `${selectedStrands.length || "Selected"} strand(s) · ${selectedSubStrands.length || "Selected"} topic(s)`}</strong><small>{automaticTermCoverage ? "BRITECH will select suitable term content for the chosen grade, subject and term." : selectedSubStrands.join(", ") || "Add strands or topics above before generating."}</small><button onClick={() => setActiveStep(1)}>Change</button></div>
                <div className="review-summary-card"><span>TERM & SCHOOL</span><strong>{term} · {academicYear}</strong><small>{school} · {teacher}</small><button onClick={() => setActiveStep(3)}>Change</button></div>
                <div className="review-summary-card"><span>LESSON STRUCTURE</span><strong>{weeks} weeks · {lessonsPerWeek} lessons/week</strong><small>{lessonDuration} minutes per lesson · Starts week {startWeek} · {doubleLessonsSummary(doubleLessons, lessonsPerWeek, lessonDuration)}</small><button onClick={() => setActiveStep(3)}>Change</button></div>
                <div className="review-summary-card"><span>RESOURCES</span><strong>{selectedTextbooks.length} textbook(s) selected</strong><small>{selectedResources.join(", ") || "No additional resources selected"}</small><button onClick={() => setActiveStep(3)}>Change</button></div>
              </div>
              {generationModeSelector}<div className="review-engine-note"><Sparkles size={17} /><span><strong>Generation mode: {generationModeLabel(generationMode)}</strong><small>{generationMode === "ai-only" ? `All ${availableAiCount} available AI provider(s) generate in parallel; best valid result wins, with BRITECH engine fallback.` : generationMode === "engines-only" ? "BRITECH generation engines only — no AI calls." : generationMode === "both" ? "BRITECH engine generates, then all available AIs polish in parallel; best valid polish wins." : "Current default: BRITECH engines primary + AI polish as configured in Admin."}</small></span></div>
              <div className="form-actions review-actions"><button className="back-link" onClick={() => setActiveStep(3)}>Back to planning</button><Button onClick={() => requestGeneration()} disabled={generateDocument.isPending || automaticScheme.isPending || batchGenerating}><Sparkles size={16} /> {(generateDocument.isPending || automaticScheme.isPending) ? (schemeGenerationMode === "smart" ? "Building your scheme…" : "Trying AI providers…") : generated ? "Regenerate preview" : "Generate preview"}</Button>{selectedDocumentTypes.length > 1 && <Button variant="outline" onClick={generateSelectedDocuments} disabled={batchGenerating || generateDocument.isPending || automaticScheme.isPending}><FileText size={15} /> {batchGenerating ? "Generating batch…" : `Generate all ${selectedDocumentTypes.length} selected`}</Button>}</div>
              {generationError && <p className="generation-error" role="alert" aria-live="assertive">{generationError}</p>}{batchProgress && <p className="preferences-message" role="status">{batchProgress}</p>}
              <div className="draft-actions"><button onClick={saveDraft}><Pencil size={13} /> {draftSaved ? "Draft saved" : "Save draft"}</button><span>{availableAiCount} AI provider(s) available · Generation mode: {generationModeLabel(generationMode)} · automatic scheme engine ready · fallback {aiProviderStatus.data?.fallbackEnabled ? "on" : "off"} · {lastAutoSaved ? `Auto-saved ${lastAutoSaved.toLocaleTimeString()}` : "Autosave ready"}</span></div>
              <p className="form-disclaimer"><LockKeyhole size={13} /> Your draft is private. No account needed to preview.</p>
            </div>}
          </div>}
          <div ref={previewPanelRef} id="generated-preview" className={cn("preview-panel", previewExpanded && "preview-expanded", knecPreviewMode && knecOnlineFound?.primaryOfficial && "official-only-preview")}>
            {knecPreviewMode && <div className="preview-tabs" role="tablist" aria-label="Exam preview and download"><button role="tab" aria-selected={previewTab==="preview"} className={previewTab==="preview"?"active":""} onClick={()=>setPreviewTab("preview")}>📄 {knecSelection?.mode === "answers" ? "Preview marking scheme" : "Preview question paper"}</button><button role="tab" aria-selected={previewTab==="download"} className={previewTab==="download"?"active":""} onClick={()=>setPreviewTab("download")}>⬇ Download {paymentVerified||(isAdminUser&&adminFreeDownload)?"(unlocked)":"(pay to download)"}</button><small>Official KNEC preview opens here inside BRITECH from page 1 of the official paper file — 75% of pages before payment. Pay with M-Pesa{isAdminUser?" or Admin free":""} to unlock full download.</small></div>}
                {knecPreviewMode && previewOrigin === "knec" && knecSelection && <section className="paper-found-online official-knec-primary"><h3 className="official-knec-heading"><img className="official-heading-badge" src="/brand/britech-icon.png" alt="BRITECH badge" />🏛️ {officialKnecTitle(knecSelection)}</h3><p>{knecSelection.mode === "answers" ? "Official KNEC marking scheme only" : "Official KNEC question paper only"} — no BRITECH practice preview, and this is not a scheme of work. Clean copy preferred without source-watermark badges (blue-yellow diamond is a source watermark, not KNEC — official crest is circular lions/MITIHANI, often with QR code). BRITECH badge beside this heading only. Preview inside BRITECH; full download after M-Pesa payment, and the copy is sent to your email together with your receipt (admin free).</p><OfficialKnecPreview key={`${knecSelection.levelKey}-${knecSelection.area}-${knecSelection.year}-${knecSelection.mode}`} levelKey={knecSelection.levelKey} area={knecSelection.area} year={knecSelection.year} mode={knecSelection.mode} title={officialKnecTitle(knecSelection)} />
                <div className="britech-marking-scheme-box">
                  <strong>BRITECH marking scheme from this official paper</strong>
                  <p>Question in blue, answer in green, all acceptable answers (more than requested), full working for Mathematics, and how marks are awarded — well-arranged PDF after payment (admin free). Prepared by BRITECH from the official paper; not the official KNEC marking scheme.</p>
                  {markingSchemeBusy && <BritechLoadingTap label="Waiting… preparing marking scheme" />}
                  <button type="button" disabled={markingSchemeBusy} onClick={async () => {
                    setMarkingSchemeBusy(true); setGenerationError("");
                    try {
                      const result = await generatedMarkingScheme.mutateAsync({ levelKey: knecSelection.levelKey as any, area: knecSelection.area, year: knecSelection.year });
                      selectDocumentType("Marking Schemes"); setSelectedDocumentTypes(["Marking Schemes"]);
                      setGeneratedContent(result.content); setOriginalGeneratedContent(result.content);
                      setGenerated(true); setPreviewCleared(false);
                      setPreviewInfo(result.preview as typeof previewInfo); setDocumentToken(result.documentToken);
                      setGenerationSource("BRITECH marking scheme from official KNEC paper");
                      fullContentRef.current = ""; resetPaymentForPreview();
                      setKnecPreviewMode(false); setPreviewTab("preview"); showGeneratedPreview();
                      setPaymentStatus(`${result.title} preview ready. Pay to download the full colour PDF${isAdminUser ? ", or switch on Admin free download" : ""}.`);
                    } catch (e) { setGenerationError(e instanceof Error ? e.message : "Marking scheme could not be prepared."); }
                    finally { setMarkingSchemeBusy(false); }
                  }}>{markingSchemeBusy ? "Preparing marking scheme…" : "✨ Generate BRITECH marking scheme (colour PDF)"}</button>
                </div></section>}
            {!(knecPreviewMode && previewOrigin === "knec") && <div className="preview-toolbar"><div><span className="panel-kicker">LIVE PREVIEW</span><strong>{generated ? `${docType} · ${term}` : "Your document will appear here"}</strong></div><div className="preview-tools"><button className="icon-btn" title="Edit" aria-label="Edit" onClick={() => setEditing(!editing)} disabled={!generated}><Pencil size={15} /></button><button className="icon-btn" title="Restore generated version" aria-label="Restore generated version" onClick={() => { if (window.confirm("Discard your current edits and restore the original generated version?")) { setGeneratedContent(originalGeneratedContent); setEditing(false); } }} disabled={!generated || !originalGeneratedContent || generatedContent === originalGeneratedContent}><RefreshCw size={15} /></button><button className="icon-btn" title="Regenerate document" aria-label="Regenerate document" onClick={() => requestGeneration()} disabled={!generated || generateDocument.isPending || automaticScheme.isPending}><RefreshCw size={15} /></button><button className="icon-btn" title="Clear preview" aria-label="Clear preview" onClick={() => clearGeneratedPreview()} disabled={!generated && !generatedContent}><X size={15} /></button><button className="icon-btn" title="Print preview" aria-label="Print preview" onClick={() => window.print()} disabled={!generated}><Printer size={15} /></button><button className="icon-btn" title={previewExpanded ? "Shrink preview" : "Expand preview"} aria-label={previewExpanded ? "Shrink preview" : "Expand preview"} aria-pressed={previewExpanded} onClick={() => setPreviewExpanded(current => !current)}>{previewExpanded ? "−" : "+"}</button><select aria-label="Preview text size" value={previewScale} onChange={e => setPreviewScale(e.target.value)}><option>80%</option><option>90%</option><option>100%</option><option>110%</option><option>125%</option><option>150%</option></select></div></div>}
            {!(knecPreviewMode && previewOrigin === "knec") && (generateDocument.isPending || automaticScheme.isPending) && !generatedContent ? <div className="preview-empty" role="status" aria-live="polite"><div className="empty-illustration"><Sparkles size={34} /></div><h3>Generating your preview…</h3><p>{paymentStatus || "Searching online and generating in parallel — the paper will appear here in PDF format."}</p></div> : !generated ? <div className="preview-empty"><div className="empty-illustration"><FileText size={34} /></div><h3>A clearer plan starts here.</h3><p>Choose your context and a resource type. We will shape a structured preview before you spend a shilling.</p><div className="empty-points"><span><Check size={13} /> Editable draft</span><span><Check size={13} /> Page-ready layout</span><span><Check size={13} /> Pay after review</span></div></div> : (
              <div className="paper-wrap">
                {!(knecPreviewMode && previewOrigin === "knec") && <article className="paper"><div className="paper-topline"><span>BRITECH EDU RESOURCES</span><span>{term} · {displayYear}</span></div><div className="paper-title"><span className="paper-label">{level.toUpperCase()} · {grade.toUpperCase()}</span><h3>{docType}</h3><p>{subject} · {school} · {teacher}</p></div><div className="paper-meta"><span><b>Academic year</b> {displayYear}</span><span><b>Term</b> {term}</span><span><b>Weeks</b> {weeks}</span></div><div className="paper-rule" />
                  {generationQuality && <div className="scheme-quality-panel" aria-live="polite"><div><strong>BRITECH automated quality review · {generationQuality.score}%</strong><small>{generationQuality.passed} of {generationQuality.total} checks passed{generationQuality.repaired ? " · document automatically revised once" : ""}. {generationQuality.note}</small></div><div className="scheme-quality-grid">{generationQuality.checks.map(item => <span key={item.label} className={item.passed ? "quality-pass" : "quality-missing"}>{item.passed ? "✓" : "!"} {item.label}</span>)}</div></div>}
                  {(generateDocument.isPending || automaticScheme.isPending) && <div className="generation-progress" role="status" aria-live="polite">Generating… building lesson rows, matching textbook pages by sub-strand, and checking completeness.</div>}
                  {isSchemeDocument && generatedContent && <div className="scheme-quality-panel"><div><strong>Scheme completeness check</strong><small>{schemeQualityChecks.filter(item => item.passed).length} of {schemeQualityChecks.length} planning elements detected · {schemeStats.rows} scheme rows ({schemeStats.lessons} lesson slots) across {schemeStats.weeks} weeks{schemeStats.duplicates ? ` · ${schemeStats.duplicates} duplicate row(s) to review` : ""}{schemeStats.emptyResources ? ` · ${schemeStats.emptyResources} row(s) with empty Learning Resources` : ""}. Review before purchase.</small></div><div className="scheme-quality-grid">{schemeQualityChecks.map(item => <span key={item.label} className={item.passed ? "quality-pass" : "quality-missing"}>{item.passed ? "✓" : item.optional ? "○" : "!"} {item.label}</span>)}</div></div>}
                  {generatedContent ? (editing ? <textarea aria-label="Edit generated document" className="document-editor" value={generatedContent} onChange={e => setGeneratedContent(e.target.value)} /> : <PdfDocumentPreview content={generatedContent} documentType={docType} title={`${docType} - ${grade} - ${subject} - ${term} ${displayYear}`} grade={grade} subject={subject} documentToken={documentToken} fallback={isSchemeDocument ? <div className="scheme-preview-frame"><div className="scheme-scroll-hint" aria-label="Horizontal table navigation">Swipe left or right to view all scheme columns, including Remarks <span aria-hidden="true">→</span></div><div className="ai-document-preview scheme-document-preview scheme-table-scroll" role="region" aria-label="Scrollable scheme of work table" tabIndex={0} style={{ fontSize: previewScale === "80%" ? "11px" : previewScale === "90%" ? "12px" : previewScale === "110%" ? "15px" : previewScale === "125%" ? "17px" : previewScale === "150%" ? "20px" : "13px" }}><SchemePreview content={generatedContent} /></div></div> : <div className="ai-document-preview" style={{ fontSize: previewScale === "80%" ? "11px" : previewScale === "90%" ? "12px" : previewScale === "110%" ? "15px" : previewScale === "125%" ? "17px" : previewScale === "150%" ? "20px" : "13px" }}><DocumentPreview content={generatedContent} /></div>} />) : isScheme && !previewCleared ? <div className="table-scroll"><table><thead><tr>{["Week", "Lesson", "Strand / sub-strand", "Specific learning outcomes", "Suggested experiences", "Assessment"].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{demoRows.map(row => <tr key={row[0] + row[1]}>{row.slice(0, 2).map(cell => <td key={cell}>{cell}</td>)}<td><strong>{row[2]}</strong><br />{row[3]}</td><td>{editing ? <textarea defaultValue={row[4]} /> : row[4]}</td><td>{row[11]}</td></tr>)}</tbody></table></div> : <div className="generic-preview"><h4>Learning intention</h4><p>Learners will connect the topic to a real classroom context and explain their thinking using appropriate subject language.</p><h4>Teacher preparation</h4><p>Prepare learner-friendly examples, locally available materials and a short check for understanding.</p><div className="note-box"><strong>Curriculum check</strong><span>{previewCleared ? "Preview cleared. Generate a document to create a new preview; saved drafts remain in Recent work." : additionalInstructions || "Generate a preview to create editable content for this resource."}</span></div></div>}
                  {previewInfo?.isPreview && !paymentVerified && !(isAdminUser && adminFreeDownload) && <div className="preview-lock-banner" role="note" aria-label="Preview locked portion"><LockKeyhole size={18} /><div><strong>{previewInfo.percent}% preview shown · {previewInfo.lockedWords.toLocaleString()} words locked</strong><small>{previewInfo.lockMessage}</small><span className="preview-progress" aria-hidden="true"><span style={{ width: `${previewInfo.percent}%` }} /></span></div></div>}
                  {generationSource && <p className="generation-source-badge">Source: {generationSource}{previewInfo ? ` · Showing ${previewInfo.shownWords.toLocaleString()} of ${previewInfo.totalWords.toLocaleString()} words · ~${Math.max(1, Math.ceil(previewInfo.shownWords / 200))} min read` : ""}</p>}
                  <div className="paper-footer"><span>{paymentVerified ? "Payment verified · Download ready" : "Draft preview · Not yet purchased"}</span><span>{wordCount.toLocaleString()} words · Page preview</span></div>
                </article>}
                {!(knecPreviewMode && previewOrigin === "knec") && <div className="document-stats"><span>{wordCount.toLocaleString()} words</span>{isSchemeDocument && schemeStats.rows > 0 && <span>{schemeStats.rows} rows · {schemeStats.lessons} lesson slots · {schemeStats.weeks} weeks</span>}<span>~{Math.max(1, Math.ceil(wordCount / 200))} min read</span><span>{generatedContent.length.toLocaleString()} characters</span></div>}
                <div className="preview-bottom"><div><span className="price-label">{isAdminUser && adminFreeDownload ? "ADMIN FREE DOWNLOAD ON" : paymentVerified ? "DOWNLOAD UNLOCKED" : "PREVIEW FIRST"}</span><strong>{priceQuery.isLoading ? "Loading…" : priceQuery.data?.isActive ? `KSh ${Number(priceQuery.data.amountKes).toLocaleString("en-KE")}` : "Price unavailable"}</strong><small>One-time verified document purchase</small></div><div className="preview-actions">{knecPreviewMode && previewOrigin === "knec" && isAdminUser && adminFreeDownload && <label className="admin-free-toggle"><input type="checkbox" checked={knecEmailCopy} onChange={e => setKnecEmailCopy(e.target.checked)} /> Email me a copy</label>}{isAdminUser && <label className="admin-free-toggle"><input type="checkbox" checked={adminFreeDownload} onChange={event => toggleAdminFreeDownload(event.target.checked)} /> Admin free download</label>}{!knecPreviewMode && <button onClick={copyDocument} title="Copy generated document"><Pencil size={14} /> Copy</button>}<button className={paymentVerified ? "download-ready" : ""} onClick={() => void downloadPdf()} title={paymentVerified ? "Download a genuine PDF document" : "Available after verified payment"} disabled={(!(isAdminUser && adminFreeDownload) && !paymentVerified) || !generatedContent.trim() || downloadPdfMutation.isPending || downloadAdminFreePdfMutation.isPending}><FileText size={14} /> {(downloadPdfMutation.isPending || downloadAdminFreePdfMutation.isPending) ? "Preparing PDF…" : (isAdminUser && adminFreeDownload) ? "Download PDF free (admin)" : paymentVerified ? "Download PDF" : "Locked"}</button><Button onClick={() => { setPreviewTab("download"); setPaymentStatus("Enter your M-Pesa number below to request payment."); window.setTimeout(()=>document.getElementById("knec-download-tab")?.scrollIntoView({behavior:"smooth",block:"center"}),60); }} disabled={paymentVerified}><Send size={15} /> {paymentVerified ? "Paid" : "Pay with M-Pesa"}</Button></div></div>
                {(paymentStatus || (knecPreviewMode && previewTab==="download")) && <div className="payment-box knec-download-tab" id="knec-download-tab"><div><strong>Download tab — pay to download the full {knecSelection?.mode === "answers" ? "marking scheme" : "question paper"}</strong><small>75% preview (from page 1 of the official paper file) is free here in BRITECH. The full official PDF unlocks after M-Pesa verification and is sent to your email together with your receipt{isAdminUser ? ", or switch on Admin free download above" : ""}.</small></div><div><strong>Pay with M-Pesa</strong><small>Default payment method · No card or bank details required</small></div><label>Enter your M-Pesa phone number<input inputMode="tel" autoComplete="tel" value={paymentPhone} onChange={e => setPaymentPhone(e.target.value)} placeholder="0712 345 678" /></label><Button size="sm" onClick={requestMpesa} disabled={initiatePayment.isPending || paymentVerified || paymentQuery.data?.status === "pending"}>{initiatePayment.isPending ? "Sending STK Push…" : paymentQuery.data?.status === "pending" ? "Awaiting M-Pesa confirmation…" : "Pay now with M-Pesa"}</Button><small>{paymentStatus}{paymentQuery.isFetching ? " Checking payment status…" : ""}</small></div>}
                {paymentVerified && paymentQuery.data?.status === "success" && <section className="payment-receipt-card" aria-live="polite"><div><span className="receipt-success">✓ PAYMENT VERIFIED</span><h3>Your payment receipt</h3><p>KSh {Number(paymentQuery.data.amountKes).toLocaleString("en-KE")} paid successfully. Your document download is unlocked.</p><small>M-Pesa code: <strong>{paymentQuery.data.mpesaReceipt || "Verified"}</strong> · Receipt #BR-{new Date(String(paymentQuery.data.createdAt || Date.now())).getFullYear()}-{paymentQuery.data.id}</small><small>Email receipt: <strong>{paymentQuery.data.receiptEmailSentAt ? "Sent to your account email" : paymentQuery.data.emailDeliveryError ? "Delivery issue — contact support" : "Sending / awaiting email status"}</strong></small>{paymentQuery.data.documentEmailSentAt && <small>Purchased document: <strong>Sent to your email</strong></small>}</div><div className="receipt-actions"><Button size="sm" onClick={downloadReceipt} disabled={downloadReceiptPdfMutation.isPending}><Download size={14} /> {downloadReceiptPdfMutation.isPending ? "Preparing receipt…" : "Download receipt PDF"}</Button><Button size="sm" variant="outline" onClick={printReceipt}>Print / Save PDF</Button><Button size="sm" variant="outline" onClick={() => void downloadPdf()} disabled={downloadPdfMutation.isPending}><FileText size={14} /> {downloadPdfMutation.isPending ? "Preparing PDF…" : "Download PDF"}</Button></div></section>}
                {knecPreviewMode && previewOrigin === "knec" && knecOnlineFound && <details className="paper-found-online knec-found-below-preview"><summary>Official sources found online ({knecOnlineFound.found?.length ?? 0})</summary><p>{knecOnlineFound.note}</p><div className="recent-list">{(knecOnlineFound.found ?? []).map((f: any) => <div className="recent-empty knec-paper-item" key={f.id}><span><strong>{f.title}</strong><small>{f.level} · {f.year} · {f.area} · Source: {f.sourceName}</small><small>{f.note}</small></span><small>Official preview above inside BRITECH · full download in Download tab after payment; copy emailed with receipt (admin free).</small></div>)}{(knecOnlineFound.found?.length ?? 0) === 0 && <p>No official paper found online yet for this selection — try another year or learning area.</p>}</div></details>}
              </div>
            )}
          </div>
        </section>
        <TeacherToolkit onInsert={(content) => { setGeneratedContent(current => current ? current + content : content.trimStart()); setGenerated(true); setDraftSaved(false); setGenerationError(""); setDashboardView("home"); setActiveStep(3); document.getElementById("document-generator")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} />
        <section className="trust-strip"><div><ShieldCheck size={17} /><span><strong>Built around Kenya's curriculum</strong><small>Structured for CBE teaching practice</small></span></div><div><ClipboardCheck size={17} /><span><strong>Preview before payment</strong><small>Make corrections while it is still a draft</small></span></div><div><Download size={17} /><span><strong>Download when verified</strong><small>PDF downloads with print-ready page layouts</small></span></div></section>
      </main>
    </div>
    <footer className="site-footer"><span className="site-footer-brand"><img src="/brand/britech-192.png" alt="BRITECH EDU RESOURCES logo" />© {new Date().getFullYear()} BRITECH EDU RESOURCES</span><span>Made for teachers, by people who understand the classroom.</span><span><a href="#curriculum-library" onClick={event => { event.preventDefault(); setDashboardView("resources"); window.setTimeout(() => document.getElementById("curriculum-library")?.scrollIntoView({ behavior: "smooth", block: "start" }), 40); }}>Curriculum library</a><a href="#help-centre" onClick={event => { event.preventDefault(); setDashboardView("home"); setHelpPanelOpen(true); window.setTimeout(() => document.getElementById("help-centre")?.scrollIntoView({ behavior: "smooth", block: "start" }), 40); }}>Help centre</a><a href="/privacy">Privacy policy</a></span></footer>
  </div>;
}
