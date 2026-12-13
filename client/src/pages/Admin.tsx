import { Button } from "@/components/ui/button";
import { EmailLoginDialog } from "@/components/EmailLoginDialog";
import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  BarChart3,
  CreditCard,
  FileText,
  LockKeyhole,
  Save,
  Settings2,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";

const resources = [
  "Schemes of Work",
  "Lesson Plans",
  "Lesson Notes",
  "Records of Work",
  "Assessment Tools",
  "CATs & Exams",
  "Marking Schemes",
  "Question Banks",
  "Assessment Rubrics", "Learner Progress Reports", "Individual Support Plans", "Remedial Teaching Plans", "Enrichment Activities", "Practical Activity Guides", "Project-Based Learning Guides", "CBE Assessment Records", "Teacher PD Plans", "Departmental Work Plans", "Termly Teaching Reports", "Annual Teaching Plans", "Timetables", "Homework & Revision", "Resource Lists", "Intervention Reports", "Co-curricular Plans", "Attendance Registers", "Reflection Journals", "Observation Forms", "Classroom Observation Reports", "Teacher Professional Portfolio",
];
type AuthAppearance = { tabMode: "specific" | "rainbow" | "gradual" | "random"; teacherColor: string; adminColor: string; registerColor: string; signInColor: string; resetColor: string; backgroundMode: "gradient" | "solid" | "rainbow"; backgroundColor: string; backgroundAccent: string; cardColor: string; };
const defaultAppearance: AuthAppearance = { tabMode: "specific", teacherColor: "#dc2626", adminColor: "#7c3aed", registerColor: "#059669", signInColor: "#2563eb", resetColor: "#d97706", backgroundMode: "gradient", backgroundColor: "#102d52", backgroundAccent: "#e11d48", cardColor: "#ffffff" };

export default function Admin() {
  const { user, loading, logout } = useAuth();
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
  const [settingsError, setSettingsError] = useState("");
  const [loginOpen, setLoginOpen] = useState(true);
  const [logCategory, setLogCategory] = useState("all");
  const isAdmin = user?.role === "admin";
  const [appearance, setAppearance] = useState<AuthAppearance>(defaultAppearance);
  const appearanceQuery = trpc.appearance.get.useQuery(undefined, { enabled: isAdmin });
  const appearanceUpdate = trpc.appearance.update.useMutation({ onSuccess: () => { setSaved(true); appearanceQuery.refetch(); } });
  useEffect(() => { if (appearanceQuery.data) setAppearance({ ...defaultAppearance, ...(appearanceQuery.data as Partial<AuthAppearance>) }); }, [appearanceQuery.data]);
  const diagnostics = trpc.diagnostics.list.useQuery({ limit: 100, category: logCategory }, { enabled: isAdmin, refetchInterval: 15000 });
  const clearDiagnostics = trpc.diagnostics.clear.useMutation({ onSuccess: () => diagnostics.refetch() });
  const paymentSummary = trpc.payments.adminSummary.useQuery(undefined, { enabled: isAdmin, refetchInterval: 10000 });
  const pricingList = trpc.payments.listPrices.useQuery(undefined, { enabled: isAdmin });
  const paymentConfiguration = trpc.payments.configuration.useQuery(undefined, { enabled: isAdmin });
  const providerStatus = trpc.generation.providerStatus.useQuery(undefined, { enabled: isAdmin, refetchInterval: 30000 });
  const updatePrice = trpc.payments.updatePrice.useMutation({ onSuccess: () => setSaved(true) });
  const activeCount = resources.length;
  useEffect(() => {
    if (!pricingList.data) return;
    setPrices(current => ({ ...current, ...Object.fromEntries(pricingList.data.map(item => [item.documentType, String(item.amountKes)])) }));
  }, [pricingList.data]);
  const saveSettings = async () => {
    setSettingsError(""); setSaved(false);
    const entries = resources.map(resource => ({ documentType: resource, amountKes: prices[resource] || (resource === "Schemes of Work" ? "250" : "150"), isActive: true }));
    const invalid = entries.find(item => !/^\\d+$/.test(item.amountKes) || !Number.isSafeInteger(Number(item.amountKes)) || Number(item.amountKes) < 1);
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
              <strong>{providerStatus.data?.configuredCount ?? 0} / {providerStatus.data?.totalProviders ?? 6} configured</strong>
            </span>
          </div>
        </div>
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
        <section className="admin-grid">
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
            <div className="admin-resource-list">
              {resources.map(resource => (
                <label key={resource}>
                  <span>
                    {resource}
                    <small>Published CBE resource</small>
                  </span>
                  <div className="admin-price">
                    <span>KSh</span>
                    <input
                      value={
                        prices[resource] ||
                        (resource === "Schemes of Work" ? "250" : "150")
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
                </label>
              ))}
            </div>
          </article>
          <article className="admin-card">
            <div className="admin-card-heading">
              <span>
                <Settings2 size={17} />
                <strong>AI providers</strong>
                <small>
                  Keys remain server-side. Choose the default orchestration
                  provider.
                </small>
              </span>
            </div>
            <div className="admin-provider-health">
              <div className="admin-status-row"><span>External providers configured</span><b>{providerStatus.data?.configuredCount ?? 0} / {providerStatus.data?.totalProviders ?? 6}</b></div>
              <div className="admin-status-row"><span>Primary provider</span><b>{providerStatus.data?.provider ?? "Checking…"}</b></div>
              <div className="admin-status-row"><span>Automatic fallback</span><b className={providerStatus.data?.fallbackEnabled ? "status-ready" : "status-warning"}>{providerStatus.data?.fallbackEnabled ? "Enabled" : "Unavailable"}</b></div>
              <div className="admin-status-row"><span>Built-in generator</span><b className="status-ready">Available</b></div>
            </div>
            <div className="admin-note">Provider availability is based on server-side configuration. API keys are never shown in this dashboard. Free-tier quotas and provider outages can still affect generation.</div>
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
            <div className="admin-log-summary">
              <span><b>{paymentSummary.data?.counts.success ?? 0}</b> successful</span>
              <span><b>{paymentSummary.data?.counts.pending ?? 0}</b> pending</span>
              <span><b>{paymentSummary.data?.counts.failed ?? 0}</b> failed</span>
            </div>
            {paymentSummary.data?.payments.length ? <div className="admin-log-table-wrap"><table className="admin-log-table"><thead><tr><th>Created</th><th>Phone</th><th>Amount</th><th>Status</th><th>Receipt</th></tr></thead><tbody>{paymentSummary.data.payments.slice(0, 12).map(payment => <tr key={payment.id}><td>{new Date(payment.createdAt).toLocaleString()}</td><td>{payment.phoneNumber}</td><td>KSh {payment.amountKes}</td><td><b className={`log-level log-${payment.status === "success" ? "info" : payment.status === "failed" ? "error" : "warning"}`}>{payment.status.toUpperCase()}</b></td><td>{payment.mpesaReceipt || "—"}</td></tr>)}</tbody></table></div> : <p className="admin-log-empty">No payment records yet.</p>}
          </article>
        </section>
      </main>
    </div>
  );
}
