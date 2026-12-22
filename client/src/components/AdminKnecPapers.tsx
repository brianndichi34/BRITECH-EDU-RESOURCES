import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { KNEC_PAPER_LEVELS } from "@shared/knecPastPapers";

const emptyForm = { title: "", level: "KPSEA Grade 6" as (typeof KNEC_PAPER_LEVELS)[number], year: "", subject: "", sourceName: "", sourceUrl: "", markingSchemeUrl: "", access: "Free at source" };

export default function AdminKnecPapers() {
  const utils = trpc.useUtils();
  const listQuery = trpc.knecPapers.adminList.useQuery();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [rights, setRights] = useState(false);
  const [uploadMeta, setUploadMeta] = useState({ title: "", level: "KJSEA Grade 9" as (typeof KNEC_PAPER_LEVELS)[number], year: "", subject: "", mode: "original" as "original" | "modified" });
  const [preview, setPreview] = useState<{ title: string; content: string; mode: string } | null>(null);
  const [message, setMessage] = useState("");
  const refresh = () => utils.knecPapers.adminList.invalidate();
  const onError = (error: { message: string }) => setMessage(error.message);
  const addLink = trpc.knecPapers.addLink.useMutation({ onSuccess: () => { setMessage("Paper link added."); setForm(emptyForm); refresh(); }, onError });
  const update = trpc.knecPapers.update.useMutation({ onSuccess: () => { setMessage("Paper updated."); setEditingId(null); setForm(emptyForm); refresh(); }, onError });
  const remove = trpc.knecPapers.remove.useMutation({ onSuccess: () => { setMessage("Paper deleted."); refresh(); }, onError });
  const upload = trpc.knecPapers.upload.useMutation({ onSuccess: () => { setMessage("Real paper uploaded (rights confirmed). Teachers preview 75%, full after payment / admin-free."); refresh(); }, onError });
  const previewPaper = async (id: number, mode: "original" | "modified") => { try { const data = await utils.knecPapers.preview.fetch({ id, mode }); setPreview({ title: data.title, content: data.content || `External paper — open the free source: ${data.sourceUrl}`, mode: data.mode }); } catch (error) { onError(error as { message: string }); } };

  const submitLink = () => {
    const payload = { ...form, markingSchemeUrl: form.markingSchemeUrl || undefined };
    if (editingId) update.mutate({ id: editingId, ...payload });
    else addLink.mutate(payload);
  };
  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!rights) { setMessage("Tick the rights confirmation first: I own / have rights to use this material."); return; }
    const buffer = await file.arrayBuffer();
    let binary = "";
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    upload.mutate({
      fileName: file.name, mimeType: file.type, dataBase64: btoa(binary), sizeBytes: file.size,
      rightsConfirmed: true, title: uploadMeta.title || file.name.replace(/\.[^.]+$/, ""),
      level: uploadMeta.level, year: uploadMeta.year, subject: uploadMeta.subject, mode: uploadMeta.mode,
    });
  };

  return (
    <section className="admin-card admin-knec-papers" aria-label="Real KNEC past papers admin">
      <div className="admin-card-heading"><span><strong>Real KNEC Past Papers</strong><small>Add free paper links or upload real papers you have rights to. External papers link out free at source; uploaded papers preview 75%, full after payment or admin-free.</small></span></div>
      {message && <p role="status">{message}</p>}

      <h3>{editingId ? "Edit paper link" : "Add paper link"}</h3>
      <div className="admin-knec-form">
        <label>Title<input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="KPSEA 2024 Mathematics past paper" /></label>
        <label>Level<select value={form.level} onChange={e => setForm({ ...form, level: e.target.value as typeof form.level })}>{KNEC_PAPER_LEVELS.map(l => <option key={l}>{l}</option>)}</select></label>
        <label>Year<input value={form.year} onChange={e => setForm({ ...form, year: e.target.value })} placeholder="2024" /></label>
        <label>Subject<input value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} placeholder="Mathematics" /></label>
        <label>Source name<input value={form.sourceName} onChange={e => setForm({ ...form, sourceName: e.target.value })} placeholder="ReviseKenya" /></label>
        <label>Source link<input value={form.sourceUrl} onChange={e => setForm({ ...form, sourceUrl: e.target.value })} placeholder="https://…" /></label>
        <label>Marking scheme link (optional)<input value={form.markingSchemeUrl} onChange={e => setForm({ ...form, markingSchemeUrl: e.target.value })} placeholder="https://…" /></label>
        <label>Access<input value={form.access} onChange={e => setForm({ ...form, access: e.target.value })} /></label>
        <button type="button" onClick={submitLink} disabled={addLink.isPending || update.isPending}>{editingId ? "Save changes" : "Add paper link"}</button>
        {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }}>Cancel edit</button>}
      </div>

      <h3>Upload real paper (ZIP, Word, PDF, TXT, MD)</h3>
      <div className="admin-knec-form">
        <label>Title<input value={uploadMeta.title} onChange={e => setUploadMeta({ ...uploadMeta, title: e.target.value })} /></label>
        <label>Level<select value={uploadMeta.level} onChange={e => setUploadMeta({ ...uploadMeta, level: e.target.value as typeof uploadMeta.level })}>{KNEC_PAPER_LEVELS.map(l => <option key={l}>{l}</option>)}</select></label>
        <label>Year<input value={uploadMeta.year} onChange={e => setUploadMeta({ ...uploadMeta, year: e.target.value })} placeholder="2025" /></label>
        <label>Subject<input value={uploadMeta.subject} onChange={e => setUploadMeta({ ...uploadMeta, subject: e.target.value })} /></label>
        <label>Mode<select value={uploadMeta.mode} onChange={e => setUploadMeta({ ...uploadMeta, mode: e.target.value as "original" | "modified" })}><option value="original">Unmodified-Original</option><option value="modified">Modify (BRITECH formatting)</option></select></label>
        <label><input type="checkbox" checked={rights} onChange={e => setRights(e.target.checked)} /> I own / have rights to use this material</label>
        <label>Paper file<input type="file" accept=".zip,.docx,.pdf,.txt,.md,.csv" disabled={!rights || upload.isPending} onChange={e => void handleFile(e.target.files?.[0])} /></label>
      </div>

      <h3>Admin-added papers ({listQuery.data?.length ?? 0})</h3>
      <div className="recent-list">
        {(listQuery.data ?? []).map((paper: any) => (
          <div className="recent-empty" key={paper.id}>
            <span><strong>{paper.title}</strong><small>{paper.level} · {paper.year} · {paper.subject} · {paper.kind} · {paper.enabled ? "Enabled" : "Disabled"}{paper.fileName ? ` · ${paper.fileName}` : ""}</small></span>
            <button type="button" onClick={() => void previewPaper(paper.adminId, paper.mode ?? "original")}>Preview</button>
            {paper.kind === "admin-upload" && <>
              <button type="button" onClick={() => update.mutate({ id: paper.adminId, mode: "modified" })}>Modify</button>
              <button type="button" onClick={() => update.mutate({ id: paper.adminId, mode: "original" })}>Unmodified-Original</button>
            </>}
            <button type="button" onClick={() => { setEditingId(paper.adminId); setForm({ title: paper.title, level: paper.level, year: paper.year, subject: paper.subject, sourceName: paper.sourceName, sourceUrl: paper.sourceUrl, markingSchemeUrl: paper.markingSchemeUrl ?? "", access: paper.access }); }}>Edit</button>
            <button type="button" onClick={() => update.mutate({ id: paper.adminId, enabled: !paper.enabled })}>{paper.enabled ? "Disable" : "Enable"}</button>
            <button type="button" onClick={() => { if (window.confirm(`Delete ${paper.title}?`)) remove.mutate({ id: paper.adminId }); }}>Delete</button>
          </div>
        ))}
        {listQuery.data?.length === 0 && <p>No admin-added papers yet. Verified free sources already show to teachers.</p>}
      </div>
      {preview && (
        <div className="admin-knec-preview" role="dialog" aria-label={`Preview ${preview.title}`}>
          <strong>{preview.title} — {preview.mode}</strong>
          <div>
            <button type="button" onClick={() => setPreview(null)}>Close preview</button>
          </div>
          <pre>{preview.content.slice(0, 20000)}</pre>
        </div>
      )}
    </section>
  );
}
