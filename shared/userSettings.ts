import { normalizeGenerationMode, type GenerationMode } from "./aiPolish";
export const USER_SETTINGS_KEY = "britech-user-settings-v1";
export interface UserSettings {
  generationMode: GenerationMode | null; showTextbookPages: boolean; adminFreeDownload: boolean;
  level: string; grade: string; subject: string; selectedLearningAreas: string[]; pathway: string; pathwayConfirmed: boolean;
  term: string; academicYear: string; weeks: string; lessonsPerWeek: string; lessonDuration: string; doubleLessons: string[];
  selectedTextbooks: string[]; textbookPages: string; additionalTextbooks: string; textbookTocText: string;
  teacher: string; school: string; docType: string; selectedDocumentTypes: string[]; favoriteTypes: string[];
  dashboardView: string; previewScale: string; previewExpanded: boolean; favoritesOnly: boolean;
  strand: string; subStrand: string; selectedStrands: string[]; selectedSubStrands: string[]; automaticTermCoverage: boolean;
  startWeek: string; startLesson: string; lastWeek: string; lastLesson: string; termStartDate: string; termEndDate: string;
  methodology: string[]; assessmentApproach: string[]; competencies: string[]; pciValues: string[]; documentLayout: string;
  additionalInstructions: string; curriculumScope: string; targetEndTopic: string; selectedResources: string[];
}
export const DEFAULT_USER_SETTINGS: UserSettings = {
  generationMode: null, showTextbookPages: false, adminFreeDownload: false,
  level: "Primary School", grade: "Grade 4", subject: "Mathematics", selectedLearningAreas: ["Mathematics"], pathway: "STEM", pathwayConfirmed: false,
  term: "Term 1", academicYear: String(new Date().getFullYear()), weeks: "13", lessonsPerWeek: "5", lessonDuration: "40", doubleLessons: [],
  selectedTextbooks: [], textbookPages: "", additionalTextbooks: "", textbookTocText: "",
  teacher: "Your name", school: "Your school", docType: "Schemes of Work", selectedDocumentTypes: ["Schemes of Work"], favoriteTypes: [],
  dashboardView: "home", previewScale: "100%", previewExpanded: false, favoritesOnly: false,
  strand: "Numbers", subStrand: "Whole numbers", selectedStrands: [], selectedSubStrands: [], automaticTermCoverage: true,
  startWeek: "1", startLesson: "1", lastWeek: "13", lastLesson: "5", termStartDate: "", termEndDate: "",
  methodology: ["Learner-centred"], assessmentApproach: ["Formative assessment", "Performance-based assessment"],
  competencies: ["Communication", "Collaboration", "Critical thinking"], pciValues: ["Inclusion", "Safety", "Responsibility"],
  documentLayout: "Professional table", additionalInstructions: "", curriculumScope: "", targetEndTopic: "",
  selectedResources: ["Textbooks and curriculum designs", "Charts and diagrams"],
};
const str=(v:unknown,f:string,max=500)=>typeof v==="string"?v.slice(0,max):f;
const bool=(v:unknown,f:boolean)=>typeof v==="boolean"?v:f;
const arr=(v:unknown,f:string[])=>Array.isArray(v)?[...new Set(v.filter((x):x is string=>typeof x==="string").map(x=>x.slice(0,200)))].slice(0,100):[...f];
export function normalizeUserSettings(input:unknown):UserSettings{
  const s=(input&&typeof input==="object"?input:{}) as Record<string,unknown>; const d=DEFAULT_USER_SETTINGS;
  return {
    generationMode:s.generationMode==null?null:normalizeGenerationMode(s.generationMode),
    showTextbookPages:bool(s.showTextbookPages,d.showTextbookPages), adminFreeDownload:bool(s.adminFreeDownload,false),
    level:str(s.level,d.level,60),grade:str(s.grade,d.grade,30),subject:str(s.subject,d.subject,120),
    selectedLearningAreas:arr(s.selectedLearningAreas,d.selectedLearningAreas).slice(0,1),pathway:str(s.pathway,d.pathway,60),pathwayConfirmed:bool(s.pathwayConfirmed,false),
    term:["Term 1","Term 2","Term 3"].includes(String(s.term))?String(s.term):d.term,
    academicYear:/^\d{4}$/.test(String(s.academicYear))?String(s.academicYear):d.academicYear,
    weeks:str(s.weeks,d.weeks,4),lessonsPerWeek:str(s.lessonsPerWeek,d.lessonsPerWeek,4),lessonDuration:str(s.lessonDuration,d.lessonDuration,4),doubleLessons:arr(s.doubleLessons,[]),
    selectedTextbooks:arr(s.selectedTextbooks,[]),textbookPages:str(s.textbookPages,"",500),additionalTextbooks:str(s.additionalTextbooks,"",1000),textbookTocText:str(s.textbookTocText,"",20000),
    teacher:str(s.teacher,d.teacher,120),school:str(s.school,d.school,160),docType:str(s.docType,d.docType,120),selectedDocumentTypes:arr(s.selectedDocumentTypes,d.selectedDocumentTypes),favoriteTypes:arr(s.favoriteTypes,[]),
    dashboardView:s.dashboardView==="exams"?"pastpapers":["home","schemes","plans","profile","resources","wallet","pastpapers","answers","examgenerator"].includes(String(s.dashboardView))?String(s.dashboardView):"home", // legacy "exams" (KNEC Exams 2026) merged into KNEC Past Papers
    previewScale:str(s.previewScale,d.previewScale,10),previewExpanded:bool(s.previewExpanded,false),favoritesOnly:bool(s.favoritesOnly,false),
    strand:str(s.strand,d.strand,160),subStrand:str(s.subStrand,d.subStrand,160),selectedStrands:arr(s.selectedStrands,[]),selectedSubStrands:arr(s.selectedSubStrands,[]),automaticTermCoverage:bool(s.automaticTermCoverage,true),
    startWeek:str(s.startWeek,d.startWeek,4),startLesson:str(s.startLesson,d.startLesson,4),lastWeek:str(s.lastWeek,d.lastWeek,4),lastLesson:str(s.lastLesson,d.lastLesson,4),
    termStartDate:str(s.termStartDate,"",20),termEndDate:str(s.termEndDate,"",20),
    methodology:arr(s.methodology,d.methodology),assessmentApproach:arr(s.assessmentApproach,d.assessmentApproach),competencies:arr(s.competencies,d.competencies),pciValues:arr(s.pciValues,d.pciValues),
    documentLayout:str(s.documentLayout,d.documentLayout,80),additionalInstructions:str(s.additionalInstructions,"",5000),curriculumScope:str(s.curriculumScope,"",2000),targetEndTopic:str(s.targetEndTopic,"",300),selectedResources:arr(s.selectedResources,d.selectedResources),
  };
}
/** Server wins; local fills only fields server never set (first-login merge). */
export function mergeUserSettings(server:unknown,local:unknown):UserSettings{
  if(!server||typeof server!=="object"||!Object.keys(server as object).length) return normalizeUserSettings(local);
  const s=server as Record<string,unknown>, l=(local&&typeof local==="object"?local:{}) as Record<string,unknown>;
  const merged:Record<string,unknown>={...l};
  for(const [k,v] of Object.entries(s)) if(v!==undefined&&v!==null&&v!=="") merged[k]=v;
  return normalizeUserSettings(merged);
}
export function settingsFromLocalStorage(storage:{getItem(k:string):string|null}):UserSettings|null{
  try{
    const direct=storage.getItem(USER_SETTINGS_KEY); if(direct) return normalizeUserSettings(JSON.parse(direct));
    const prefs=storage.getItem("britech-teacher-preferences"); const draft=storage.getItem("britech-latest-draft");
    const base=prefs?JSON.parse(prefs):draft?JSON.parse(draft):null; if(!base) return null;
    return normalizeUserSettings({...base,
      showTextbookPages:storage.getItem("britech-show-textbook-pages-v2")==="on"||base.showTextbookPages===true,
      adminFreeDownload:storage.getItem("britech-admin-free-download")==="on",
      favoriteTypes:JSON.parse(storage.getItem("britech-favorite-types")||"[]")});
  }catch{return null;}
}
