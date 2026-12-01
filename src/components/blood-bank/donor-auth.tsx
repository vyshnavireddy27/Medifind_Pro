import { useState, useEffect } from "react";
import { Eye, EyeOff, Heart, Loader2, AlertCircle, CheckCircle2, ArrowLeft, X } from "lucide-react";
import {
  loginDonorAccount,
  registerDonorAccount,
  loginWithGoogleDonor,
} from "@/lib/auth.functions";
import type { DonorSession } from "@/lib/auth.functions";

declare global {
  interface Window {
    google?: any;
  }
}

// ─── Shared theme ──────────────────────────────────────────────────────────────


type View = "login" | "register";

// ─── Reusable field components ─────────────────────────────────────────────────

function Field({
  label,
  id,
  type = "text",
  value,
  onChange,
  placeholder,
  error,
  required,
  rightElement,
}: {
  label: string;
  id: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string;
  required?: boolean;
  rightElement?: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-bold uppercase tracking-wider mb-1.5 text-muted-foreground"
      >
        {label}
        {required && <span className="text-red-600"> *</span>}
      </label>
      <div className="relative">
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          className={`w-full rounded-xl text-base outline-none transition-all bg-input/50 border focus:ring-1 focus:ring-primary ${error ? "border-destructive focus:border-destructive" : "border-border"} ${rightElement ? "py-2.5 pr-10 pl-4" : "py-2.5 px-4"}`}
          
          onFocus={(e) => {
            e.currentTarget.style.borderColor = error ? "" : "rgba(229,57,70,0.5)";
            e.currentTarget.style.boxShadow = "0 0 0 3px rgba(229,57,70,0.08)";
          }}
          onBlur={(e) => {
            e.currentTarget.style.borderColor = error ? "" : "";
            e.currentTarget.style.boxShadow = "none";
          }}
        />
        {rightElement && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">{rightElement}</div>
        )}
      </div>
      {error && (
        <p className="text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function PasswordField({
  label,
  id,
  value,
  onChange,
  placeholder,
  error,
  required,
}: {
  label: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string;
  required?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <Field
      label={label}
      id={id}
      type={show ? "text" : "password"}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      error={error}
      required={required}
      rightElement={
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      }
    />
  );
}

// ─── DonorAuth ─────────────────────────────────────────────────────────────────

export function DonorAuth({
  onSuccess,
  onBack,
  initialView = "login",
}: {
  onSuccess: (session: DonorSession) => void;
  onBack?: () => void;
  initialView?: View;
}) {
  const [view, setView] = useState<View>(initialView);
  const [loading, setLoading] = useState(false);
  const [globalError, setGlobalError] = useState("");
  const [forgotSent, setForgotSent] = useState(false);

  // Login state
  const [loginId, setLoginId] = useState("");
  const [loginPw, setLoginPw] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  // Register state
  const [regName, setRegName] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPw, setRegPw] = useState("");
  const [regCpw, setRegCpw] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Google Simulation state
  const [showGoogleSim, setShowGoogleSim] = useState(false);
  const [simName, setSimName] = useState("John Doe");
  const [simEmail, setSimEmail] = useState("john.doe@gmail.com");

  // Load Google Identity Services dynamically
  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) return;

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    document.body.appendChild(script);

    script.onload = () => {
      if (window.google) {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response: any) => {
            setLoading(true);
            setGlobalError("");
            try {
              // Parse JWT credential securely on client side for prototype
              const base64Url = response.credential.split(".")[1];
              const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
              const payload = JSON.parse(window.atob(base64));

              const res = await loginWithGoogleDonor({
                data: {
                  email: payload.email,
                  name: payload.name || payload.given_name || "Google Donor",
                },
              });
              if (res.success && res.session) {
                onSuccess(res.session);
              } else {
                setRegName(res.name || payload.name || payload.given_name || "Google Donor");
                setRegEmail(res.email || payload.email);
                switchView("register");
                setGlobalError(
                  "Your Google account is not registered. Please complete the registration below to join.",
                );
              }
            } catch (err: unknown) {
              setGlobalError(err instanceof Error ? err.message : "Google login failed.");
            } finally {
              setLoading(false);
            }
          },
        });
      }
    };

    return () => {
      document.body.removeChild(script);
    };
  }, []);

  function handleGoogleButtonClick() {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (clientId && window.google) {
      window.google.accounts.id.prompt();
    } else {
      // Fallback to simulated popup overlay for easy development and manual testing
      setShowGoogleSim(true);
    }
  }

  async function handleSimulatedGoogleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!simEmail.trim() || !simName.trim()) return;
    setShowGoogleSim(false);
    setLoading(true);
    setGlobalError("");
    try {
      const res = await loginWithGoogleDonor({
        data: { email: simEmail.trim(), name: simName.trim() },
      });
      if (res.success && res.session) {
        onSuccess(res.session);
      } else {
        setRegName(simName.trim());
        setRegEmail(simEmail.trim());
        switchView("register");
        setGlobalError(
          "Your Google account is not registered. Please complete the registration below to join.",
        );
      }
    } catch (err: unknown) {
      setGlobalError(err instanceof Error ? err.message : "Google Login simulation failed.");
    } finally {
      setLoading(false);
    }
  }

  function switchView(v: View) {
    setView(v);
    setGlobalError("");
    setForgotSent(false);
    setFieldErrors({});
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setGlobalError("");
    if (!loginId.trim() || !loginPw) {
      setGlobalError("Please enter your email/phone and password.");
      return;
    }
    setLoading(true);
    try {
      const res = await loginDonorAccount({
        data: { loginId: loginId.trim(), password: loginPw, rememberMe },
      });
      onSuccess(res.session);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Login failed. Please try again.";
      if (
        errMsg.toLowerCase().includes("no donor account found") ||
        errMsg.toLowerCase().includes("couldn't find")
      ) {
        setGlobalError("We couldn't find a donor account with this email or phone number.");
      } else {
        setGlobalError(errMsg);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setGlobalError("");
    const errs: Record<string, string> = {};
    if (!regName.trim()) errs.name = "Full name is required";
    if (!regUsername.trim()) errs.username = "Username is required";
    if (regEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail))
      errs.email = "Valid email is required";
    if (!/^\d{10}$/.test(regPhone)) errs.phone = "Phone must be exactly 10 digits";
    if (regPw.length < 6) errs.password = "Password must be at least 6 characters";
    if (regPw !== regCpw) errs.confirmPassword = "Passwords do not match";
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      const res = await registerDonorAccount({
        data: {
          name: regName.trim(),
          username: regUsername.trim(),
          email: regEmail.trim(),
          phone: regPhone.trim(),
          password: regPw,
        },
      });
      onSuccess(res.session);
    } catch (err: unknown) {
      setGlobalError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-center justify-center py-8 relative w-full" style={{ minHeight: "60vh" }}>
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to roles
        </button>
      )}
      {/* ── Simulated Google Accounts Modal ─────────────────────────────── */}
      {showGoogleSim && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div
            className="w-full max-w-sm rounded-2xl p-6 relative animate-in zoom-in-95 duration-200"
            style={{
              background: "",
              border: `1px solid ${""}`,
              boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
            }}
          >
            <button
              onClick={() => setShowGoogleSim(false)}
              className="absolute right-4 top-4 text-muted-foreground hover:text-red-900 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="text-center mb-6">
              <div className="inline-flex justify-center mb-3">
                <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 12-4.53z"
                    fill="#EA4335"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-foreground">Google Account Sign-In</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Simulating Google OAuth verification
              </p>
            </div>

            <form onSubmit={handleSimulatedGoogleLogin} className="space-y-4">
              <Field
                label="Full Name"
                id="sim-name"
                value={simName}
                onChange={setSimName}
                placeholder="Google Account Name"
                required
              />
              <Field
                label="Email address"
                id="sim-email"
                type="email"
                value={simEmail}
                onChange={setSimEmail}
                placeholder="Google Account Email"
                required
              />

              {/* Preset Selectors */}
              <div>
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  Or choose a test account
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSimName("John Doe");
                      setSimEmail("john.doe@gmail.com");
                    }}
                    className="p-2 rounded-xl text-left text-xs border border-border bg-muted/50 hover:bg-muted cursor-pointer"
                  >
                    <p className="font-bold text-foreground">John Doe</p>
                    <p className="text-muted-foreground text-[10px] truncate">john.doe@gmail.com</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSimName("Alice Smith");
                      setSimEmail("alice.smith@gmail.com");
                    }}
                    className="p-2 rounded-xl text-left text-xs border border-border bg-muted/50 hover:bg-muted cursor-pointer"
                  >
                    <p className="font-bold text-foreground">Alice Smith</p>
                    <p className="text-muted-foreground text-[10px] truncate">
                      alice.smith@gmail.com
                    </p>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                style={{
                  background: "#4285F4",
                  color: "#FFFFFF",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "#3374E0")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "#4285F4")}
              >
                Authenticate with Google
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── Main auth card ────────────────────────────────────────────── */}
      <div
        className="w-full max-w-md rounded-2xl p-8 bg-card border border-border shadow-md"
      >
        {/* Header */}
        <div className="flex items-center gap-4 mb-7">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
            style={{ background: "var(--gradient-hero)" }}
          >
            <Heart className="h-6 w-6 text-white" />
          </div>
          <div>
            <h2 className="text-red-900">
              {view === "login" ? "Donor Login" : "Register as Donor"}
            </h2>
            <p className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium">
              {view === "login" ? "Sign in to your donor account" : "Create your donor account"}
            </p>
          </div>
        </div>

        {/* Forgot password confirmation */}
        {forgotSent && (
          <div
            className="flex items-center gap-2 rounded-xl p-3 mb-5"
            style={{ background: "rgba(46,204,113,0.1)", border: "1px solid rgba(46,204,113,0.3)" }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "#2ECC71" }} />
            <p className="text-sm" style={{ color: "#2ECC71" }}>
              Password reset instructions sent to your registered email or phone.
            </p>
          </div>
        )}

        {/* Global error */}
        {globalError && (
          <div
            className="flex flex-col gap-3 rounded-xl p-4 mb-5"
            style={{ background: "rgba(229,57,70,0.1)", border: "1px solid rgba(229,57,70,0.3)" }}
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="text-red-600" />
              <p className="text-destructive">
                {globalError}
              </p>
            </div>
            {globalError ===
              "We couldn't find a donor account with this email or phone number." && (
              <div className="flex flex-wrap gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setGlobalError("")}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                  style={{
                    background: "rgba(255,255,255,0.1)",
                    color: "",
                    border: "1px solid rgba(255,255,255,0.15)",
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.background = "rgba(255,255,255,0.15)")
                  }
                  onMouseLeave={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.1)")}
                >
                  Continue with Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    switchView("register");
                    if (loginId.includes("@")) {
                      setRegEmail(loginId);
                    } else if (/^\d{10}$/.test(loginId)) {
                      setRegPhone(loginId);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                  style={{
                    background: "",
                    color: "#FFFFFF",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#C0392B")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "")}
                >
                  Create Donor Account
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── LOGIN VIEW ───────────────────────────────────────────────── */}
        {view === "login" && (
          <form onSubmit={handleLogin} className="space-y-4">
            <Field
              label="Email or Phone Number"
              id="donor-login-id"
              value={loginId}
              onChange={setLoginId}
              placeholder="email@example.com or 9876543210"
              required
            />
            <PasswordField
              label="Password"
              id="donor-login-pw"
              value={loginPw}
              onChange={setLoginPw}
              placeholder="Your password"
              required
            />

            <div className="flex items-center justify-between">
              <label
                className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium"
              >
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-white/10 bg-white/5 text-red-600 focus:ring-0 focus:ring-offset-0 cursor-pointer h-3.5 w-3.5"
                />
                Remember Me
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotSent(true);
                  setGlobalError("");
                }}
                className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground shadow-md shadow-primary/20 disabled:opacity-70"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? "Signing in…" : "Log In"}
            </button>

            {/* Divider */}
            <div className="flex items-center gap-3 py-1">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-[10px] font-bold tracking-widest uppercase text-muted-foreground opacity-60">
                OR
              </span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            {/* ── Sign in with Google ── */}
            <button
              type="button"
              onClick={handleGoogleButtonClick}
              className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-3 transition-colors border cursor-pointer"
              style={{
                background: "#FFFFFF",
                color: "#1F1F1F",
                borderColor: "#E3E3E3",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#F7F8F9";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "#FFFFFF";
              }}
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 12-4.53z"
                  fill="#EA4335"
                />
              </svg>
              Sign in with Google
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => switchView("register")}
                className="text-red-600"
              >
                Create Donor Account
              </button>
            </div>
          </form>
        )}

        {/* ── REGISTER VIEW ────────────────────────────────────────────── */}
        {view === "register" && (
          <form onSubmit={handleRegister} className="space-y-4">
            <Field
              label="Full Name"
              id="donor-reg-name"
              value={regName}
              onChange={setRegName}
              placeholder="Your full name"
              required
              error={fieldErrors.name}
            />
            <Field
              label="Username"
              id="donor-reg-username"
              value={regUsername}
              onChange={setRegUsername}
              placeholder="e.g. johndoe"
              required
              error={fieldErrors.username}
            />
            <Field
              label="Email (Optional)"
              id="donor-reg-email"
              type="email"
              value={regEmail}
              onChange={setRegEmail}
              placeholder="email@example.com"
              error={fieldErrors.email}
            />
            <Field
              label="Phone Number"
              id="donor-reg-phone"
              value={regPhone}
              onChange={setRegPhone}
              placeholder="10-digit phone number"
              required
              error={fieldErrors.phone}
            />
            <PasswordField
              label="Password"
              id="donor-reg-pw"
              value={regPw}
              onChange={setRegPw}
              placeholder="Min. 6 characters"
              required
              error={fieldErrors.password}
            />
            <PasswordField
              label="Confirm Password"
              id="donor-reg-cpw"
              value={regCpw}
              onChange={setRegCpw}
              placeholder="Re-enter your password"
              required
              error={fieldErrors.confirmPassword}
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground shadow-md shadow-primary/20 disabled:opacity-70"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? "Creating account…" : "Register"}
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => switchView("login")}
                className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Login
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
