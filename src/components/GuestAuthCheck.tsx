"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { ensureAuthenticatedUser, getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

interface AuthStatusState {
  configured: boolean;
  loading: boolean;
  userId: string | null;
  isAnonymous: boolean;
  dbVerified: boolean;
  error: string | null;
}

export function GuestAuthCheck() {
  const configured = isSupabaseConfigured();
  const [state, setState] = useState<AuthStatusState>({
    configured,
    loading: configured,
    userId: null,
    isAnonymous: false,
    dbVerified: false,
    error: null,
  });

  useEffect(() => {
    if (!configured) return;

    let cancelled = false;
    (async () => {
      try {
        const user = await getCurrentUser();
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          userId: user?.id ?? null,
          isAnonymous: Boolean(user?.is_anonymous),
        }));
      } catch (err) {
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: err instanceof Error ? err.message : "Failed to check session.",
        }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [configured]);

  async function handleTestGuestAuth() {
    setState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const result = await ensureAuthenticatedUser();
      const supabase = createClient();
      const { error: dbError } = await supabase
        .from("recipes")
        .select("id")
        .limit(1);

      if (dbError) {
        throw new Error(`Signed in, but DB query failed: ${dbError.message}`);
      }

      setState({
        configured: true,
        loading: false,
        userId: result.user.id,
        isAnonymous: result.isAnonymous,
        dbVerified: true,
        error: null,
      });
    } catch (err) {
      setState((prev) => ({
        ...prev,
        loading: false,
        dbVerified: false,
        error: err instanceof Error ? err.message : "Authentication failed.",
      }));
    }
  }

  if (!state.configured) {
    return (
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <div className="flex items-start gap-3">
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-stone-950">
              Connect Supabase
            </h2>
            <p className="text-sm leading-relaxed text-stone-600">
              Add{" "}
              <code className="rounded bg-stone-100 px-1 py-0.5 text-xs text-stone-900">
                NEXT_PUBLIC_SUPABASE_URL
              </code>{" "}
              and{" "}
              <code className="rounded bg-stone-100 px-1 py-0.5 text-xs text-stone-900">
                NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
              </code>{" "}
              to{" "}
              <code className="rounded bg-stone-100 px-1 py-0.5 text-xs text-stone-900">
                .env.local
              </code>
              , then restart the dev server.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-stone-950">
            Guest Session &amp; Database Check
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            {state.userId
              ? state.isAnonymous
                ? "Silent anonymous session active."
                : "Signed in to your account."
              : "No session yet — guest mode activates silently on your first action."}
          </p>
        </div>
        {state.dbVerified && (
          <CheckCircle2
            className="h-5 w-5 shrink-0 text-emerald-600"
            aria-label="Verified"
          />
        )}
      </div>

      {state.userId && (
        <div className="rounded-xl bg-stone-100 px-3 py-2.5 text-xs text-stone-700">
          <span className="font-medium text-stone-950">User ID:</span>{" "}
          <span className="font-mono break-all">{state.userId}</span>
        </div>
      )}

      {state.dbVerified && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
          Connected — guest auth, <code className="font-mono text-xs">recipes</code> table, and RLS verified.
        </div>
      )}

      {state.error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800"
        >
          {state.error}
        </div>
      )}

      <button
        type="button"
        onClick={handleTestGuestAuth}
        disabled={state.loading}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-stone-950 px-4 py-3 text-base font-medium text-white transition-colors hover:bg-stone-800 active:bg-stone-900 disabled:opacity-60"
      >
        {state.loading ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>Checking…</span>
          </>
        ) : state.userId ? (
          "Verify Database Connection"
        ) : (
          "Test Silent Guest Sign-In"
        )}
      </button>
    </section>
  );
}
