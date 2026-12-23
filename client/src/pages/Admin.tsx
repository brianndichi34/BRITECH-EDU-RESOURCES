import { Button } from "@/components/ui/button";
import { GENERATION_MODES, generationModeLabel } from "@shared/aiPolish";
import { EmailLoginDialog } from "@/components/EmailLoginDialog";
import { BrandLogo } from "@/components/BrandLogo";
import AdminNotesUpload from "@/components/AdminNotesUpload";
import AdminKnecPapers from "@/components/AdminKnecPapers";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  BarChart3,
  CreditCard,
  Download,
  FileText,
  LockKeyhole,
  ImagePlus,
  Images,
  Save,
  Settings2,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { DASHBOARD_CARD_THEMES, dashboardCardAnimationDuration, dashboardCardContainerClass, normalizeDashboardCardSettings, type DashboardCardSettings } from "@shared/dashboardCards";

const resources = [
  "Schemes of Work",
  "Lesson Plans",
  "Lesson Notes",
  "Records of Work",
  "Assessment Tools",
  "CATs",
  "CATs & Exams",
  "Marking Schemes",
  "KNEC Past Paper Practice",
  "Question Banks",
  "Assessment Rubrics", "Learner Progress Reports", "Individual Support Plans", "Remedial Teaching Plans", "Enrichment Activities", "Practical Activity Guides", "Project-Based Learning Guides", "CBE Assessment Records", "Teacher PD Plans", "Departmental Work Plans", "Termly Teaching Reports", "Annual Teaching Plans", "Timetables", "Homework & Revision", "Resource Lists", "Intervention Reports", "Co-curricular Plans", "Attendance Registers", "Reflection Journals", "Observation Forms", "Classroom Observation Reports", "Teacher Professional Portfolio",
];
type AdminPaymentRow = { id: number; createdAt: string | Date; senderName?: string | null; senderEmail?: string | null; accountPhone?: string | null; phoneNumber?: string | null; documentTitle?: string | null; documentType?: string | null; level?: string | null; grade?: string | null; subject?: string | null; pathway?: string | null; amountKes: string | number; status: string; mpesaReceipt?: string | null; checkoutRequestId?: string | null; merchantReference?: string | null; userId?: number | null; verifiedAt?: string | Date | null; receiptEmailSentAt?: string | Date | null; documentEmailSentAt?: string | Date | null; emailDeliveryError?: string | null };
type AdminTestPaymentRow = { id: number; createdAt: string | Date; initiatedByName?: string | null; initiatedByEmail?: string | null; phoneNumber?: string | null; amountKes: string | number; status: string; mpesaReceipt?: string | null; resultDescription?: string | null };
type AdminAccountRow = { id: number; name?: string | null; email?: string | null; phone?: string | null; role: string; loginMethod?: string | null; createdAt?: string | Date | null; lastSignedIn?: string | Date | null; mustChangePassword?: boolean };
type AuthAppearance = { tabMode: "specific" | "rainbow" | "gradual" | "random"; teacherColor: string; adminColor: string; registerColor: string; signInColor: string; resetColor: string; backgroundMode: "gradient" | "solid" | "rainbow"; backgroundColor: string; backgroundAccent: string; cardColor: string; };
const defaultAppearance: AuthAppearance = { tabMode: "specific", teacherColor: "#dc2626", adminColor: "#7c3aed", registerColor: "#059669", signInColor: "#2563eb", resetColor: "#d97706", backgroundMode: "gradient", backgroundColor: "#102d52", backgroundAccent: "#e11d48", cardColor: "#ffffff" };

