import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  FileStack,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { extractApiError } from "../services/api";
import {
  getPasswordRequirements,
  validateEmail,
  validatePassword,
} from "../utils/validators";

interface AuthPageProps {
  mode: "login" | "register";
}

export function AuthPage({ mode }: AuthPageProps) {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const { login, register, sessionExpired, clearSessionExpired } = useAuth();
  const { showToast } = useToast();
  const prefersReducedMotion = useReducedMotion();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [touchedSubmit, setTouchedSubmit] = useState(false);

  const passwordChecks = useMemo(() => getPasswordRequirements(password), [password]);

  const emailError = touchedSubmit ? validateEmail(email) : null;
  const passwordError = useMemo(() => {
    if (!touchedSubmit) return null;
    if (isRegister) return validatePassword(password);
    return password ? null : "Password is required.";
  }, [touchedSubmit, isRegister, password]);

  const confirmError = useMemo(() => {
    if (!touchedSubmit || !isRegister) return null;
    if (!confirmPassword) return "Please confirm your password.";
    if (confirmPassword !== password) return "Passwords do not match.";
    return null;
  }, [touchedSubmit, isRegister, confirmPassword, password]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouchedSubmit(true);
    setErrorMessage(null);
    clearSessionExpired();

    const currentEmailErr = validateEmail(email);
    const currentPasswordErr = isRegister
      ? validatePassword(password)
      : password
      ? null
      : "Password is required.";
    const currentConfirmErr =
      isRegister && password !== confirmPassword
        ? "Password and confirm password do not match."
        : isRegister && !confirmPassword
        ? "Please confirm your password."
        : null;

    if (currentEmailErr || currentPasswordErr || currentConfirmErr) {
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register(email.trim(), password, confirmPassword);
        showToast({
          title: "Account created",
          description: "Welcome to TextAnalyzer AI.",
          variant: "success",
        });
      } else {
        await login(email.trim(), password);
        showToast({
          title: "Signed in",
          description: "Redirecting to your analysis workspace.",
          variant: "success",
        });
      }
      navigate("/dashboard", { replace: true });
    } catch (err) {
      const apiErr = extractApiError(err);
      setErrorMessage(apiErr.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-2">
      {/* Form Column (first on mobile) */}
      <div className="flex min-h-screen flex-col justify-center px-4 py-10 sm:px-8 lg:px-14">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="mx-auto w-full max-w-md"
        >
          <div className="mb-8 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900">
                TextAnalyzer AI
              </span>
              <p className="text-xs text-slate-500">Intelligent Multi-Text Synthesis</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {isRegister ? "Create your account" : "Sign in to your workspace"}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {isRegister
                ? "Analyze ten structured texts at once and preserve your insights securely."
                : "Enter your credentials to access the analysis dashboard and history."}
            </p>

            {sessionExpired && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Your session has expired. Please sign in again to continue.</span>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-sm font-medium text-slate-700"
                >
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="analyst@company.com"
                  aria-invalid={Boolean(emailError)}
                  className={`mt-1.5 w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                    emailError
                      ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                      : "border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20"
                  }`}
                />
                {emailError && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600">{emailError}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-medium text-slate-700"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={isRegister ? "new-password" : "current-password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    aria-invalid={Boolean(passwordError)}
                    className={`w-full rounded-lg border py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                      passwordError
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                        : "border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {passwordError && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600">{passwordError}</p>
                )}

                {isRegister && (
                  <ul className="mt-2.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {passwordChecks.map((check) => (
                      <li
                        key={check.id}
                        className={`flex items-center gap-1.5 text-xs ${
                          check.met ? "text-emerald-700" : "text-slate-500"
                        }`}
                      >
                        <Check
                          className={`h-3.5 w-3.5 ${
                            check.met ? "text-emerald-600" : "text-slate-300"
                          }`}
                          aria-hidden="true"
                        />
                        <span>{check.label}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {isRegister && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Confirm password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="auth-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      aria-invalid={Boolean(confirmError)}
                      className={`w-full rounded-lg border py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                        confirmError
                          ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                          : "border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                      }
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {confirmError && (
                    <p className="mt-1.5 text-xs font-medium text-rose-600">{confirmError}</p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-65"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {submitting
                  ? isRegister
                    ? "Creating account..."
                    : "Signing in..."
                  : isRegister
                  ? "Create Account"
                  : "Sign In"}
              </button>
            </form>

            <div className="mt-5 border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
              {isRegister ? (
                <>
                  Already have an account?{" "}
                  <Link
                    to="/login"
                    className="font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    Sign in
                  </Link>
                </>
              ) : (
                <>
                  Need an account?{" "}
                  <Link
                    to="/register"
                    className="font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    Register
                  </Link>
                </>
              )}
            </div>
          </div>

          <p className="mt-4 text-center text-xs text-slate-500">
            Submitted texts are securely processed via Google Gemini AI and stored per user account.
          </p>
        </motion.div>
      </div>

      {/* Product Explanation Column */}
      <div className="flex flex-col justify-center border-t border-slate-200 bg-white px-6 py-12 sm:px-10 lg:border-l lg:border-t-0 lg:px-14">
        <div className="mx-auto max-w-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Enterprise-Ready Text Intelligence
          </span>

          <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Turn ten lengthy text reports into one crisp executive brief.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            Built for customer feedback, employee surveys, product reviews, bug reports, and
            qualitative research. Eliminate manual reading overload with strict input validation
            and concise ≤100-word synthesis.
          </p>

          <div className="mt-8 space-y-4">
            <div className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm border border-slate-200">
                <FileStack className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  1. Structured 10-Text Input
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Submit 10 distinct entries (150–250 words each; 1,500–2,500 total words) with
                  real-time token counting on both client and server.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm border border-slate-200">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  2. Combined Gemini Synthesis
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Detects recurring themes, overall tone, and actionable takeaways inside one
                  verified analysis strictly capped at 100 words.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm border border-slate-200">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  3. Persistent User-Isolated History
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  HttpOnly cookie sessions, CSRF protection, and relational PostgreSQL storage keep
                  your analyses searchable across sessions.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
