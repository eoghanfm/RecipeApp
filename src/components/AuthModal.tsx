"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import type { AuthModalMode } from "@/components/AuthProvider";
import {
  isIdentityAlreadyExistsError,
  linkGoogleIdentity,
  signInWithEmailPassword,
  signInWithGoogleOAuth,
  signOutUser,
  signUpWithEmailPassword,
  upgradeGuestWithEmailPassword,
} from "@/lib/auth";

interface AuthModalProps {
  open: boolean;
  initialMode: AuthModalMode;
  initialNotice: string | null;
  nextPath?: string;
  user: User | null;
  onClose: () => void;
}

export function AuthModal({
  open,
  initialMode,
  initialNotice,
  nextPath,
  user,
  onClose,
}: AuthModalProps) {
  if (!open) return null;
  return (
    <AuthModalContent
      initialMode={initialMode}
      initialNotice={initialNotice}
      nextPath={nextPath}
      user={user}
      onClose={onClose}
    />
  );
}

function getUserDisplayProvider(user: User): string {
  const providers = user.app_metadata?.providers;
  if (Array.isArray(providers) && providers.includes("google")) {
    return "Google";
  }
  if (user.app_metadata?.provider === "google") {
    return "Google";
  }
  return "Email";
}

function AuthModalContent({
  initialMode,
  initialNotice,
  nextPath,
  user,
  onClose,
}: Omit<AuthModalProps, "open">) {
  const router = useRouter();
  const isAnonymous = Boolean(user?.is_anonymous);
  const isPermanent = Boolean(user && !user.is_anonymous);

  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialNotice);
  const [alreadyExistsPrompt, setAlreadyExistsPrompt] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [busy, onClose]);

  async function handleGoogleAction() {
    setBusy(true);
    setError(null);
    setAlreadyExistsPrompt(false);

    try {
      if (mode === "upgrade" && isAnonymous) {
        await linkGoogleIdentity(nextPath);
      } else {
        await signInWithGoogleOAuth(nextPath);
      }
    } catch (err) {
      if (isIdentityAlreadyExistsError(err)) {
        setAlreadyExistsPrompt(true);
        setError(
          "That Google account already exists. Switch to Sign In below to access your existing account.",
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Could not start Google sign-in.",
        );
      }
      setBusy(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Enter both your email and password.");
      return;
    }

    if (mode === "upgrade" && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setBusy(true);
    setError(null);
    setAlreadyExistsPrompt(false);
    setSuccessMessage(null);

    try {
      if (mode === "signin") {
        await signInWithEmailPassword(trimmedEmail, password);
        router.refresh();
        onClose();
        return;
      }

      if (isAnonymous) {
        const result = await upgradeGuestWithEmailPassword(
          trimmedEmail,
          password,
          nextPath,
        );
        if (result.requiresEmailConfirmation) {
          setSuccessMessage(
            `Check ${trimmedEmail} for a confirmation link to finish saving your guest recipes to this account.`,
          );
          setBusy(false);
          return;
        }
        router.refresh();
        onClose();
        return;
      }

      const result = await signUpWithEmailPassword(
        trimmedEmail,
        password,
        nextPath,
      );
      if (result.requiresEmailConfirmation) {
        setSuccessMessage(
          `Check ${trimmedEmail} for a confirmation link to activate your account.`,
        );
        setBusy(false);
        return;
      }

      router.refresh();
      onClose();
    } catch (err) {
      if (mode === "upgrade" && isIdentityAlreadyExistsError(err)) {
        setAlreadyExistsPrompt(true);
        setError(
          "An account with this email already exists. Try signing in with Google or your password instead.",
        );
      } else {
        setError(
          err instanceof Error ? err.message : "Authentication failed.",
        );
      }
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    setError(null);
    try {
      await signOutUser();
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign out.");
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:pb-5">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="auth-modal-title"
            className="text-lg font-bold text-stone-950"
          >
            {isPermanent
              ? "Account"
              : mode === "signin"
                ? "Sign in"
                : isAnonymous
                  ? "Save Your Account"
                  : "Create Account"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close account modal"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isPermanent && user ? (
          <div className="mt-4 space-y-5">
            <div className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-stone-950 text-base font-bold text-white">
                {(user.email?.[0] ?? "U").toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-stone-950">
                  {user.email ?? "Signed in"}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Signed in with {getUserDisplayProvider(user)}</span>
                </p>
              </div>
            </div>

            <p className="text-sm text-stone-600">
              Your recipes, shopping list, and meal photos are synced across
              devices, and you can publish shareable recipe links.
            </p>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={busy}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-3 text-base font-semibold text-stone-900 transition-colors hover:bg-stone-100 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-4">
            {isAnonymous && (
              <div className="flex items-center gap-2 rounded-xl bg-stone-100 px-3 py-2 text-xs font-medium text-stone-700">
                <UserIcon className="h-4 w-4 shrink-0 text-stone-500" />
                <span>
                  {mode === "upgrade"
                    ? "Guest session active — upgrading keeps all your saved recipes."
                    : "Guest session active — signing in switches to your existing account."}
                </span>
              </div>
            )}

            {successMessage ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <p>{successMessage}</p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex min-h-12 w-full items-center justify-center rounded-xl bg-stone-950 text-base font-semibold text-white"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                {error && (
                  <div
                    role="alert"
                    className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-950"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                        aria-hidden="true"
                      />
                      <span>{error}</span>
                    </div>
                    {alreadyExistsPrompt && mode === "upgrade" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("signin");
                          setAlreadyExistsPrompt(false);
                          setError(null);
                        }}
                        className="inline-flex min-h-9 items-center rounded-lg bg-stone-950 px-3 text-xs font-semibold text-white hover:bg-stone-800"
                      >
                        Switch to Sign In
                      </button>
                    )}
                  </div>
                )}

                {/* Primary Google CTA */}
                <button
                  type="button"
                  onClick={() => void handleGoogleAction()}
                  disabled={busy}
                  className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-stone-950 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-stone-800 active:bg-stone-900 disabled:opacity-60"
                >
                  {busy ? (
                    <Loader2
                      className="h-5 w-5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <GoogleIcon />
                  )}
                  <span>Continue with Google</span>
                </button>

                <div className="relative flex items-center py-0.5">
                  <div className="flex-1 border-t border-stone-200" />
                  <span className="px-3 text-xs font-medium text-stone-400">
                    or email
                  </span>
                  <div className="flex-1 border-t border-stone-200" />
                </div>

                {/* Secondary Email & Password form */}
                <form onSubmit={handleEmailSubmit} className="space-y-3">
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={busy}
                    placeholder="Email address"
                    aria-label="Email address"
                    className="min-h-12 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 text-base text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:bg-white focus:outline-none"
                  />
                  <input
                    type="password"
                    autoComplete={
                      mode === "signin" ? "current-password" : "new-password"
                    }
                    required
                    minLength={mode === "upgrade" ? 6 : undefined}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={busy}
                    placeholder={
                      mode === "upgrade"
                        ? "Create password (6+ chars)"
                        : "Password"
                    }
                    aria-label="Password"
                    className="min-h-12 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 text-base text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-3 text-base font-semibold text-stone-950 transition-colors hover:bg-stone-100 disabled:opacity-60"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {mode === "signin"
                        ? "Sign in with Email"
                        : isAnonymous
                          ? "Save Account with Email"
                          : "Create Account with Email"}
                    </span>
                  </button>
                </form>

                {/* Mode switcher */}
                <div className="pt-1 text-center">
                  {mode === "upgrade" ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("signin");
                        setError(null);
                        setAlreadyExistsPrompt(false);
                      }}
                      className="min-h-10 text-sm font-medium text-stone-600 hover:text-stone-950"
                    >
                      Already have an account?{" "}
                      <span className="font-semibold text-stone-950 underline">
                        Sign in
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("upgrade");
                        setError(null);
                        setAlreadyExistsPrompt(false);
                      }}
                      className="min-h-10 text-sm font-medium text-stone-600 hover:text-stone-950"
                    >
                      {isAnonymous
                        ? "Want to keep your guest recipes? "
                        : "New here? "}
                      <span className="font-semibold text-stone-950 underline">
                        {isAnonymous ? "Upgrade guest account" : "Create account"}
                      </span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.92 2.29-1.97 3l3.18 2.47c1.86-1.71 2.93-4.23 2.93-7.21 0-.42-.04-.84-.12-1.24Z"
      />
      <path
        fill="currentColor"
        d="M12.17 21.5c2.65 0 4.88-.88 6.51-2.38l-3.18-2.47c-.88.59-2 .94-3.33.94-2.56 0-4.73-1.73-5.51-4.05H3.38v2.55A9.83 9.83 0 0 0 12.17 21.5Z"
      />
      <path
        fill="currentColor"
        d="M6.66 13.54a5.9 5.9 0 0 1 0-3.79V7.2H3.38a9.84 9.84 0 0 0 0 8.89l3.28-2.55Z"
      />
      <path
        fill="currentColor"
        d="M12.17 5.7c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 2.77 14.82 1.8 12.17 1.8A9.83 9.83 0 0 0 3.38 7.2l3.28 2.55c.78-2.32 2.95-4.05 5.51-4.05Z"
      />
    </svg>
  );
}
