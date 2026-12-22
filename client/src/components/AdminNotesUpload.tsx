import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import {
  BookOpenCheck,
  CheckCircle2,
  Eye,
  FileArchive,
  FileText,
  Gauge,
  Layers,
  LockKeyhole,
  Pencil,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  WandSparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";

/**
 * Admin-only UI for uploaded teaching notes, preview settings and "What's new".
 *
 * Server API (implemented separately by the parent task):
 *   adminNotes.list / upload / update / remove / preview
 *   adminNotes.settings / updateSettings / features
 * Cast through `any` so this file compiles before the router lands; once the
 * router exists the same calls are used unchanged.
 */
const adminNotes = (trpc as any).adminNotes;

export type NotesMode = "original" | "modified";

type AdminNoteItem = {
  id: number | string;
  title: string;
  fileName: string;
  format?: string | null;
  grade?: string | null;
  level?: string | null;
  subject?: string | null;
  term?: string | null;
  mode?: string | null;
  enabled?: boolean | null;
  rightsConfirmed?: boolean | null;
  wordCount?: number | null;
  qualityScore?: number | null;
  createdAt?: string | Date | null;
  updatedAt?: string | Date | null;
};

type PreviewSettings = {
  previewPercent: number;
  lockMessage: string;
  adminFullPreview: boolean;
  defaultNotesMode: NotesMode;
};

const DEFAULT_SETTINGS: PreviewSettings = {
  previewPercent: 75,
  lockMessage: "Preview ends here. Pay to unlock the full notes and download.",
  adminFullPreview: true,
  defaultNotesMode: "original",
};

const FALLBACK_FEATURES = [
  "Upload your own teaching notes (ZIP, DOCX, PDF, TXT or Markdown) from the admin dashboard.",
  "Choose Original mode to serve notes exactly as uploaded, or Modified mode for the BRITECH-enhanced version.",
  "Control how much of a note teachers can preview before paying (default 75%).",
  "Set the lock message teachers see where the preview ends.",
  "Admins can always preview the full note when admin full preview is on.",
  "Enable or disable any uploaded note instantly without deleting it.",
  "Correct the detected grade, subject and term for every uploaded note.",
  "Search and filter uploaded notes by grade and subject.",
];

const GRADE_SUGGESTIONS = [
  "PP1", "PP2",
  "Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6",
  "Grade 7", "Grade 8", "Grade 9", "Grade 10", "Grade 11", "Grade 12",
];
const SUBJECT_SUGGESTIONS = [
  "Mathematics", "English", "Kiswahili", "Integrated Science", "Biology",
  "Chemistry", "Physics", "Social Studies", "Agriculture", "Pre-Technical Studies",
  "Creative Arts", "Religious Education", "Business Studies", "Computer Studies",
  "Home Science", "Environmental Activities", "Literacy", "Numeracy",
];
const TERM_SUGGESTIONS = ["Term 1", "Term 2", "Term 3"];

const ACCEPTED_EXTENSIONS = [".zip", ".docx", ".pdf", ".txt", ".md"];
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MIME_BY_EXTENSION: Record<string, string> = {
  ".zip": "application/zip",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".pdf": "application/pdf",
  ".txt": "text/plain",
  ".md": "text/markdown",
};

function normalizeMode(value: unknown): NotesMode {
  return String(value ?? "").toLowerCase().includes("mod") ? "modified" : "original";
}

function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" });
}

function formatQuality(score: number | null | undefined): string {
  if (score === null || score === undefined || Number.isNaN(Number(score))) return "—";
  const value = Number(score);
  return `${Math.round(value <= 1 ? value * 100 : value)}%`;
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === "string" && message ? message : fallback;
}

/** Only http(s), data:image and same-site relative image URLs may render. */
function isAllowlistedImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);/i.test(trimmed)) return true;
  if (/^\/(?!\/)/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/** Render **bold** segments as React nodes — never raw HTML. */
function renderInline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : <span key={index}>{part.replace(/\*\*/g, "")}</span>,
  );
}

/**
 * Safe markdown-ish preview: headings, lists, paragraphs and allowlisted
 * figure images are rendered as React elements; everything else is plain
 * pre-wrapped text. No dangerouslySetInnerHTML anywhere.
 */
