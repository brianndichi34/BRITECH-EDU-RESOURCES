import { useEffect, useState, type CSSProperties } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/BrandLogo";
import { startLogin } from "@/const";
import { BookOpen, Eye, EyeOff, ShieldCheck, UserRound, X } from "lucide-react";

export function EmailLoginDialog({ open, onClose, defaultRole = "user" }: { open: boolean; onClose: () => void; defaultRole?: "user" | "admin" }) {
  const [role, setRole] = useState<"user" | "admin">(defaultRole);
  const [registerMode, setRegisterMode] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [resetMode, setResetMode] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [email, setEmail] = useState(() => { try { return localStorage.getItem("britech-last-email") || ""; } catch { return ""; } });
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState(() => new URLSearchParams(window.location.search).get("referral_code") || "");
  const [message, setMessage] = useState(() => new URLSearchParams(window.location.search).get("auth_error") || "");
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !mustChangePassword) onClose(); };
    window.addEventListener("keydown", onKey);
    const focusTimer = window.setTimeout(() => document.getElementById("britech-auth-email")?.focus(), 60);
    return () => { document.body.style.overflow = prevOverflow; window.removeEventListener("keydown", onKey); window.clearTimeout(focusTimer); };
  }, [open, mustChangePassword, onClose]);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/auth/google/config")
      .then(response => response.ok ? response.json() : { enabled: false })
      .then(body => { if (!cancelled) setGoogleEnabled(body?.enabled === true); })
      .catch(() => { if (!cancelled) setGoogleEnabled(false); });
    return () => { cancelled = true; };
  }, [open ]);
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const [registrationEmailSent, setRegistrationEmailSent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [randomHues] = useState(() => Array.from({ length: 5 }, () => Math.floor(Math.random() * 360)));
  const appearanceQuery = trpc.appearance.get.useQuery(undefined, { staleTime: 30000 });
  const changePasswordMutation = trpc.auth.changePassword.useMutation();
  const appearance = appearanceQuery.data ?? { tabMode: "specific", teacherColor: "#dc2626", adminColor: "#7c3aed", registerColor: "#059669", signInColor: "#2563eb", resetColor: "#d97706", backgroundMode: "gradient", backgroundColor: "#102d52", backgroundAccent: "#e11d48", cardColor: "#ffffff" };
  const modeClass = `auth-mode-${appearance.tabMode}`;
  const authStyle = { "--auth-bg-a": appearance.backgroundColor, "--auth-bg-b": appearance.backgroundAccent, "--auth-card-bg": appearance.cardColor, "--auth-random-hue": `${randomHues[0]}deg` } as CSSProperties;
  const tabStyle = (color: string, index = 0) => ({ "--auth-tab-color": color, "--auth-random-hue": `${randomHues[index]}deg` } as CSSProperties);
  if (!open) return null;
  const readResponse = async (response: Response): Promise<Record<string, any>> => {
    const text = await response.text();
    if (!text) return { error: "The server returned an empty response. Please try again." };
    try { return JSON.parse(text) as Record<string, any>; }
    catch { return { error: "The server did not return a valid response. Please try again." }; }
  };

  const requestPassword = async () => {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/request-temporary-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim().toLowerCase(), role }) });
      const body = await readResponse(response);
      if (!response.ok) throw new Error(body.error || "Unable to send the temporary password.");
      setMessage(body.resetCodeSent ? "This account already has a password, so we sent a password reset code instead. Check your email; it expires in 30 minutes, or sign in with your password." : "Temporary password sent. Check your email; it expires in 15 minutes.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to send the temporary password."); }
    finally { setBusy(false); }
  };

  const register = async () => {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim().toLowerCase(), name: name.trim(), phone: phone.trim(), referralCode: referralCode.trim() }) });
      const body = await readResponse(response);
      if (!response.ok) throw new Error(body.error || "Unable to create the account.");
      setRegisterMode(false); setPassword(""); setRole("user"); setRegistrationComplete(true); setRegistrationEmailSent(body.emailSent !== false);
      setMessage(body.emailSent === false
        ? `Account created for ${email}, but the email needs to be resent. Use “Resend temporary password” below.`
        : `Account created for ${email}. Open the temporary-password email, then sign in below.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to create the account."); }
    finally { setBusy(false); }
  };


  const requestResetCode = async () => {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/password-reset/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim().toLowerCase() }) });
      const body = await readResponse(response);
      if (!response.ok) throw new Error(body.error || "Unable to send a reset code.");
      setResetMode(true);
      setMessage("If an account exists for this email, a password reset code has been sent. Check your inbox and spam folder.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to send a reset code."); }
    finally { setBusy(false); }
  };

  const confirmPasswordReset = async () => {
    if (newPassword !== confirmNewPassword) { setMessage("The new passwords do not match."); return; }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/password-reset/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim().toLowerCase(), token: resetToken.trim(), newPassword }) });
      const body = await readResponse(response);
      if (!response.ok) throw new Error(body.error || "Unable to reset your password.");
      setResetMode(false); setPassword(newPassword); setResetToken(""); setNewPassword(""); setConfirmNewPassword("");
      setMessage("Password reset successfully. Sign in using your new password.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to reset your password."); }
    finally { setBusy(false); }
  };

  const saveFirstPassword = async () => {
    if (newPassword.length < 8) { setMessage("Your new password must be at least 8 characters long."); return; }
    if (newPassword !== confirmNewPassword) { setMessage("The new passwords do not match."); return; }
    setBusy(true); setMessage("");
    try {
      await changePasswordMutation.mutateAsync({ currentPassword: password, newPassword });
      setMustChangePassword(false);
      setPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save your new password.");
      setBusy(false);
    }
  };

  const continueWithExistingSignIn = () => {
    setRegisterMode(false);
    setResetMode(false);
    setRegistrationComplete(false);

    // Prefer the configured single-sign-on flow when it is available. Some
    // deployments use BRITECH's email/password accounts without an OAuth
    // portal, so keep that existing sign-in path available as a fallback.
    const config = window.__MANUS_CONFIG__;
    if (config?.oauthPortalUrl && config.projectId) {
      try {
        startLogin();
        return;
      } catch {
        setMessage("Single sign-in is unavailable right now. Use your existing email and password below.");
      }
    } else {
      setMessage("Enter your existing BRITECH email and password above, then select Sign in.");
    }

    document.getElementById("britech-auth-email")?.focus();
  };

  const signIn = async () => {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim().toLowerCase(), password, role }) });
      const body = await readResponse(response);
      if (!response.ok) throw new Error(body.error || "Unable to sign in.");
      if (body.mustChangePassword) {
        setMustChangePassword(true);
        setNewPassword("");
        setConfirmNewPassword("");
        setMessage("For your account security, create a new password before continuing.");
        setBusy(false);
        return;
      }
      try { localStorage.setItem("britech-last-email", email.trim().toLowerCase()); } catch { /* private mode */ }
      setMessage("Signed in successfully. Opening your dashboard…");
      window.setTimeout(() => window.location.reload(), 450);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to sign in."); setBusy(false); }
  };

  return <div className={`britech-auth-backdrop ${appearance.backgroundMode === "rainbow" ? "auth-background-rainbow" : appearance.backgroundMode === "solid" ? "auth-background-solid" : "auth-background-gradient"}`} style={authStyle} role="dialog" aria-modal="true" aria-labelledby="britech-auth-title">
    <form className="britech-auth-card" style={{ backgroundColor: appearance.cardColor }} method="post" action="#" onSubmit={e => { e.preventDefault(); if (busy) return; if (mustChangePassword) void saveFirstPassword(); else if (resetMode) void confirmPasswordReset(); else if (registerMode) void register(); else void signIn(); }}>
      {!mustChangePassword && <button type="button" className="britech-auth-close" onClick={onClose} aria-label="Close sign in"><X size={19} /></button>}
      <div className="britech-auth-brand"><BrandLogo /><span className="britech-auth-shield"><ShieldCheck size={17} /> Secure access</span></div>
      <div className="britech-auth-intro"><span className="britech-auth-eyebrow">YOUR TEACHING WORKSPACE</span><h2 id="britech-auth-title">{mustChangePassword ? "Create your new password" : resetMode ? "Reset your password" : registerMode ? "Create your account" : registrationComplete ? "Account created — sign in" : "Welcome back"}</h2><p>{mustChangePassword ? "Your temporary password has been verified. Set a permanent password to continue." : resetMode ? "Use the code sent to your email to choose a new password." : registerMode ? "Join educators creating better CBE learning resources." : registrationComplete ? "Confirm the temporary password email, then use it below to open your teacher dashboard." : "Sign in to continue to your BRITECH dashboard."}</p></div>
      {registrationComplete && !mustChangePassword && !resetMode && <div className="britech-auth-confirmation" role="status"><div className="britech-auth-confirmation-icon"><ShieldCheck size={20} /></div><div><strong>{registrationEmailSent ? "Check your email now" : "Your account is ready — resend the email"}</strong><span>{registrationEmailSent ? <>We sent a temporary password to <b>{email}</b>. Check Inbox and Spam/Junk. It expires in 15 minutes.</> : <>The account was created, but the temporary-password email could not be delivered. Use the resend button below.</>}</span><small>After signing in, BRITECH will ask you to create your permanent password.</small></div></div>}
      {!mustChangePassword && !resetMode && <div className="britech-google-auth">
        <button type="button" className="britech-google-button" disabled={busy || googleEnabled !== true} aria-disabled={busy || googleEnabled !== true}
          onClick={() => { window.location.href = "/api/auth/google/start"; }}>
          <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="m24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z"/></svg>
          <span>{googleEnabled === null ? "Continue with Google" : googleEnabled ? "Continue with Google" : "Google sign-in is being set up"}</span>
        </button>
        {googleEnabled === false && <small>Google sign-in is not available yet — use your email and password below.</small>}
        <div className="britech-auth-divider" aria-hidden="true"><span>or</span></div>
      </div>}
      {!mustChangePassword && <div className="britech-role-tabs" role="tablist" aria-label="Account type">
        <button type="button" role="tab" aria-selected={role === "user"} className={`teacher-tab ${role === "user" ? "active" : ""} ${modeClass}`} style={tabStyle(appearance.teacherColor, 0)} onClick={() => { setRole("user"); setRegisterMode(false); setResetMode(false); setRegistrationComplete(false); setMessage(""); }}><UserRound size={17} /><span>Teacher</span></button>
        <button type="button" role="tab" aria-selected={role === "admin"} className={`admin-tab ${role === "admin" ? "active" : ""} ${modeClass}`} style={tabStyle(appearance.adminColor, 1)} onClick={() => { setRole("admin"); setRegisterMode(false); setResetMode(false); setRegistrationComplete(false); setMessage(""); }}><ShieldCheck size={17} /><span>Administrator</span></button>
      </div>}
      {registerMode && role === "user" && <label className="britech-auth-field">Full name<input autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Jane Teacher" /></label>}
      {registerMode && role === "user" && <label className="britech-auth-field">Phone number<input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="0712 345 678 or 0112 345 678" /></label>}
      <label className="britech-auth-field">Email address <span className="optional">(required for sign-in, receipts and purchased documents)</span><input type="email" name="email" autoComplete="username" required id="britech-auth-email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@school.ac.ke" /></label>
      {registerMode && role === "user" && <label className="britech-auth-field">Referral code <span className="optional">(optional)</span><input value={referralCode} onChange={e => setReferralCode(e.target.value)} placeholder="Enter code if you have one" /></label>}
      {!registerMode && !resetMode && <label className="britech-auth-field">Password<span className="britech-password-wrap"><input type={showPassword ? "text" : "password"} name="password" autoFocus={registrationComplete} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => setCapsLock(e.getModifierState?.("CapsLock") ?? false)} onKeyUp={e => setCapsLock(e.getModifierState?.("CapsLock") ?? false)} placeholder="Enter your password" readOnly={mustChangePassword} /><button type="button" className="britech-password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>{capsLock && <span className="britech-caps-warning" role="alert">Caps Lock is ON — passwords are case-sensitive.</span>}</label>}
      {mustChangePassword && <><label className="britech-auth-field">New password<input type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="At least 8 characters" /></label><label className="britech-auth-field">Confirm new password<input type="password" autoComplete="new-password" value={confirmNewPassword} onChange={e => setConfirmNewPassword(e.target.value)} placeholder="Re-enter your new password" /></label>{newPassword && <div className="britech-strength" aria-live="polite"><span style={{ width: `${Math.min(100, newPassword.length * 9 + (/[A-Z]/.test(newPassword) ? 15 : 0) + (/[0-9]/.test(newPassword) ? 15 : 0) + (/[^A-Za-z0-9]/.test(newPassword) ? 15 : 0))}%` }} /><small>{newPassword.length < 8 ? "Too short — at least 8 characters" : /[A-Z]/.test(newPassword) && /[0-9]/.test(newPassword) ? "Strong password ✓" : "Good — add a capital letter or number to make it stronger"}</small></div>}</>}
      {resetMode && <><label className="britech-auth-field">Email reset code<input inputMode="text" autoComplete="one-time-code" value={resetToken} onChange={e => setResetToken(e.target.value)} placeholder="Paste the 48-character code from email" /></label><label className="britech-auth-field">New password<input type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="At least 8 characters" /></label><label className="britech-auth-field">Confirm new password<input type="password" autoComplete="new-password" value={confirmNewPassword} onChange={e => setConfirmNewPassword(e.target.value)} placeholder="Re-enter your new password" /></label></>}
      {message && <p className="britech-auth-message" role="status">{message}</p>}
      <div className="britech-auth-actions">{mustChangePassword ? <Button type="submit" className={`britech-auth-primary teacher-submit ${modeClass}`} style={tabStyle(appearance.registerColor, 2)} disabled={busy || newPassword.length < 8 || !confirmNewPassword}>{busy ? "Saving password…" : "Set new password and continue"}</Button> : resetMode ? <><Button type="submit" className={`britech-auth-primary teacher-submit ${modeClass}`} style={tabStyle(appearance.registerColor, 2)} disabled={busy || !email || resetToken.length !== 48 || newPassword.length < 8 || !confirmNewPassword}>{busy ? "Resetting password…" : "Save new password"}</Button><Button type="button" variant="outline" className={`britech-auth-secondary ${modeClass}`} disabled={busy || !email} onClick={requestResetCode}>Resend reset code</Button></> : registerMode ? <Button type="submit" className={`britech-auth-primary teacher-submit ${modeClass}`} style={tabStyle(appearance.registerColor, 2)} disabled={busy || !email || !name || !phone || role !== "user"}>{busy ? "Creating account…" : "Create teacher account"}</Button> : <><Button type="submit" className={`britech-auth-primary ${role === "admin" ? "admin-submit" : "teacher-submit"} ${modeClass}`} style={tabStyle(appearance.signInColor, 3)} disabled={busy || !email || !password}>{busy ? "Signing in…" : `Sign in as ${role === "admin" ? "administrator" : "teacher"}`}</Button><Button type="button" variant="outline" className={`britech-auth-secondary ${modeClass}`} style={tabStyle(appearance.resetColor, 4)} disabled={busy || !email} onClick={requestPassword}>{registrationComplete ? "Resend temporary password" : "Email me a temporary password"}</Button></>}</div>
      <div className="britech-auth-bottom">{!resetMode && !mustChangePassword && role === "user" && <button type="button" className={`auth-mode-tab ${modeClass}`} style={tabStyle(appearance.registerColor)} onClick={() => { setRegisterMode(!registerMode); setRegistrationComplete(false); setRegistrationEmailSent(true); setMessage(""); }}>{registerMode ? "Already registered? Sign in" : "New to BRITECH? Create a teacher account"}</button>}
      {!registerMode && !resetMode && !mustChangePassword && <button type="button" className={`auth-mode-tab ${modeClass}`} style={tabStyle(appearance.resetColor)} onClick={requestResetCode}>Forgot your password? Reset it</button>}
      {resetMode && <button type="button" className={`auth-mode-tab ${modeClass}`} onClick={() => { setResetMode(false); setMessage(""); }}>Back to sign in</button>}
</div>
      <div className="britech-auth-foot"><BookOpen size={14} /> Made for Kenya's Competency-Based Education</div>
      <p className="britech-auth-security">You will stay signed in on this device until you log out. Passwords are securely hashed. Reset codes expire after 30 minutes and can only be used once.</p>
    </form>
  </div>;
}
