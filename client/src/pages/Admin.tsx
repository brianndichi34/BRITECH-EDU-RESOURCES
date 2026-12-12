import { Button } from "@/components/ui/button";
import { EmailLoginDialog } from "@/components/EmailLoginDialog";
import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  BarChart3,
  CheckCircle2,
  CreditCard,
  FileText,
  LockKeyhole,
  Save,
  Settings2,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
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
];
const providers = ["DeepSeek", "OpenAI", "Google Gemini", "Anthropic Claude"];

export default function Admin() {
  const { user, loading } = useAuth();
  const [prices, setPrices] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(
        localStorage.getItem("britech-admin-prices") || "{}"
      ) as Record<string, string>;
    } catch {
      return {};
    }
  });
  const [activeProvider, setActiveProvider] = useState("DeepSeek");
  const [saved, setSaved] = useState(false);
  const [loginOpen, setLoginOpen] = useState(true);
  const [logCategory, setLogCategory] = useState("all");
  const isAdmin = user?.role === "admin";
  const diagnostics = trpc.diagnostics.list.useQuery({ limit: 100, category: logCategory }, { enabled: isAdmin, refetchInterval: 15000 });
  const clearDiagnostics = trpc.diagnostics.clear.useMutation({ onSuccess: () => diagnostics.refetch() });
  const activeCount = useMemo(
    () => Object.keys(prices).length || resources.length,
    [prices]
  );
  const saveSettings = () => {
    localStorage.setItem("britech-admin-prices", JSON.stringify(prices));
    setSaved(true);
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
              <small>REGISTERED TEACHERS</small>
              <strong>Connected data</strong>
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
              <small>AI USAGE</small>
              <strong>Monitor providers</strong>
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
              <Button size="sm" onClick={saveSettings}>
                <Save size={14} /> {saved ? "Saved" : "Save settings"}
              </Button>
            </div>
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
            <div className="admin-provider-list">
              {providers.map(provider => (
                <button
                  key={provider}
                  className={activeProvider === provider ? "selected" : ""}
                  onClick={() => setActiveProvider(provider)}
                >
                  <span>
                    <strong>{provider}</strong>
                    <small>
                      {provider === activeProvider
                        ? "Default provider"
                        : "Available integration"}
                    </small>
                  </span>
                  <CheckCircle2 size={16} />
                </button>
              ))}
            </div>
            <div className="admin-note">
              Curriculum checking and review stages should run after generation
              before a document is marked ready.
            </div>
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
              <b className="status-warning">Needs configuration</b>
            </div>
            <div className="admin-status-row">
              <span>STK callback endpoint</span>
              <b className="status-warning">Needs configuration</b>
            </div>
            <div className="admin-status-row">
              <span>Download unlock</span>
              <b className="status-ready">Backend gated</b>
            </div>
            <div className="admin-note">
              Never unlock a Word or PDF download from the browser alone.
              Confirm amount, checkout request and receipt on the server.
            </div>
          </article>
        </section>
      </main>
    </div>
  );
}
