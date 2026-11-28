"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Loader2, Trash2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  deleteMealLog,
  formatCookedDate,
  listAllMealLogs,
  type MealLogItem,
} from "@/lib/mealLogs";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export function CookedGallery() {
  const configured = isSupabaseConfigured();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [logs, setLogs] = useState<MealLogItem[]>([]);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;

    async function load() {
      try {
        const data = await listAllMealLogs();
        if (!cancelled) {
          setLogs(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load meal logs.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [configured, reloadCount, userId]);

  async function handleDelete(log: MealLogItem) {
    setDeletingId(log.id);
    setError(null);
    try {
      await deleteMealLog(log);
      setLogs((prev) => prev.filter((item) => item.id !== log.id));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete meal log.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-stone-950">
          Cooked
        </h1>
        <p className="text-sm text-stone-600">
          Photos and tweak notes from meals you&apos;ve made.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setError(null);
              setReloadCount((c) => c + 1);
            }}
            className="shrink-0 font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-stone-200 bg-white"
            />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-10 text-center">
          <p className="text-base font-semibold text-stone-950">
            No meals logged yet
          </p>
          <p className="mt-1 text-sm text-stone-500">
            Log a photo after Cook Mode or from any recipe page to build your
            cooking journal.
          </p>
        </section>
      ) : (
        <ul className="space-y-4">
          {logs.map((log) => {
            const isConfirming = confirmDeleteId === log.id;
            const isDeleting = deletingId === log.id;

            return (
              <li
                key={log.id}
                className="overflow-hidden rounded-2xl border border-stone-200 bg-white"
              >
                {log.signedPhotoUrl ? (
                  <Link href={`/recipes/${log.recipe_id}`} className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={log.signedPhotoUrl}
                      alt={log.recipeTitle ?? "Logged meal"}
                      loading="lazy"
                      className="aspect-[4/3] w-full bg-stone-100 object-cover"
                    />
                  </Link>
                ) : (
                  <div className="flex aspect-[4/3] w-full items-center justify-center bg-stone-100 text-sm text-stone-500">
                    Photo unavailable
                  </div>
                )}

                <div className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/recipes/${log.recipe_id}`}
                        className="block truncate text-base font-bold text-stone-950 hover:underline"
                      >
                        {log.recipeTitle ?? "View Recipe"}
                      </Link>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-stone-500">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{formatCookedDate(log.cooked_at)}</span>
                      </p>
                    </div>

                    {isConfirming ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isDeleting}
                          className="min-h-9 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(log)}
                          disabled={isDeleting}
                          className="flex min-h-9 items-center gap-1 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                        >
                          {isDeleting && (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          )}
                          <span>Delete</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(log.id)}
                        aria-label="Delete meal log"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-stone-400 transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {log.notes && (
                    <p className="text-sm leading-relaxed text-stone-700">
                      {log.notes}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