export default function Admin() {
  const { user, loading, logout } = useAuth();
  const [activeResources, setActiveResources] = useState<string[]>([...resources]);
  const [prices, setPrices] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(
        localStorage.getItem("britech-admin-prices") || "{}"
      ) as Record<string, string>;
    } catch {
      return {};
    }
  });
  const [saved, setSaved] = useState(false);
  const [pricingTab, setPricingTab] = useState<"individual" | "bulk">("individual");
  const [selectedResources, setSelectedResources] = useState<string[]>(resources);
  const [bulkPrice, setBulkPrice] = useState("2");
  const [settingsError, setSettingsError] = useState("");
  const [loginOpen, setLoginOpen] = useState(true);
  const [adminFreeDownload, setAdminFreeDownload] = useState<boolean>(() => { try { return localStorage.getItem("britech-admin-free-download") === "on"; } catch { return false; } });
  const [logCategory, setLogCategory] = useState("all");
  const [paymentSearch, setPaymentSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");
  const isAdmin = user?.role === "admin";
  const [appearance, setAppearance] = useState<AuthAppearance>(defaultAppearance);
  const appearanceQuery = trpc.appearance.get.useQuery(undefined, { enabled: isAdmin });
  const appearanceUpdate = trpc.appearance.update.useMutation({ onSuccess: () => { setSaved(true); appearanceQuery.refetch(); } });
  const [dashboardCards, setDashboardCards] = useState<DashboardCardSettings>(() => normalizeDashboardCardSettings(null));
  const dashboardCardsQuery = trpc.appearance.dashboardCards.useQuery(undefined, { enabled: isAdmin });
  const dashboardCardsUpdate = trpc.appearance.updateDashboardCards.useMutation({ onSuccess: data => { setSaved(true); setDashboardCards(normalizeDashboardCardSettings(data)); dashboardCardsQuery.refetch(); } });
  useEffect(() => { if (dashboardCardsQuery.data) setDashboardCards(normalizeDashboardCardSettings(dashboardCardsQuery.data)); }, [dashboardCardsQuery.data]);
  const purchaseEmailQuery = trpc.administration.purchaseEmailPreferences.useQuery(undefined, { enabled: isAdmin });
  const [autoSendDocument, setAutoSendDocument] = useState(false);
  const updatePurchaseEmail = trpc.administration.updatePurchaseEmailPreferences.useMutation({
    onSuccess: () => { setSaved(true); purchaseEmailQuery.refetch(); },
  });
  useEffect(() => { if (purchaseEmailQuery.data) setAutoSendDocument(purchaseEmailQuery.data.autoSendDocument); }, [purchaseEmailQuery.data]);

  useEffect(() => { if (appearanceQuery.data) setAppearance({ ...defaultAppearance, ...(appearanceQuery.data as Partial<AuthAppearance>) }); }, [appearanceQuery.data]);
  const diagnostics = trpc.diagnostics.list.useQuery({ limit: 100, category: logCategory }, { enabled: isAdmin, refetchInterval: 15000 });
  const clearDiagnostics = trpc.diagnostics.clear.useMutation({ onSuccess: () => diagnostics.refetch() });
  const accountsQuery = trpc.administration.users.useQuery(undefined, { enabled: isAdmin, refetchInterval: 30000 });
  const paymentSummary = trpc.payments.adminSummary.useQuery(undefined, { enabled: isAdmin, refetchInterval: 10000 });
  const pricingList = trpc.payments.listPrices.useQuery(undefined, { enabled: isAdmin });
  const paymentConfiguration = trpc.payments.configuration.useQuery(undefined, { enabled: isAdmin });
  const testPaymentSummary = trpc.payments.testSummary.useQuery(undefined, { enabled: isAdmin, refetchInterval: 10000 });
  const [testAmount, setTestAmount] = useState("1");
  const [testPhone, setTestPhone] = useState("");
  const [testPaymentId, setTestPaymentId] = useState<number | null>(null);
  const testPaymentStatus = trpc.payments.testStatus.useQuery({ testId: testPaymentId ?? 0 }, { enabled: isAdmin && testPaymentId !== null, refetchInterval: 3000 });
  const providerStatus = trpc.generation.providerStatus.useQuery(undefined, { enabled: isAdmin, refetchInterval: 30000 });
  const aiSettingsQuery = trpc.generation.aiSettings.useQuery(undefined, { enabled: isAdmin });
  const updateAiSettings = trpc.generation.updateAiSettings.useMutation({ onSuccess: () => { setSaved(true); aiSettingsQuery.refetch(); providerStatus.refetch(); } });
  const [aiPolish, setAiPolish] = useState<any>({ polishEnabled: true, polishProvider: "auto", fallbackEnabled: true, polishMode: "all", generationMode: "default", concurrencyCap: 11, parallelTimeoutMs: 25000 });
  useEffect(() => { if (aiSettingsQuery.data) setAiPolish(aiSettingsQuery.data); }, [aiSettingsQuery.data]);
  const mediaLibrary = trpc.media.list.useQuery(undefined, { enabled: isAdmin, refetchInterval: 60000 });
  const uploadMedia = trpc.media.upload.useMutation({ onSuccess: () => { mediaLibrary.refetch(); setSelectedPhoto(null); } });
  const [mediaCategory, setMediaCategory] = useState<"branding" | "gallery" | "teaching">("branding");
  const [mediaTitle, setMediaTitle] = useState("");
  const [mediaAltText, setMediaAltText] = useState("");
  const [selectedPhoto, setSelectedPhoto] = useState<{ name: string; mimeType: "image/jpeg" | "image/png" | "image/webp" | "image/gif"; dataBase64: string; sizeBytes: number; previewUrl: string } | null>(null);
  const [mediaError, setMediaError] = useState("");
  const [mediaFilter, setMediaFilter] = useState("all");
  const handlePhotoSelect = (file?: File) => {
    setMediaError(""); setSelectedPhoto(null);
    if (!file) return;
    if (!["image/jpeg","image/png","image/webp","image/gif"].includes(file.type)) { setMediaError("Choose a JPG, PNG, WebP or GIF image."); return; }
    if (file.size > 4 * 1024 * 1024) { setMediaError("Image is too large. Maximum upload size is 4 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const dataBase64 = result.split(",")[1] || "";
      if (!dataBase64) { setMediaError("Unable to read this image. Please try again."); return; }
      setSelectedPhoto({ name: file.name, mimeType: file.type as "image/jpeg" | "image/png" | "image/webp" | "image/gif", dataBase64, sizeBytes: file.size, previewUrl: result });
      if (!mediaTitle.trim()) setMediaTitle(file.name.replace(/\\.[^.]+$/, "").replace(/[-_]+/g, " "));
    };
    reader.onerror = () => setMediaError("Unable to read this image. Please try another file.");
    reader.readAsDataURL(file);
  };
  const submitMediaUpload = () => {
    if (!selectedPhoto || !mediaTitle.trim()) { setMediaError("Select an image and enter a title first."); return; }
    setMediaError("");
    uploadMedia.mutate({ title: mediaTitle.trim(), category: mediaCategory, altText: mediaAltText.trim(), mimeType: selectedPhoto.mimeType, dataBase64: selectedPhoto.dataBase64, sizeBytes: selectedPhoto.sizeBytes });
  };
  const updatePrice = trpc.payments.updatePrice.useMutation({ onSuccess: () => setSaved(true) });
  const testPayment = trpc.payments.testInitiate.useMutation({
    onSuccess: result => {
      setTestPaymentId(result.id);
      testPaymentSummary.refetch();
    },
  });
  const activeCount = resources.length;
  useEffect(() => {
    if (!pricingList.data) return;
    setPrices(current => ({ ...current, ...Object.fromEntries(pricingList.data.map(item => [item.documentType, String(item.amountKes)])) }));
    setActiveResources(current => [...new Set([...current.filter(name => !pricingList.data.some(item => item.documentType === name)), ...pricingList.data.filter(item => item.isActive).map(item => item.documentType)])]);
  }, [pricingList.data]);
  const saveSettings = async () => {
    setSettingsError(""); setSaved(false);
    const entries = resources.map(resource => ({ documentType: resource, amountKes: prices[resource] || "2", isActive: activeResources.includes(resource) }));
    const invalid = entries.find(item => !/^\d+$/.test(item.amountKes) || !Number.isSafeInteger(Number(item.amountKes)) || Number(item.amountKes) < 1);
    if (invalid) { setSettingsError(`Enter a whole-number price of at least KSh 1 for ${invalid.documentType}. M-Pesa STK Push accepts whole shillings.`); return; }
    try {
      await Promise.all(entries.map(item => updatePrice.mutateAsync(item)));
      try { localStorage.setItem("britech-admin-prices", JSON.stringify(prices)); } catch { /* Server-side prices remain saved if browser storage is unavailable. */ }
      setSaved(true);
    } catch (error) { setSettingsError(error instanceof Error ? error.message : "Unable to save all prices. Please retry."); }
  };
  const handleAdminLogout = async () => { await logout(); window.location.href = "/"; };
  const updateAppearance = (key: keyof AuthAppearance, value: string) => { setSaved(false); setAppearance(current => ({ ...current, [key]: value })); };
  const saveAppearance = () => appearanceUpdate.mutate(appearance);
  const paymentRows = (paymentSummary.data?.payments ?? []) as AdminPaymentRow[];
  const testPaymentRows = (testPaymentSummary.data ?? []) as AdminTestPaymentRow[];
  const accountRows = (accountsQuery.data ?? []) as AdminAccountRow[];
  const filteredPaymentRows = paymentRows.filter(payment => {
    const matchesStatus = paymentStatusFilter === "all" || payment.status === paymentStatusFilter;
    const haystack = [payment.senderName, payment.senderEmail, payment.accountPhone, payment.phoneNumber, payment.documentTitle, payment.documentType, payment.subject, payment.grade, payment.mpesaReceipt, payment.checkoutRequestId, payment.merchantReference, payment.id].join(" ").toLowerCase();
    return matchesStatus && haystack.includes(paymentSearch.trim().toLowerCase());
  });
  const exportPaymentsCsv = () => {
    const cell = (value: unknown) => {
      let text = String(value ?? "");
      if (/^[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const headers = ["Payment ID","Created at (EAT)","Sender name","Sender email","Account phone","M-Pesa payer phone","Document","Level","Grade","Subject","Pathway","Amount KES","Status","M-Pesa receipt","Checkout reference","Verified at (EAT)"];
    const rows = filteredPaymentRows.map(payment => [payment.id,new Date(payment.createdAt).toLocaleString("en-KE",{timeZone:"Africa/Nairobi"}),payment.senderName,payment.senderEmail,payment.accountPhone,payment.phoneNumber,payment.documentTitle || payment.documentType,payment.level,payment.grade,payment.subject,payment.pathway,payment.amountKes,payment.status,payment.mpesaReceipt,payment.checkoutRequestId || payment.merchantReference,payment.verifiedAt ? new Date(payment.verifiedAt).toLocaleString("en-KE",{timeZone:"Africa/Nairobi"}) : ""]);
    const csv = [headers,...rows].map(row => row.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
    const link = document.createElement("a"); link.href = url; link.download = "britech-payment-report-" + new Date().toISOString().slice(0,10) + ".csv"; link.click(); URL.revokeObjectURL(url);
  };
  const startLivePaymentTest = () => {
    if (!/^[1-9]\d*$/.test(testAmount) || !Number.isSafeInteger(Number(testAmount))) {
      testPayment.reset();
      return;
    }
    if (!testPhone.trim()) {
      testPayment.reset();
      return;
    }
    const isSandbox = paymentConfiguration.data?.environment === "sandbox";
    const warning = isSandbox
      ? "This will send a Daraja SANDBOX STK Push. It will not charge real money."
      : "WARNING: Daraja is configured for PRODUCTION. This sends a REAL STK Push and can charge the phone number entered. Continue only if you have permission to make this payment.";
    if (window.confirm(`${warning}\\n\\nAmount: KSh ${Number(testAmount).toLocaleString("en-KE")}\\nPhone: ${testPhone}\\n\\nSend STK Push now?`)) {
      setTestPaymentId(null);
      testPayment.mutate({ amountKes: testAmount, phoneNumber: testPhone.trim() });
    }
  };

  if (loading)
    return (
      <div className="admin-shell">
        <div className="admin-loading">Checking administrator access…</div>
      </div>
    );
  if (!user)
    return (
      <div className="admin-shell">
        <EmailLoginDialog open={loginOpen} onClose={() => setLoginOpen(false)} defaultRole="admin" />
        <div className="admin-gate">
          <LockKeyhole size={28} />
          <h1>Administrator sign-in required</h1>
          <p>
            Use the connected teacher account with administrator access to
            manage BRITECH resources.
          </p>
          <Button onClick={() => setLoginOpen(true)}>Sign in</Button>
        </div>
      </div>
    );
  if (!isAdmin)
    return (
      <div className="admin-shell">
        <div className="admin-gate">
          <ShieldAlert size={28} />
          <h1>Administrator access required</h1>
          <p>
            This area is separate from the teacher workspace. Your account does
            not have the administrator role.
          </p>
          <Button
            variant="outline"
            onClick={() => (window.location.href = "/")}
          >
            Back to teacher workspace
          </Button>
        </div>
      </div>
    );

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-brand-heading">
          <BrandLogo />
          <div><span className="admin-kicker">BRITECH CONTROL CENTRE</span>
          <h1>Administrator dashboard</h1></div>
        </div>
        <div className="admin-user">
          <span>{user.name || "Administrator"}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => (window.location.href = "/")}
          >
            Teacher workspace
          </Button>
          <Button variant="outline" size="sm" onClick={handleAdminLogout}>Log out</Button>
        </div>
      </header>
      <main className="admin-main">
        <div className="admin-stats">
          <div>
            <FileText size={18} />
            <span>
              <small>ACTIVE RESOURCES</small>
              <strong>{activeCount}</strong>
            </span>
          </div>
          <div>
            <Users size={18} />
            <span>
              <small>ACCOUNT ACCESS</small>
              <strong>Teacher + admin roles</strong>
            </span>
          </div>
          <div>
            <CreditCard size={18} />
            <span>
              <small>PAYMENTS</small>
              <strong>Verification required</strong>
            </span>
          </div>
          <div>
            <BarChart3 size={18} />
            <span>
              <small>AI PROVIDERS</small>
              <strong>{providerStatus.data?.configuredCount ?? 0} / {providerStatus.data?.totalProviders ?? 11} configured</strong>
            </span>
          </div>
        </div>
        <AdminNotesUpload />
        <AdminKnecPapers />
        <section className="admin-card admin-log-card">
          <div className="admin-card-heading">
            <span>
              <ShieldAlert size={17} />
              <strong>Error &amp; activity monitor</strong>
              <small>Recent authentication, email, AI, payment and API failures. Refreshes every 15 seconds.</small>
            </span>
            <div className="admin-log-actions">
              <select aria-label="Filter logs" value={logCategory} onChange={event => setLogCategory(event.target.value)}>
                <option value="all">All events</option>
                <option value="auth">Login / registration</option>
                <option value="email">Email / password reset</option>
                <option value="ai">AI generation</option>
                <option value="payment">Payments</option>
                <option value="api">API</option>
                <option value="system">System</option>
              </select>
              <Button size="sm" variant="outline" onClick={() => diagnostics.refetch()}>Refresh</Button>
              <Button size="sm" variant="outline" disabled={clearDiagnostics.isPending || !diagnostics.data?.events.length} onClick={() => { if (window.confirm("Clear the visible runtime diagnostic events?")) clearDiagnostics.mutate(); }}>Clear</Button>
            </div>
          </div>
          <div className="admin-log-summary">
            <span><b>{diagnostics.data?.events.filter(event => event.level === "error").length ?? 0}</b> errors</span>
            <span><b>{diagnostics.data?.events.filter(event => event.level === "warning").length ?? 0}</b> warnings</span>
            <span><b>{diagnostics.data?.events.length ?? 0}</b> recent events</span>
            <span>{diagnostics.isFetching ? "Updating…" : "Live monitor"}</span>
          </div>
          {diagnostics.isLoading ? <p className="admin-log-empty">Loading diagnostics…</p> : diagnostics.error ? <p className="admin-log-empty">Unable to load diagnostics. Check administrator session and server logs.</p> : diagnostics.data?.events.length ? (
            <div className="admin-log-table-wrap">
              <table className="admin-log-table">
                <thead><tr><th>Time</th><th>Level</th><th>Area</th><th>Event / exact detail</th><th>HTTP</th></tr></thead>
                <tbody>{diagnostics.data.events.map(event => <tr key={event.id}>
                  <td>{new Date(event.time).toLocaleString()}</td>
                  <td><b className={`log-level log-${event.level}`}>{event.level.toUpperCase()}</b></td>
                  <td>{event.category}</td>
                  <td><strong>{event.event}</strong><small>{event.message}{event.code ? ` · ${event.code}` : ""}{event.path ? ` · ${event.path}` : ""}</small></td>
                  <td>{event.status ?? "—"}</td>
                </tr>)}</tbody>
              </table>
            </div>
          ) : <p className="admin-log-empty">No errors or events recorded on this running server instance.</p>}
          <p className="admin-log-footnote">{diagnostics.data?.note ?? "Diagnostics are stored in runtime memory. Vercel serverless restarts can clear this list. Payment prompts and callbacks will appear here when those endpoints are implemented and instrumented."}</p>
        </section>
        <section className="admin-card admin-media-card">
          <div className="admin-card-heading"><span><Images size={18}/><strong>Photo &amp; media manager</strong><small>Upload and organise images for website branding, gallery pages and teaching resources.</small></span><Button size="sm" variant="outline" onClick={() => mediaLibrary.refetch()} disabled={mediaLibrary.isFetching}>Refresh library</Button></div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl border p-4 grid gap-3">
              <div className="flex items-center gap-2"><ImagePlus size={18}/><strong>Upload a new photo</strong></div>
              <label className="grid gap-1"><span className="text-sm font-medium">Photo purpose</span><select value={mediaCategory} onChange={event => setMediaCategory(event.target.value as "branding" | "gallery" | "teaching")} className="border rounded-md px-3 py-2 bg-background"><option value="branding">Website branding — logo / banners</option><option value="gallery">Website photo gallery</option><option value="teaching">Teaching resources — diagrams / illustrations</option></select></label>
              <label className="grid gap-1"><span className="text-sm font-medium">Photo title</span><input value={mediaTitle} onChange={event => setMediaTitle(event.target.value)} maxLength={160} placeholder="e.g. BRITECH website banner" className="border rounded-md px-3 py-2"/></label>
              <label className="grid gap-1"><span className="text-sm font-medium">Alternative text</span><input value={mediaAltText} onChange={event => setMediaAltText(event.target.value)} maxLength={240} placeholder="Briefly describe the image" className="border rounded-md px-3 py-2"/></label>
              <label className="grid gap-1"><span className="text-sm font-medium">Choose image file</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={event => handlePhotoSelect(event.target.files?.[0])} className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:text-primary-foreground"/></label>
              <p className="text-xs text-muted-foreground">JPG, PNG, WebP or GIF · Maximum 4 MB per image. Photos are stored in cloud storage and shared across devices.</p>
              {selectedPhoto && <div className="rounded-lg border p-3 grid gap-2"><img src={selectedPhoto.previewUrl} alt="Selected image preview" className="max-h-56 w-full object-contain rounded-md"/><span className="text-xs text-muted-foreground">{selectedPhoto.name} · {(selectedPhoto.sizeBytes / 1024).toFixed(0)} KB</span></div>}
              {mediaError && <p className="text-sm text-red-600" role="alert">{mediaError}</p>}{uploadMedia.error && <p className="text-sm text-red-600" role="alert">{uploadMedia.error.message}</p>}{uploadMedia.isSuccess && <p className="text-sm text-green-700" role="status">Photo uploaded and added to your media library.</p>}
              <Button onClick={submitMediaUpload} disabled={!selectedPhoto || !mediaTitle.trim() || uploadMedia.isPending}><ImagePlus size={15}/>{uploadMedia.isPending ? "Uploading photo…" : "Upload photo"}</Button>
            </div>
            <div className="rounded-xl border p-4 grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><strong>Uploaded photo library</strong><span className="text-xs text-muted-foreground">{mediaLibrary.data?.length ?? 0} images</span></div>
              <label className="grid gap-1"><span className="text-sm font-medium">Filter photos</span><select value={mediaFilter} onChange={event => setMediaFilter(event.target.value)} className="border rounded-md px-3 py-2 bg-background"><option value="all">All photos</option><option value="branding">Branding</option><option value="gallery">Gallery</option><option value="teaching">Teaching resources</option></select></label>
              {mediaLibrary.isLoading ? <p className="text-sm text-muted-foreground">Loading your photo library…</p> : mediaLibrary.error ? <p className="text-sm text-red-600">Unable to load the photo library. Refresh and try again.</p> : (mediaLibrary.data ?? []).filter(photo => mediaFilter === "all" || photo.category === mediaFilter).length ? <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[520px] overflow-y-auto">{(mediaLibrary.data ?? []).filter(photo => mediaFilter === "all" || photo.category === mediaFilter).map(photo => <div key={photo.id} className="min-w-0 rounded-lg border overflow-hidden"><a href={photo.imageUrl} target="_blank" rel="noreferrer"><img src={photo.imageUrl} alt={photo.altText || photo.title} loading="lazy" className="w-full h-28 object-cover bg-muted"/></a><div className="p-2 grid gap-1"><strong className="text-xs truncate">{photo.title}</strong><span className="text-[11px] text-muted-foreground capitalize">{photo.category} · {(photo.sizeBytes / 1024).toFixed(0)} KB</span><Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(new URL(photo.imageUrl, window.location.origin).toString()); }}>Copy image link</Button></div></div>)}</div> : <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No photos here yet. Upload your first image using the form.</div>}
            </div>
          </div>
          <p className="admin-note">Uploaded images are saved in the library. Adding a logo or banner here does not automatically replace the live site logo; it makes the image available for use on the relevant page.</p>
        </section>
        <section className="admin-card admin-appearance-card">
          <div className="admin-card-heading">
            <span><Settings2 size={17} /><strong>Login, registration &amp; background appearance</strong><small>These settings are saved to the shared database and apply to sign-in screens across devices.</small></span>
            <Button size="sm" onClick={saveAppearance} disabled={appearanceUpdate.isPending}><Save size={14} /> {appearanceUpdate.isPending ? "Saving…" : "Save appearance"}</Button>
          </div>
          <div className="appearance-settings-grid">
            <label><span>Tab colour behaviour</span><select value={appearance.tabMode} onChange={e => updateAppearance("tabMode", e.target.value)}><option value="specific">Specific colours</option><option value="rainbow">Rainbow colours</option><option value="gradual">Gradual colour shift</option><option value="random">Random colours</option></select></label>
            <label><span>Background appearance</span><select value={appearance.backgroundMode} onChange={e => updateAppearance("backgroundMode", e.target.value)}><option value="gradient">Gradient</option><option value="solid">Solid colour</option><option value="rainbow">Animated rainbow</option></select></label>
            <label><span>Teacher sign-in colour</span><input type="color" value={appearance.teacherColor} onChange={e => updateAppearance("teacherColor", e.target.value)} /></label>
            <label><span>Administrator tab colour</span><input type="color" value={appearance.adminColor} onChange={e => updateAppearance("adminColor", e.target.value)} /></label>
            <label><span>Create-account tab colour</span><input type="color" value={appearance.registerColor} onChange={e => updateAppearance("registerColor", e.target.value)} /></label>
            <label><span>Sign-in button colour</span><input type="color" value={appearance.signInColor} onChange={e => updateAppearance("signInColor", e.target.value)} /></label>
            <label><span>Password-reset button colour</span><input type="color" value={appearance.resetColor} onChange={e => updateAppearance("resetColor", e.target.value)} /></label>
            <label><span>Background main colour</span><input type="color" value={appearance.backgroundColor} onChange={e => updateAppearance("backgroundColor", e.target.value)} /></label>
            <label><span>Background accent colour</span><input type="color" value={appearance.backgroundAccent} onChange={e => updateAppearance("backgroundAccent", e.target.value)} /></label>
            <label><span>Login card colour</span><input type="color" value={appearance.cardColor} onChange={e => updateAppearance("cardColor", e.target.value)} /></label>
          </div>
          <div className="auth-appearance-preview">
            <span>LIVE PREVIEW</span>
            <b style={{ background: appearance.teacherColor }}>Teacher</b><b style={{ background: appearance.adminColor }}>Administrator</b><b style={{ background: appearance.registerColor }}>Create account</b><b style={{ background: appearance.signInColor }}>Sign in</b><b style={{ background: appearance.resetColor }}>Reset password</b>
          </div>
          {appearanceUpdate.error && <p className="admin-appearance-error">{appearanceUpdate.error.message}</p>}
        </section>
        <section className="admin-card admin-appearance-card">
          <div className="admin-card-heading">
            <span><Settings2 size={17} /><strong>Dashboard card colours &amp; animation</strong><small>Controls the bold colourful cards on every teacher's dashboard (Create a scheme, Create notes, KNEC Past Papers, Answers &amp; Marking Schemes…). Saved to the shared database, so all teachers see your choice.</small></span>
            <Button size="sm" onClick={() => dashboardCardsUpdate.mutate(dashboardCards)} disabled={dashboardCardsUpdate.isPending || dashboardCardsQuery.isLoading}><Save size={14} /> {dashboardCardsUpdate.isPending ? "Saving…" : "Save card settings"}</Button>
          </div>
          <div className="dashboard-cards-settings-grid">
            <label><span>Colour animation</span><select value={dashboardCards.animation ? "on" : "off"} onChange={e => { setSaved(false); setDashboardCards(current => normalizeDashboardCardSettings({ ...current, animation: e.target.value === "on" })); }}><option value="on">On — colours interchange automatically</option><option value="off">Off — colours stay still</option></select></label>
            <label><span>Animation speed</span><select value={dashboardCards.speed} onChange={e => { setSaved(false); setDashboardCards(current => ({ ...current, speed: e.target.value as DashboardCardSettings["speed"] })); }}><option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option></select></label>
            <label><span>Colour theme</span><select value={dashboardCards.theme} onChange={e => { setSaved(false); setDashboardCards(current => normalizeDashboardCardSettings({ ...current, theme: e.target.value as DashboardCardSettings["theme"] })); }}>{DASHBOARD_CARD_THEMES.map(theme => <option key={theme.value} value={theme.value}>{theme.label}</option>)}</select></label>
          </div>
          <div className={`${dashboardCardContainerClass(dashboardCards)} admin-card-preview`} style={{ "--card-anim-duration": dashboardCardAnimationDuration(dashboardCards.speed) } as React.CSSProperties} aria-label="Dashboard card preview">
            {[["Create a scheme", 1], ["Create a lesson plan", 2], ["Choose documents", 3], ["Create CATs", 5], ["Exam Generator", 12], ["Create notes", 6], ["KNEC Past Papers", 10], ["Answers & Marking Schemes", 11]].map(([label, cardClass]) => (
              <button key={label} type="button" className={`dash-card dash-card-${cardClass}`}><span className="quick-icon"><FileText size={18} /></span><span><strong>{label}</strong><small>Preview</small></span></button>
            ))}
          </div>
          <p className="admin-note">Animation automatically stops for teachers whose device is set to reduce motion.</p>
          {dashboardCardsUpdate.error && <p className="admin-appearance-error" role="alert">{dashboardCardsUpdate.error.message}</p>}
        </section>
        <section className="admin-card admin-appearance-card">
          <div className="admin-card-heading">
            <span><Settings2 size={17} /><strong>Payment email &amp; document delivery</strong><small>Receipts are emailed after verified M-Pesa payments. Choose whether the purchased document is attached automatically.</small></span>
            <Button size="sm" onClick={() => updatePurchaseEmail.mutate({ autoSendDocument })} disabled={updatePurchaseEmail.isPending || purchaseEmailQuery.isLoading}>
              <Save size={14} /> {updatePurchaseEmail.isPending ? "Saving…" : "Save delivery settings"}
            </Button>
          </div>
          <label className="admin-email-delivery-toggle">
            <input type="checkbox" checked={autoSendDocument} onChange={event => setAutoSendDocument(event.target.checked)} />
            <span><strong>Automatically email the purchased document</strong><small>When enabled, the document is attached to the payment receipt email. When disabled, the receipt is still emailed and the document remains downloadable from the website.</small></span>
          </label>
          <p className="admin-note">Email delivery requires a registered teacher account with a valid email address and working Resend configuration (RESEND_API_KEY and EMAIL_FROM).</p>
          {updatePurchaseEmail.error && <p className="admin-appearance-error" role="alert">{updatePurchaseEmail.error.message}</p>}
        </section>
        <section className="admin-grid">
          <article className="admin-card admin-wide admin-users-card">
            <div className="admin-card-heading"><span><Users size={17} /><strong>Teacher and member accounts</strong><small>Account directory · personal credentials and password hashes are never displayed.</small></span><Button size="sm" variant="outline" onClick={() => accountsQuery.refetch()}>Refresh accounts</Button></div>
            <div className="admin-log-actions payment-report-tools"><input value={userSearch} onChange={event => setUserSearch(event.target.value)} placeholder="Search name, email, phone or role" aria-label="Search teacher accounts" /><span className="admin-note">{accountRows.length} latest accounts</span></div>
            {accountsQuery.isLoading ? <p className="admin-log-empty">Loading accounts…</p> : accountsQuery.error ? <p className="admin-log-empty">Unable to load teacher accounts.</p> : <div className="admin-log-table-wrap"><table className="admin-log-table"><thead><tr><th>Teacher / member</th><th>Phone</th><th>Role</th><th>Sign-in method</th><th>Registered</th><th>Last sign-in</th><th>Password action</th></tr></thead><tbody>{accountRows.filter(account => [account.name,account.email,account.phone,account.role,account.loginMethod].join(" ").toLowerCase().includes(userSearch.trim().toLowerCase())).map(account => <tr key={account.id}><td><strong>{account.name || "Name not provided"}</strong><small>{account.email || "No email recorded"} · ID #{account.id}</small></td><td>{account.phone || "Not provided"}</td><td><b className={account.role === "admin" ? "log-level log-info" : "log-level log-warning"}>{String(account.role).toUpperCase()}</b></td><td>{account.loginMethod || "Email / password"}</td><td>{account.createdAt ? new Date(account.createdAt).toLocaleDateString("en-KE") : "—"}</td><td>{account.lastSignedIn ? new Date(account.lastSignedIn).toLocaleString("en-KE") : "—"}</td><td>{account.mustChangePassword ? "Password reset required" : "Normal"}</td></tr>)}</tbody></table></div>}
            {accountRows.length === 0 && <p className="admin-log-empty">No teacher accounts found.</p>}
          </article>
          <article className="admin-card admin-wide">
            <div className="admin-card-heading"><span><Download size={17} /><strong>Admin free dashboard</strong><small>Admin-only: download your own generated documents free, or switch off to pay like other teachers. The server checks your admin role on every free download.</small></span></div>
            <label className="admin-free-toggle"><input type="checkbox" checked={adminFreeDownload} onChange={event => { setAdminFreeDownload(event.target.checked); try { localStorage.setItem("britech-admin-free-download", event.target.checked ? "on" : "off"); } catch { /* storage unavailable */ } }} /> Admin free download {adminFreeDownload ? "ON — downloads in the teacher workspace are free for you" : "OFF — you pay like other teachers"}</label>
            <p><a href="/">Open teacher workspace to generate and download</a></p>
          </article>
          <article className="admin-card admin-wide">
            <div className="admin-card-heading">
              <span>
                <Settings2 size={17} />
                <strong>Document categories and pricing</strong>
                <small>
                  Set the displayed one-time price before a document is
                  unlocked.
                </small>
              </span>
              <Button size="sm" onClick={saveSettings} disabled={updatePrice.isPending || pricingList.isLoading}>
                <Save size={14} /> {updatePrice.isPending ? "Saving prices…" : saved ? "Saved" : "Save settings"}
              </Button>
            </div>
            {settingsError && <p className="admin-appearance-error" role="alert">{settingsError}</p>}
            <div className="flex flex-wrap gap-2 mb-4" role="tablist" aria-label="Document pricing settings">
              <Button size="sm" variant={pricingTab === "individual" ? "default" : "outline"} onClick={() => setPricingTab("individual")}>Individual prices</Button>
              <Button size="sm" variant={pricingTab === "bulk" ? "default" : "outline"} onClick={() => setPricingTab("bulk")}>Bulk price settings</Button>
            </div>
            {pricingTab === "bulk" && (
              <div className="rounded-xl border p-4 mb-4 grid gap-3">
                <strong>Apply one price to selected documents</strong>
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={selectedResources.length === resources.length} onChange={event => setSelectedResources(event.target.checked ? [...resources] : [])} />
                  Select all documents ({resources.length})
                </label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {resources.map(resource => (
                    <label key={resource} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={selectedResources.includes(resource)} onChange={event => setSelectedResources(current => event.target.checked ? [...current, resource] : current.filter(item => item !== resource))} />
                      {resource}
                    </label>
                  ))}
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <label className="grid gap-1"><span>Desired price (KSh, whole shillings)</span><input type="number" min="1" step="1" value={bulkPrice} onChange={event => setBulkPrice(event.target.value)} className="border rounded-md px-3 py-2 w-40" /></label>
                  <Button size="sm" disabled={!selectedResources.length || !/^\d+$/.test(bulkPrice) || !Number.isSafeInteger(Number(bulkPrice)) || Number(bulkPrice) < 1} onClick={() => { setPrices(current => ({ ...current, ...Object.fromEntries(selectedResources.map(resource => [resource, bulkPrice])) })); setSaved(false); setPricingTab("individual"); }}>Apply to selected documents</Button>
                </div>
                <small>Choose individual categories or select all documents. Click Save settings to publish the new prices.</small>
              </div>
            )}
            {pricingTab === "individual" && <div className="admin-resource-list">
              {resources.map(resource => (
                <div key={resource} className="admin-resource-row">
                  <span>
                    {resource}
                    <small>Published CBE resource · {activeResources.includes(resource) ? "Purchases enabled" : "Purchases paused"}</small>
                    <small className="pricing-active-toggle"><input type="checkbox" checked={activeResources.includes(resource)} onChange={event => { setSaved(false); setActiveResources(current => event.target.checked ? [...current, resource] : current.filter(item => item !== resource)); }} /> Allow new purchases</small>
                  </span>
                  <div className="admin-price">
                    <span>KSh</span>
                    <input
                      value={
                        prices[resource] ||
                        "2"
                      }
                      onChange={e => {
                        setSaved(false);
                        setPrices(current => ({
                          ...current,
                          [resource]: e.target.value,
                        }));
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>}
          </article>
          <article className="admin-card">
            <div className="admin-card-heading">
              <span>
                <Settings2 size={17} />
                <strong>Generation mode + BRITECH engines + AI providers</strong>
                <small>BRITECH generator engines create every document first. AI providers only polish/perfect the result — they never replace engine structure. Keys remain server-side in Vercel env vars.</small>
              </span>
            </div>
            <div className="admin-provider-health">
              <div className="admin-status-row"><span>Primary generator</span><b className="status-ready">BRITECH Generator Engines</b></div>
              {(providerStatus.data?.engines ?? []).map((engine: string) => <div className="admin-status-row" key={engine}><span>{engine}</span><b className="status-ready">Primary</b></div>)}
              <div className="admin-status-row"><span>AI providers available (configured API key)</span><b>{(providerStatus.data as any)?.availableCount ?? providerStatus.data?.configuredCount ?? 0} / {providerStatus.data?.totalProviders ?? 11} available</b></div>
              <div className="admin-status-row"><span>Default generation mode</span><b className="status-ready">{generationModeLabel(((providerStatus.data as any)?.generationMode ?? "default"))}</b></div>
              <div className="admin-status-row"><span>Polish mode</span><b>{providerStatus.data?.polishMode === "all" ? "All AI at same time" : providerStatus.data?.polishMode === "single" ? "Single provider" : "Auto fallback"}</b></div>
              <div className="admin-status-row"><span>AI running in parallel</span><b className="status-ready">{providerStatus.data?.parallelCount ?? 0} configured provider(s) at the same time</b></div>
              <div className="admin-status-row"><span>Polish provider</span><b>{providerStatus.data?.polishProvider ?? "Checking…"}</b></div>
              <div className="admin-status-row"><span>Automatic fallback</span><b className={providerStatus.data?.fallbackEnabled ? "status-ready" : "status-warning"}>{providerStatus.data?.fallbackEnabled ? "Enabled" : "Off"}</b></div>
            </div>
            <div className="admin-provider-list">
              {(providerStatus.data?.providers ?? []).map((provider: any) => (
                <div className="admin-status-row" key={provider.name}>
                  <span><strong>{provider.name}</strong><small> {provider.note} · env {provider.keyEnv} · model {provider.model}</small></span>
                  <b className={provider.configured ? "status-ready" : "status-warning"}>{provider.configured ? "Configured" : "Needs key"}</b>
                </div>
              ))}
            </div>
            <div className="generation-mode-field">
              <strong>Default generation mode (selective)</strong>
              <small>Teachers can still choose a different mode per generation on Home. Only available AI providers (configured API key) are used; unconfigured providers are skipped.</small>
              <div className="generation-mode-options" role="radiogroup" aria-label="Default generation mode">
                {GENERATION_MODES.map(mode => (
                  <button key={mode.value} type="button" role="radio" aria-checked={(aiPolish.generationMode ?? "default") === mode.value}
                    className={(aiPolish.generationMode ?? "default") === mode.value ? "generation-mode-option selected" : "generation-mode-option"}
                    onClick={() => setAiPolish({ ...aiPolish, generationMode: mode.value })}>
                    <strong>{mode.label}</strong><small>{mode.description}</small>
                  </button>
                ))}
              </div>
            </div>
            <label className="admin-free-toggle"><input type="checkbox" checked={aiPolish.polishEnabled} onChange={e => setAiPolish({ ...aiPolish, polishEnabled: e.target.checked })} /> AI polish/perfect after BRITECH engine generation</label>
            {(providerStatus.data?.lastPolishRun?.results ?? []).length > 0 && (
              <div className="admin-provider-list">
                <div className="admin-status-row"><span><strong>Last AI polish run</strong><small> {providerStatus.data?.lastPolishRun?.mode} · winner {providerStatus.data?.lastPolishRun?.winner ?? "none (engine output kept)"}</small></span></div>
                {(providerStatus.data?.lastPolishRun?.results ?? []).map((r: any) => (
                  <div className="admin-status-row" key={r.provider}><span>{r.provider}</span><b className={r.valid ? "status-ready" : "status-warning"}>{r.success ? (r.valid ? `Valid · score ${r.score}` : `Rejected`) : "Failed"} · {r.durationMs}ms</b></div>
                ))}
              </div>
            )}
            <label>AI polish mode
              <select aria-label="AI polish mode" value={aiPolish.polishMode ?? "all"} onChange={e => setAiPolish({ ...aiPolish, polishMode: e.target.value })}>
                <option value="all">All AI at same time (parallel ensemble, best wins)</option>
                <option value="single">Single provider</option>
                <option value="auto">Auto fallback (one by one)</option>
              </select>
            </label>
            <label>Polish provider
              <select aria-label="AI polish provider" value={aiPolish.polishProvider} onChange={e => setAiPolish({ ...aiPolish, polishProvider: e.target.value })}>
                <option value="auto">Auto (first configured)</option>
                {(providerStatus.data?.providers ?? []).map((provider: any) => <option key={provider.name} value={provider.name}>{provider.name}{provider.configured ? "" : " (needs key)"}</option>)}
              </select>
            </label>
            <label className="admin-free-toggle"><input type="checkbox" checked={aiPolish.fallbackEnabled} onChange={e => setAiPolish({ ...aiPolish, fallbackEnabled: e.target.checked })} /> Fallback to next AI provider if polish fails (engine output always stands)</label>
            <Button size="sm" onClick={() => updateAiSettings.mutate(aiPolish)} disabled={updateAiSettings.isPending}>{updateAiSettings.isPending ? "Saving…" : "Save generation settings"}</Button>
            <div className="admin-note">Muse AI needs MUSE_API_KEY + MUSE_BASE_URL + MUSE_MODEL set in Vercel (OpenAI-compatible endpoint). Other keys: GEMINI_API_KEY, DEEPSEEK_API_KEY, MISTRAL_API_KEY, COHERE_API_KEY, TOGETHER_API_KEY, GROQ_API_KEY, CEREBRAS_API_KEY, SAMBANOVA_API_KEY, OPENROUTER_API_KEY, HUGGINGFACE_API_KEY. Keys are never shown here.</div>
          </article>
          <article className="admin-card">
            <div className="admin-card-heading">
              <span>
                <CreditCard size={17} />
                <strong>M-Pesa operations</strong>
                <small>
                  Independent callback verification protects paid downloads.
                </small>
              </span>
            </div>
            <div className="admin-status-row">
              <span>Daraja credentials</span>
              <b className={paymentConfiguration.data?.configured ? "status-ready" : "status-warning"}>{paymentConfiguration.data?.configured ? "Configured" : "Needs configuration"}</b>
            </div>
            <div className="admin-status-row">
              <span>STK callback endpoint</span>
              <b className={paymentConfiguration.data?.callbackConfigured ? "status-ready" : "status-warning"}>{paymentConfiguration.data?.callbackConfigured ? "Configured" : "Needs configuration"}</b>
            </div>
            <div className="admin-status-row">
              <span>Environment</span>
              <b>{paymentConfiguration.data?.environment === "sandbox" ? "Sandbox testing" : "Production"}</b>
            </div>
            <div className="admin-status-row">
              <span>Download unlock</span>
              <b className="status-ready">Backend gated</b>
            </div>
            <div className="admin-note">
              Never unlock a Word or PDF download from the browser alone.
              Confirm amount, checkout request and receipt on the server.
            </div>
            <div className="admin-test-payment" style={{ border: "1px solid #d97706", borderRadius: 12, padding: 16, marginTop: 16, background: "rgba(245, 158, 11, 0.06)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <CreditCard size={17} />
                <strong>Live M-Pesa payment test</strong>
              </div>
              <p className="admin-note">
                Send a real STK Push through the configured Daraja account and verify the Safaricom callback, amount, phone number and receipt. Test payments are stored separately and never unlock a document.
              </p>
              <div className="admin-status-row">
                <span>Current Daraja mode</span>
                <b className={paymentConfiguration.data?.environment === "sandbox" ? "status-warning" : "status-ready"}>
                  {paymentConfiguration.data?.environment === "sandbox" ? "SANDBOX · no real charge" : "PRODUCTION · real charge"}
                </b>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12, marginTop: 12 }}>
                <label style={{ display: "grid", gap: 6 }}>
                  <span>Test amount (KSh, whole shillings)</span>
                  <input type="number" min="1" step="1" inputMode="numeric" value={testAmount} onChange={event => setTestAmount(event.target.value)} />
                </label>
                <label style={{ display: "grid", gap: 6 }}>
                  <span>Phone receiving the STK prompt</span>
                  <input type="tel" inputMode="tel" autoComplete="tel" placeholder="0712 345 678" value={testPhone} onChange={event => setTestPhone(event.target.value)} />
                </label>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
                <Button onClick={startLivePaymentTest} disabled={!paymentConfiguration.data?.configured || testPayment.isPending || !testPhone.trim() || !/^[1-9]\d*$/.test(testAmount) || !Number.isSafeInteger(Number(testAmount))}>
                  <CreditCard size={14} /> {testPayment.isPending ? "Sending STK prompt…" : "Send real STK test prompt"}
                </Button>
                <Button variant="outline" size="sm" onClick={() => testPaymentSummary.refetch()} disabled={testPaymentSummary.isFetching}>Refresh test history</Button>
              </div>
              {!paymentConfiguration.data?.configured && <p className="admin-appearance-error" role="alert">Configure Daraja credentials and the callback URL before starting a test.</p>}
              {testPayment.error && <p className="admin-appearance-error" role="alert">{testPayment.error.message}</p>}
              {testPaymentId !== null && testPaymentStatus.data && (
                <div className="admin-status-row" style={{ marginTop: 12 }}>
                  <span>Latest test #{testPaymentStatus.data.id} · {testPaymentStatus.data.phoneNumber} · KSh {testPaymentStatus.data.amountKes}</span>
                  <b className={testPaymentStatus.data.status === "success" ? "status-ready" : testPaymentStatus.data.status === "failed" ? "status-warning" : ""}>{String(testPaymentStatus.data.status).toUpperCase()}</b>
                </div>
              )}
              {testPaymentId !== null && testPaymentStatus.data?.status === "pending" && <p className="admin-note">STK prompt requested. Complete the prompt on the phone; this panel checks the Safaricom callback every few seconds.</p>}
              {testPaymentStatus.data?.mpesaReceipt && <p className="admin-note">Verified M-Pesa receipt: <strong>{testPaymentStatus.data.mpesaReceipt}</strong></p>}
              {testPaymentStatus.data?.resultDescription && <p className="admin-note">{testPaymentStatus.data.resultDescription}</p>}
              <div className="admin-log-table-wrap" style={{ marginTop: 14 }}>
                <table className="admin-log-table">
                  <thead><tr><th>Time</th><th>Initiated by</th><th>Paying phone</th><th>Amount</th><th>Status</th><th>Receipt / result</th></tr></thead>
                  <tbody>
                    {testPaymentRows.map(test => <tr key={test.id}>
                      <td>{new Date(test.createdAt).toLocaleString()}</td>
                      <td><strong>{test.initiatedByName || "Administrator"}</strong><small>{test.initiatedByEmail || "Admin account"}</small></td>
                      <td>{test.phoneNumber}</td>
                      <td>KSh {test.amountKes}</td>
                      <td><b className={`log-level log-${test.status === "success" ? "info" : test.status === "failed" ? "error" : "warning"}`}>{String(test.status).toUpperCase()}</b></td>
                      <td>{test.mpesaReceipt || test.resultDescription || "Waiting for callback"}</td>
                    </tr>)}
                  </tbody>
                </table>
              </div>
              {!testPaymentRows.length && <p className="admin-log-empty">No live payment tests have been run yet.</p>}
            </div>
            <div className="admin-log-summary">
              <span><b>{paymentSummary.data?.counts.success ?? 0}</b> successful</span>
              <span><b>{paymentSummary.data?.counts.pending ?? 0}</b> pending</span>
              <span><b>{paymentSummary.data?.counts.failed ?? 0}</b> failed</span>
            </div>
            <div className="admin-log-actions payment-report-tools"><input value={paymentSearch} onChange={event => setPaymentSearch(event.target.value)} placeholder="Search sender, phone, receipt or document" aria-label="Search payments" /><select value={paymentStatusFilter} onChange={event => setPaymentStatusFilter(event.target.value)} aria-label="Filter payment status"><option value="all">All statuses</option><option value="success">Successful</option><option value="pending">Pending</option><option value="failed">Failed</option></select><Button size="sm" variant="outline" onClick={exportPaymentsCsv} disabled={!filteredPaymentRows.length}>Export CSV ({filteredPaymentRows.length})</Button><Button size="sm" variant="outline" onClick={() => paymentSummary.refetch()}>Refresh payments</Button></div>{filteredPaymentRows.length ? <div className="admin-log-table-wrap"><table className="admin-log-table"><thead><tr><th>Payment time</th><th>Sender / account details</th><th>M-Pesa payer phone</th><th>Document purchased</th><th>Amount</th><th>Status</th><th>M-Pesa receipt / reference</th><th>Email delivery</th><th>Verified at</th></tr></thead><tbody>{filteredPaymentRows.slice(0, 100).map(payment => <tr key={payment.id}><td>{new Date(payment.createdAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })}<small>Payment #{payment.id}</small></td><td><strong>{payment.senderName || "Guest checkout — name not provided"}</strong><small>{payment.senderEmail || "No registered email"}</small><small>Account phone: {payment.accountPhone || "Not provided"}</small><small>User ID: {payment.userId ?? "Guest"}</small></td><td><strong>{payment.phoneNumber || "Not recorded"}</strong></td><td><strong>{payment.documentTitle || payment.documentType || "Document"}</strong><small>{[payment.grade, payment.subject, payment.level, payment.pathway].filter(Boolean).join(" · ")}</small></td><td>KSh {payment.amountKes}</td><td><b className={`log-level log-${payment.status === "success" ? "info" : payment.status === "failed" ? "error" : "warning"}`}>{payment.status.toUpperCase()}</b></td><td><strong>{payment.mpesaReceipt || "Awaiting receipt"}</strong><small>{payment.checkoutRequestId || payment.merchantReference || "No transaction reference yet"}</small></td><td><strong>{payment.receiptEmailSentAt ? "Receipt sent" : payment.emailDeliveryError ? "Email failed" : payment.status === "success" ? "Awaiting email" : "—"}</strong><small>{payment.documentEmailSentAt ? "Document attached and sent" : payment.emailDeliveryError || " "}</small></td><td>{payment.verifiedAt ? new Date(payment.verifiedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" }) : "Not verified"}</td></tr>)}</tbody></table></div>  : <p className="admin-log-empty">{paymentRows.length ? "No payments match these filters." : "No payment records yet."}</p>}
          </article>
        </section>
      </main>
    </div>
  );
}