function renderPreviewContent(content: string): ReactNode[] {
  const blocks: ReactNode[] = [];
  const lines = String(content ?? "").split(/\r?\n/);
  let listItems: string[] = [];
  const flushList = () => {
    if (!listItems.length) return;
    const items = listItems;
    listItems = [];
    blocks.push(
      <ul key={`list-${blocks.length}`} className="anu-preview-list">
        {items.map((item, index) => <li key={index}>{renderInline(item)}</li>)}
      </ul>,
    );
  };
  lines.forEach((rawLine, index) => {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();
    const image = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/);
    const heading = trimmed.match(/^(#{1,4})\s+(.+)$/);
    const bullet = trimmed.match(/^[-*•]\s+(.+)$/);
    const numbered = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (image) {
      flushList();
      const [, alt, url] = image;
      blocks.push(
        isAllowlistedImageUrl(url) ? (
          <figure key={index} className="anu-preview-figure">
            <img src={url} alt={alt || "Figure from uploaded notes"} loading="lazy" />
            {alt ? <figcaption>{alt}</figcaption> : null}
          </figure>
        ) : (
          <p key={index} className="anu-preview-blocked-image">[Figure omitted: image link is not allowlisted{alt ? ` — ${alt}` : ""}]</p>
        ),
      );
    } else if (heading) {
      flushList();
      const level = Math.min(heading[1].length + 2, 6);
      const Tag = `h${level}` as "h3" | "h4" | "h5" | "h6";
      blocks.push(<Tag key={index} className={`anu-preview-heading anu-preview-heading-${heading[1].length}`}>{renderInline(heading[2])}</Tag>);
    } else if (bullet || numbered) {
      listItems.push((bullet ?? numbered)![1]);
    } else if (!trimmed) {
      flushList();
    } else {
      flushList();
      blocks.push(<p key={index} className="anu-preview-paragraph">{renderInline(trimmed)}</p>);
    }
  });
  flushList();
  return blocks;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataBase64 = String(reader.result || "").split(",")[1] || "";
      if (dataBase64) resolve(dataBase64);
      else reject(new Error(`Unable to read ${file.name}. Please try again.`));
    };
    reader.onerror = () => reject(new Error(`Unable to read ${file.name}. Please try another file.`));
    reader.readAsDataURL(file);
  });
}

