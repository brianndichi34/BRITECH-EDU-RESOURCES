import { useState } from "react";
import { Button } from "@/components/ui/button";
import { startLogin } from "@/const";

export function EmailLoginDialog({ open, onClose, defaultRole = "user" }: { open: boolean; onClose: () => void; defaultRole?: "user" | "admin" }) {
  const [role, setRole] = useState<"user" | "admin">(defaultRole);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (!open) return null;

  const requestPassword = async () => {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/request-temporary-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, role }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to send the temporary password.");
      setMessage("Temporary password sent. Check your email; it expires in 15 minutes.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to send the temporary password."); }
    finally { setBusy(false); }
  };

  const signIn = async () => {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, role }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to sign in.");
      window.location.reload();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to sign in."); setBusy(false); }
  };

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
      <div className="mb-5 flex items-start justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">BRITECH EDU RESOURCES</p><h2 className="mt-1 text-2xl font-semibold text-slate-900">Sign in securely</h2></div><button className="text-2xl text-slate-400" onClick={onClose} aria-label="Close">×</button></div>
      <div className="mb-4 grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1"><button className={`rounded-md px-3 py-2 text-sm ${role === "user" ? "bg-white font-semibold shadow-sm" : "text-slate-500"}`} onClick={() => setRole("user")}>Teacher</button><button className={`rounded-md px-3 py-2 text-sm ${role === "admin" ? "bg-white font-semibold shadow-sm" : "text-slate-500"}`} onClick={() => setRole("admin")}>Administrator</button></div>
      <label className="mb-3 block text-sm font-medium text-slate-700">Email<input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>
      <label className="mb-4 block text-sm font-medium text-slate-700">Temporary password<input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" type="password" autoComplete="one-time-code" value={password} onChange={e => setPassword(e.target.value)} placeholder="Paste the password from your email" /></label>
      {message && <p className="mb-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{message}</p>}
      <div className="flex flex-col gap-2"><Button disabled={busy || !email || !password} onClick={signIn}>{busy ? "Working…" : `Sign in as ${role === "admin" ? "administrator" : "teacher"}`}</Button><Button variant="outline" disabled={busy || !email} onClick={requestPassword}>Email me a temporary password</Button><button className="pt-2 text-sm text-slate-500 underline" onClick={() => startLogin()}>Continue with existing OAuth login</button></div>
      <p className="mt-4 text-xs text-slate-500">Temporary passwords expire after 15 minutes and are stored only as a secure hash.</p>
    </div>
  </div>;
}