export default function AdminNotesUpload() {
  const listQuery = adminNotes.list.useQuery(undefined, { refetchInterval: 60000 });
  const settingsQuery = adminNotes.settings.useQuery();
  const featuresQuery = adminNotes.features.useQuery();

  const items = useMemo<AdminNoteItem[]>(
    () => (Array.isArray(listQuery.data) ? listQuery.data : []),
    [listQuery.data],
  );

  // ---- upload state ----
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [uploadGrade, setUploadGrade] = useState("");
  const [uploadSubject, setUploadSubject] = useState("");
  const [uploadTerm, setUploadTerm] = useState("");
  const [uploadMode, setUploadMode] = useState<NotesMode>("original");
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // ---- list / filter state ----
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [listFeedback, setListFeedback] = useState("");
  const [listError, setListError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({ title: "", grade: "", subject: "", term: "" });
  const [busyId, setBusyId] = useState<string | null>(null);

  // ---- preview state ----
  const [previewTarget, setPreviewTarget] = useState<{ id: number | string; mode: NotesMode; title: string } | null>(null);
  const previewQuery = adminNotes.preview.useQuery(
    { id: previewTarget?.id ?? 0, mode: previewTarget?.mode ?? "original" },
    { enabled: previewTarget !== null },
  );

  // ---- settings state ----
  const [settings, setSettings] = useState<PreviewSettings>(DEFAULT_SETTINGS);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState("");
  const [settingsError, setSettingsError] = useState("");

  useEffect(() => {
    if (!settingsQuery.data || settingsDirty) return;
    const data = settingsQuery.data as Partial<PreviewSettings>;
    const next: PreviewSettings = {
      previewPercent: Math.min(100, Math.max(0, Number(data.previewPercent ?? DEFAULT_SETTINGS.previewPercent) || 0)),
      lockMessage: String(data.lockMessage ?? DEFAULT_SETTINGS.lockMessage),
      adminFullPreview: data.adminFullPreview !== false,
      defaultNotesMode: normalizeMode(data.defaultNotesMode),
    };
    setSettings(next);
    setUploadMode(next.defaultNotesMode);
  }, [settingsQuery.data, settingsDirty]);

  useEffect(() => {
    if (!previewTarget) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setPreviewTarget(null); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewTarget]);

  const refreshList = () => { void listQuery.refetch(); };

  const uploadMutation = adminNotes.upload.useMutation();
  const updateMutation = adminNotes.update.useMutation();
  const removeMutation = adminNotes.remove.useMutation();
  const updateSettingsMutation = adminNotes.updateSettings.useMutation();

  const addFiles = (files: FileList | File[] | null | undefined) => {
    setUploadError(""); setUploadSuccess("");
    if (!files?.length) return;
    const accepted: File[] = [];
    const rejected: string[] = [];
    Array.from(files).forEach(file => {
      const extension = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
      if (!ACCEPTED_EXTENSIONS.includes(extension)) rejected.push(`${file.name} (only ZIP, DOCX, PDF, TXT or MD)`);
      else if (file.size > MAX_FILE_BYTES) rejected.push(`${file.name} (over 20 MB)`);
      else if (file.size === 0) rejected.push(`${file.name} (empty file)`);
      else accepted.push(file);
    });
    if (accepted.length) {
      setPendingFiles(current => {
        const seen = new Set(current.map(file => `${file.name}:${file.size}`));
        return [...current, ...accepted.filter(file => !seen.has(`${file.name}:${file.size}`))];
      });
    }
    if (rejected.length) setUploadError(`Not added: ${rejected.join(", ")}.`);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    addFiles(event.dataTransfer.files);
  };

  const canUpload = rightsConfirmed && pendingFiles.length > 0 && !uploading;

  const submitUpload = async () => {
    if (!rightsConfirmed) { setUploadError("Confirm “I own / have rights to use this material” before uploading."); return; }
    if (!pendingFiles.length) { setUploadError("Choose or drop at least one notes file first."); return; }
    setUploading(true); setUploadError(""); setUploadSuccess("");
    const uploaded: string[] = [];
    const failed: string[] = [];
    for (const file of pendingFiles) {
      try {
        const extension = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
        const dataBase64 = await readFileAsBase64(file);
        const created = await uploadMutation.mutateAsync({
          fileName: file.name,
          mimeType: file.type || MIME_BY_EXTENSION[extension] || "application/octet-stream",
          dataBase64,
          sizeBytes: file.size,
          rightsConfirmed: true,
          ...(uploadGrade.trim() ? { grade: uploadGrade.trim() } : {}),
          ...(uploadSubject.trim() ? { subject: uploadSubject.trim() } : {}),
          ...(uploadTerm.trim() ? { term: uploadTerm.trim() } : {}),
          mode: uploadMode,
        });
        const detected = [created?.grade, created?.subject, created?.term].filter(Boolean).join(" · ");
        uploaded.push(detected ? `${file.name} (${detected})` : file.name);
      } catch (error) {
        failed.push(`${file.name}: ${errorMessage(error, "upload failed")}`);
      }
    }
    setUploading(false);
    if (uploaded.length) {
      setPendingFiles(current => current.filter(file => !uploaded.some(name => name.startsWith(file.name))));
      setUploadSuccess(`Uploaded ${uploaded.length} note${uploaded.length === 1 ? "" : "s"}: ${uploaded.join(", ")}. Detected grade/subject/term are shown in the list below — correct them there if needed.`);
      refreshList();
    }
    if (failed.length) setUploadError(`Could not upload: ${failed.join(" | ")}`);
  };

  const applyUpdate = async (item: AdminNoteItem, patch: Partial<AdminNoteItem>, successMessage: string) => {
    setBusyId(String(item.id)); setListError(""); setListFeedback("");
    try {
      await updateMutation.mutateAsync({
        id: item.id,
        title: patch.title ?? item.title,
        grade: patch.grade ?? item.grade ?? "",
        subject: patch.subject ?? item.subject ?? "",
        term: patch.term ?? item.term ?? "",
        mode: normalizeMode(patch.mode ?? item.mode),
        enabled: patch.enabled ?? item.enabled !== false,
      });
      setListFeedback(successMessage);
      refreshList();
      return true;
    } catch (error) {
      setListError(errorMessage(error, "Unable to update this note. Please retry."));
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const startEdit = (item: AdminNoteItem) => {
    setEditingId(String(item.id));
    setEditDraft({ title: item.title ?? "", grade: item.grade ?? "", subject: item.subject ?? "", term: item.term ?? "" });
  };

  const saveEdit = async (item: AdminNoteItem) => {
    if (!editDraft.title.trim()) { setListError("Title cannot be empty."); return; }
    const ok = await applyUpdate(item, {
      title: editDraft.title.trim(),
      grade: editDraft.grade.trim(),
      subject: editDraft.subject.trim(),
      term: editDraft.term.trim(),
    }, `Saved corrections for “${editDraft.title.trim()}”.`);
    if (ok) setEditingId(null);
  };

  const deleteItem = async (item: AdminNoteItem) => {
    if (!window.confirm(`Delete “${item.title}” (${item.fileName}) permanently? Teachers will no longer see these notes. This cannot be undone.`)) return;
    setBusyId(String(item.id)); setListError(""); setListFeedback("");
    try {
      await removeMutation.mutateAsync({ id: item.id });
      setListFeedback(`Deleted “${item.title}”.`);
      if (previewTarget && String(previewTarget.id) === String(item.id)) setPreviewTarget(null);
      refreshList();
    } catch (error) {
      setListError(errorMessage(error, "Unable to delete this note. Please retry."));
    } finally {
      setBusyId(null);
    }
  };

  const saveSettings = async () => {
    setSettingsError(""); setSettingsFeedback("");
    const previewPercent = Math.min(100, Math.max(0, Math.round(Number(settings.previewPercent) || 0)));
    try {
      const saved = await updateSettingsMutation.mutateAsync({ ...settings, previewPercent });
      if (saved && typeof saved === "object") {
        setSettings({
          previewPercent: Math.min(100, Math.max(0, Number(saved.previewPercent ?? previewPercent) || 0)),
          lockMessage: String(saved.lockMessage ?? settings.lockMessage),
          adminFullPreview: saved.adminFullPreview !== false,
          defaultNotesMode: normalizeMode(saved.defaultNotesMode ?? settings.defaultNotesMode),
        });
      } else {
        setSettings(current => ({ ...current, previewPercent }));
      }
      setSettingsDirty(false);
      setSettingsFeedback(`Preview settings saved: teachers see ${previewPercent}% before the lock message.`);
      void settingsQuery.refetch();
    } catch (error) {
      setSettingsError(errorMessage(error, "Unable to save preview settings. Please retry."));
    }
  };

  const updateSetting = <K extends keyof PreviewSettings>(key: K, value: PreviewSettings[K]) => {
    setSettingsDirty(true);
    setSettingsFeedback("");
    setSettings(current => ({ ...current, [key]: value }));
  };

  const gradeOptions = useMemo(
    () => [...new Set(items.map(item => item.grade).filter((value): value is string => Boolean(value)))].sort(),
    [items],
  );
  const subjectOptions = useMemo(
    () => [...new Set(items.map(item => item.subject).filter((value): value is string => Boolean(value)))].sort(),
    [items],
  );
  const filteredItems = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter(item => {
      if (gradeFilter !== "all" && item.grade !== gradeFilter) return false;
      if (subjectFilter !== "all" && item.subject !== subjectFilter) return false;
      if (!needle) return true;
      return [item.title, item.fileName, item.grade, item.level, item.subject, item.term, item.format]
        .join(" ").toLowerCase().includes(needle);
    });
  }, [items, search, gradeFilter, subjectFilter]);

  const stats = useMemo(() => {
    const enabled = items.filter(item => item.enabled !== false).length;
    const modified = items.filter(item => normalizeMode(item.mode) === "modified").length;
    const words = items.reduce((sum, item) => sum + (Number(item.wordCount) || 0), 0);
    const scores = items.map(item => Number(item.qualityScore)).filter(value => !Number.isNaN(value) && value > 0);
    const avgQuality = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
    return { total: items.length, enabled, modified, original: items.length - modified, words, avgQuality };
  }, [items]);

  const features = useMemo<string[]>(() => {
    const data = featuresQuery.data;
    if (Array.isArray(data)) {
      const cleaned = data.map(entry => (typeof entry === "string" ? entry : String((entry as { title?: unknown })?.title ?? ""))).filter(Boolean);
      if (cleaned.length) return cleaned;
    }
    return FALLBACK_FEATURES;
  }, [featuresQuery.data]);
  const featuresAreFallback = features === FALLBACK_FEATURES;

  const previewData = previewQuery.data as
    | { content?: string; title?: string; grade?: string; subject?: string; term?: string; mode?: string }
    | undefined;

  return (
    <>
      <section className="admin-card anu-card" aria-labelledby="anu-heading">
        <div className="admin-card-heading">
          <span>
            <UploadCloud size={17} />
            <strong id="anu-heading">Uploaded notes manager</strong>
            <small>Upload your own notes (ZIP, DOCX, PDF, TXT, MD), choose Original or Modified serving, preview in full, and enable or disable each note for teachers.</small>
          </span>
          <Button size="sm" variant="outline" onClick={refreshList} disabled={listQuery.isFetching}>
            <RefreshCw size={14} /> {listQuery.isFetching ? "Refreshing…" : "Refresh notes"}
          </Button>
        </div>

        <div className="anu-stats" aria-label="Uploaded notes statistics">
          <div className="anu-stat anu-stat-blue"><Layers size={17} /><span><small>UPLOADED NOTES</small><strong>{stats.total}</strong></span></div>
          <div className="anu-stat anu-stat-green"><CheckCircle2 size={17} /><span><small>ENABLED FOR TEACHERS</small><strong>{stats.enabled}</strong></span></div>
          <div className="anu-stat anu-stat-purple"><WandSparkles size={17} /><span><small>MODIFIED / ORIGINAL</small><strong>{stats.modified} / {stats.original}</strong></span></div>
          <div className="anu-stat anu-stat-orange"><Gauge size={17} /><span><small>WORDS · AVG QUALITY</small><strong>{stats.words.toLocaleString("en-KE")} · {formatQuality(stats.avgQuality)}</strong></span></div>
        </div>

        <div
          className={`anu-dropzone${dragActive ? " anu-dropzone-active" : ""}`}
          onDragOver={event => { event.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
        >
          <UploadCloud size={30} aria-hidden="true" />
          <strong>Drag &amp; drop notes files here</strong>
          <span>ZIP, DOCX, PDF, TXT or Markdown · up to 20 MB each · grade, subject and term are detected automatically</span>
          <Button type="button" size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>
            Choose files
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,.docx,.pdf,.txt,.md"
            multiple
            aria-label="Choose notes files to upload (ZIP, DOCX, PDF, TXT or Markdown)"
            className="anu-file-input"
            onChange={event => { addFiles(event.target.files); event.target.value = ""; }}
          />
        </div>

        {pendingFiles.length > 0 && (
          <ul className="anu-pending" aria-label="Files ready to upload">
            {pendingFiles.map(file => (
              <li key={`${file.name}:${file.size}`}>
                <FileArchive size={15} aria-hidden="true" />
                <span><strong>{file.name}</strong><small>{(file.size / 1024).toFixed(0)} KB</small></span>
                <button
                  type="button"
                  aria-label={`Remove ${file.name} from upload queue`}
                  onClick={() => setPendingFiles(current => current.filter(entry => entry !== file))}
                >
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="anu-upload-fields">
          <label>
            <span>Grade (optional correction)</span>
            <input value={uploadGrade} onChange={event => setUploadGrade(event.target.value)} list="anu-grade-suggestions" placeholder="Auto-detect, e.g. Grade 7" aria-label="Grade correction for upload (optional)" />
          </label>
          <label>
            <span>Subject (optional correction)</span>
            <input value={uploadSubject} onChange={event => setUploadSubject(event.target.value)} list="anu-subject-suggestions" placeholder="Auto-detect, e.g. Biology" aria-label="Subject correction for upload (optional)" />
          </label>
          <label>
            <span>Term (optional correction)</span>
            <input value={uploadTerm} onChange={event => setUploadTerm(event.target.value)} list="anu-term-suggestions" placeholder="Auto-detect, e.g. Term 1" aria-label="Term correction for upload (optional)" />
          </label>
          <fieldset className="anu-mode-field">
            <legend>Serving mode for this upload</legend>
            <div className="anu-mode-toggle" role="group" aria-label="Serving mode for this upload">
              <button type="button" aria-pressed={uploadMode === "original"} className={uploadMode === "original" ? "anu-mode-on" : ""} onClick={() => setUploadMode("original")}>Unmodified-Original</button>
              <button type="button" aria-pressed={uploadMode === "modified"} className={uploadMode === "modified" ? "anu-mode-on" : ""} onClick={() => setUploadMode("modified")}>Modify</button>
            </div>
          </fieldset>
        </div>
        <datalist id="anu-grade-suggestions">{GRADE_SUGGESTIONS.map(grade => <option key={grade} value={grade} />)}</datalist>
        <datalist id="anu-subject-suggestions">{SUBJECT_SUGGESTIONS.map(subject => <option key={subject} value={subject} />)}</datalist>
        <datalist id="anu-term-suggestions">{TERM_SUGGESTIONS.map(term => <option key={term} value={term} />)}</datalist>

        <label className="anu-rights">
          <input
            type="checkbox"
            checked={rightsConfirmed}
            onChange={event => { setRightsConfirmed(event.target.checked); if (event.target.checked) setUploadError(""); }}
          />
          <span>
            <strong>I own / have rights to use this material</strong>
            <small>Required: only upload notes you wrote yourself or have permission to sell/share on BRITECH. Upload stays blocked until this is ticked.</small>
          </span>
        </label>

        {uploadError && <p className="anu-feedback anu-feedback-error" role="alert">{uploadError}</p>}
        {uploadSuccess && <p className="anu-feedback anu-feedback-success" role="status">{uploadSuccess}</p>}

        <div className="anu-upload-actions">
          <Button onClick={submitUpload} disabled={!canUpload}>
            <UploadCloud size={15} />
            {uploading ? "Uploading notes…" : pendingFiles.length > 1 ? `Upload ${pendingFiles.length} notes files` : "Upload notes"}
          </Button>
          {!rightsConfirmed && pendingFiles.length > 0 && (
            <span className="anu-blocked-note"><LockKeyhole size={13} /> Tick the rights confirmation above to enable upload.</span>
          )}
        </div>

        <div className="anu-filters">
          <label className="anu-search">
            <span>Search uploaded notes</span>
            <span className="anu-search-box">
              <Search size={15} aria-hidden="true" />
              <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Title, file, subject…" aria-label="Search uploaded notes" />
            </span>
          </label>
          <label>
            <span>Filter by grade</span>
            <select value={gradeFilter} onChange={event => setGradeFilter(event.target.value)} aria-label="Filter uploaded notes by grade">
              <option value="all">All grades</option>
              {gradeOptions.map(grade => <option key={grade} value={grade}>{grade}</option>)}
            </select>
          </label>
          <label>
            <span>Filter by subject</span>
            <select value={subjectFilter} onChange={event => setSubjectFilter(event.target.value)} aria-label="Filter uploaded notes by subject">
              <option value="all">All subjects</option>
              {subjectOptions.map(subject => <option key={subject} value={subject}>{subject}</option>)}
            </select>
          </label>
        </div>

        {listFeedback && <p className="anu-feedback anu-feedback-success" role="status">{listFeedback}</p>}
        {listError && <p className="anu-feedback anu-feedback-error" role="alert">{listError}</p>}

        {listQuery.isLoading ? (
          <p className="anu-empty">Loading uploaded notes…</p>
        ) : listQuery.error ? (
          <p className="anu-empty" role="alert">Unable to load uploaded notes: {errorMessage(listQuery.error, "check your admin session and try Refresh.")}</p>
        ) : filteredItems.length === 0 ? (
          <p className="anu-empty">{items.length ? "No uploaded notes match this search/filter." : "No notes uploaded yet. Drop your first ZIP, DOCX, PDF, TXT or Markdown file above."}</p>
        ) : (
          <ul className="anu-list" aria-label="Uploaded notes">
            {filteredItems.map(item => {
              const mode = normalizeMode(item.mode);
              const enabled = item.enabled !== false;
              const busy = busyId === String(item.id);
              const editing = editingId === String(item.id);
              return (
                <li key={String(item.id)} className={`anu-item${enabled ? "" : " anu-item-disabled"}`}>
                  <div className="anu-item-main">
                    <span className="anu-item-icon"><FileText size={18} aria-hidden="true" /></span>
                    <div className="anu-item-text">
                      <strong>{item.title}</strong>
                      <small>
                        {[item.grade, item.level, item.subject, item.term].filter(Boolean).join(" · ") || "Grade/subject not detected yet"}
                        {" · "}{item.fileName}{item.format ? ` · ${String(item.format).toUpperCase()}` : ""}
                      </small>
                      <small>
                        {Number(item.wordCount ?? 0).toLocaleString("en-KE")} words · Quality {formatQuality(item.qualityScore)}
                        {" · "}Uploaded {formatDate(item.createdAt)} · Updated {formatDate(item.updatedAt)}
                        {item.rightsConfirmed ? " · Rights confirmed" : ""}
                      </small>
                    </div>
                    <span className={`anu-badge ${enabled ? "anu-badge-on" : "anu-badge-off"}`}>{enabled ? "Enabled" : "Disabled"}</span>
                    <span className={`anu-badge ${mode === "modified" ? "anu-badge-modified" : "anu-badge-original"}`}>{mode === "modified" ? "Modified" : "Original"}</span>
                  </div>

                  {editing && (
                    <div className="anu-edit-grid">
                      <label><span>Title</span><input value={editDraft.title} onChange={event => setEditDraft(draft => ({ ...draft, title: event.target.value }))} aria-label={`Title for ${item.title}`} /></label>
                      <label><span>Grade</span><input value={editDraft.grade} onChange={event => setEditDraft(draft => ({ ...draft, grade: event.target.value }))} list="anu-grade-suggestions" aria-label={`Grade for ${item.title}`} /></label>
                      <label><span>Subject</span><input value={editDraft.subject} onChange={event => setEditDraft(draft => ({ ...draft, subject: event.target.value }))} list="anu-subject-suggestions" aria-label={`Subject for ${item.title}`} /></label>
                      <label><span>Term</span><input value={editDraft.term} onChange={event => setEditDraft(draft => ({ ...draft, term: event.target.value }))} list="anu-term-suggestions" aria-label={`Term for ${item.title}`} /></label>
                      <div className="anu-edit-actions">
                        <Button size="sm" onClick={() => void saveEdit(item)} disabled={busy}><Save size={14} /> {busy ? "Saving…" : "Save corrections"}</Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)} disabled={busy}>Cancel</Button>
                      </div>
                    </div>
                  )}

                  <div className="anu-item-actions">
                    <div className="anu-mode-toggle" role="group" aria-label={`Serving mode for ${item.title}`}>
                      <button
                        type="button"
                        aria-pressed={mode === "original"}
                        className={mode === "original" ? "anu-mode-on" : ""}
                        disabled={busy || mode === "original"}
                        onClick={() => void applyUpdate(item, { mode: "original" }, `“${item.title}” now serves the Unmodified-Original version.`)}
                      >
                        Unmodified-Original
                      </button>
                      <button
                        type="button"
                        aria-pressed={mode === "modified"}
                        className={mode === "modified" ? "anu-mode-on" : ""}
                        disabled={busy || mode === "modified"}
                        onClick={() => void applyUpdate(item, { mode: "modified" }, `“${item.title}” now serves the Modified version.`)}
                      >
                        Modify
                      </button>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setPreviewTarget({ id: item.id, mode, title: item.title })}>
                      <Eye size={14} /> Preview
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => (editing ? setEditingId(null) : startEdit(item))} aria-expanded={editing}>
                      <Pencil size={14} /> {editing ? "Close edit" : "Edit details"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void applyUpdate(item, { enabled: !enabled }, enabled ? `“${item.title}” disabled — teachers no longer see it.` : `“${item.title}” enabled for teachers.`)}
                    >
                      {enabled ? "Disable" : "Enable"}
                    </Button>
                    <Button size="sm" variant="outline" className="anu-delete" disabled={busy} onClick={() => void deleteItem(item)} aria-label={`Delete ${item.title}`}>
                      <Trash2 size={14} /> Delete
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="anu-note">Original serves your file exactly as uploaded. Modify serves the BRITECH-enhanced version. Disabled notes stay stored here but are hidden from teachers.</p>
      </section>

      <section className="admin-card anu-card anu-settings-card" aria-labelledby="anu-settings-heading">
        <div className="admin-card-heading">
          <span>
            <Eye size={17} />
            <strong id="anu-settings-heading">Notes preview settings</strong>
            <small>How much of an uploaded note teachers can read free before the lock message and payment.</small>
          </span>
          <Button size="sm" onClick={() => void saveSettings()} disabled={updateSettingsMutation.isPending || settingsQuery.isLoading}>
            <Save size={14} /> {updateSettingsMutation.isPending ? "Saving…" : "Save preview settings"}
          </Button>
        </div>

        {settingsQuery.error && !settingsDirty && (
          <p className="anu-feedback anu-feedback-error" role="alert">Unable to load saved preview settings ({errorMessage(settingsQuery.error, "server error")}). Showing defaults — saving will store them.</p>
        )}

        <div className="anu-settings-grid">
          <div className="anu-setting">
            <label htmlFor="anu-preview-percent-range">
              <span>Free preview percentage</span>
              <strong>{settings.previewPercent}%</strong>
            </label>
            <div className="anu-percent-row">
              <input
                id="anu-preview-percent-range"
                type="range"
                min={0}
                max={100}
                step={1}
                value={settings.previewPercent}
                aria-label="Free preview percentage slider"
                onChange={event => updateSetting("previewPercent", Number(event.target.value))}
              />
              <span className="anu-percent-number">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={settings.previewPercent}
                  aria-label="Free preview percentage number"
                  onChange={event => updateSetting("previewPercent", Math.min(100, Math.max(0, Number(event.target.value) || 0)))}
                />
                %
              </span>
            </div>
            <div className="anu-preview-bar" aria-hidden="true">
              <span style={{ width: `${settings.previewPercent}%` }} />
            </div>
            <small>Default 75%. Teachers read the first {settings.previewPercent}% free; the rest stays locked until payment.</small>
          </div>

          <label className="anu-setting">
            <span>Lock message shown where the preview ends</span>
            <textarea
              value={settings.lockMessage}
              rows={3}
              maxLength={500}
              aria-label="Lock message shown where the preview ends"
              placeholder="Preview ends here. Pay to unlock the full notes and download."
              onChange={event => updateSetting("lockMessage", event.target.value)}
            />
          </label>

          <label className="anu-setting anu-toggle-setting">
            <input
              type="checkbox"
              checked={settings.adminFullPreview}
              onChange={event => updateSetting("adminFullPreview", event.target.checked)}
            />
            <span>
              <strong>Admin full preview</strong>
              <small>When on, you always preview 100% of uploaded notes here, regardless of the teacher preview percentage.</small>
            </span>
          </label>

          <label className="anu-setting">
            <span>Default mode for new uploads</span>
            <select
              value={settings.defaultNotesMode}
              aria-label="Default mode for new uploads"
              onChange={event => { const mode = normalizeMode(event.target.value); updateSetting("defaultNotesMode", mode); setUploadMode(mode); }}
            >
              <option value="original">Unmodified-Original</option>
              <option value="modified">Modified</option>
            </select>
            <small>Pre-selected in the upload form above; you can still change it per upload or per note.</small>
          </label>
        </div>

        {settingsError && <p className="anu-feedback anu-feedback-error" role="alert">{settingsError}</p>}
        {settingsFeedback && <p className="anu-feedback anu-feedback-success" role="status">{settingsFeedback}</p>}
        {settingsDirty && !settingsFeedback && <p className="anu-note" role="status">Unsaved preview-setting changes — click “Save preview settings” to apply them for teachers.</p>}
      </section>

      <section className="admin-card anu-card anu-features-card" aria-labelledby="anu-features-heading">
        <div className="admin-card-heading">
          <span>
            <Sparkles size={17} />
            <strong id="anu-features-heading">What&apos;s new</strong>
            <small>{featuresQuery.isLoading ? "Loading the latest BRITECH improvements…" : `${features.length} improvement${features.length === 1 ? "" : "s"} in this release${featuresAreFallback ? " (summary — full list loads from the server)" : ""}.`}</small>
          </span>
          <span className="anu-badge anu-badge-modified"><BookOpenCheck size={13} /> {features.length} new</span>
        </div>
        {featuresQuery.isLoading ? (
          <p className="anu-empty">Loading what&apos;s new…</p>
        ) : (
          <ol className="anu-features">
            {features.map((feature, index) => (
              <li key={`${index}-${feature}`}>
                <span className="anu-feature-number" aria-hidden="true">{index + 1}</span>
                <span>{feature}</span>
              </li>
            ))}
          </ol>
        )}
        {featuresAreFallback && !featuresQuery.isLoading && (
          <p className="anu-note">Showing the release summary. The full list of 50 improvements appears here automatically once the server provides it.</p>
        )}
      </section>

      {previewTarget && (
        <div className="anu-modal-backdrop" role="presentation" onClick={() => setPreviewTarget(null)}>
          <div
            className="anu-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Preview of ${previewData?.title ?? previewTarget.title}`}
            onClick={event => event.stopPropagation()}
          >
            <div className="anu-modal-heading">
              <span>
                <strong>{previewData?.title ?? previewTarget.title}</strong>
                <small>
                  {[previewData?.grade, previewData?.subject, previewData?.term].filter(Boolean).join(" · ") || "Uploaded notes"}
                  {" · "}{normalizeMode(previewData?.mode ?? previewTarget.mode) === "modified" ? "Modified" : "Unmodified-Original"} version
                  {settings.adminFullPreview ? " · Admin full preview (100%)" : ""}
                </small>
              </span>
              <div className="anu-modal-actions">
                <div className="anu-mode-toggle" role="group" aria-label="Preview version">
                  <button
                    type="button"
                    aria-pressed={previewTarget.mode === "original"}
                    className={previewTarget.mode === "original" ? "anu-mode-on" : ""}
                    onClick={() => setPreviewTarget(target => (target ? { ...target, mode: "original" } : target))}
                  >
                    Unmodified-Original
                  </button>
                  <button
                    type="button"
                    aria-pressed={previewTarget.mode === "modified"}
                    className={previewTarget.mode === "modified" ? "anu-mode-on" : ""}
                    onClick={() => setPreviewTarget(target => (target ? { ...target, mode: "modified" } : target))}
                  >
                    Modify
                  </button>
                </div>
                <button type="button" className="anu-modal-close" aria-label="Close preview" onClick={() => setPreviewTarget(null)}>
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="anu-modal-body">
              {previewQuery.isLoading || previewQuery.isFetching ? (
                <p className="anu-empty">Loading {previewTarget.mode === "modified" ? "Modified" : "Original"} preview…</p>
              ) : previewQuery.error ? (
                <p className="anu-feedback anu-feedback-error" role="alert">Unable to load this preview: {errorMessage(previewQuery.error, "please retry.")}</p>
              ) : previewData?.content?.trim() ? (
                <div className="anu-preview-content">{renderPreviewContent(previewData.content)}</div>
              ) : (
                <p className="anu-empty">This note has no readable preview content yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
