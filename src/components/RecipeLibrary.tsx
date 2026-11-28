"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Clock,
  PenLine,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ImportRecipeModal } from "@/components/ImportRecipeModal";
import {
  listMyRecipes,
  saveImportedDraft,
  type Recipe,
  type RecipeDraft,
} from "@/lib/recipes";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const BACKUP_BANNER_DISMISSED_KEY = "recipeapp:backup-banner-dismissed";

export function RecipeLibrary() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const { user, isAnonymous, openAuthModal } = useAuth();
  const userId = user?.id ?? null;

  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return (
        window.sessionStorage.getItem(BACKUP_BANNER_DISMISSED_KEY) === "1"
      );
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;

    async function fetchRecipes() {
      try {
        const data = await listMyRecipes();
        if (!cancelled) {
          setRecipes(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load your recipes.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchRecipes();
    return () => {
      cancelled = true;
    };
  }, [configured, reloadCount, userId]);

  const filteredRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter((recipe) => {
      if (recipe.title.toLowerCase().includes(q)) return true;
      if (recipe.description?.toLowerCase().includes(q)) return true;
      return recipe.ingredients.some((ing) =>
        ing.name.toLowerCase().includes(q),
      );
    });
  }, [recipes, query]);

  function handleImported(draft: RecipeDraft) {
    saveImportedDraft(draft);
    setImportOpen(false);
    router.push("/recipes/new?imported=1");
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-stone-950">
          Recipes
        </h1>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            aria-label="Import from notes or TikTok"
            className="flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-900 transition-colors hover:bg-stone-100"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Import</span>
          </button>
          <Link
            href="/recipes/new"
            className="flex min-h-11 items-center gap-1.5 rounded-xl bg-stone-950 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-stone-800 active:bg-stone-900"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Recipe</span>
          </Link>
        </div>
      </header>

      {!configured && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Add <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
          and{" "}
          <code className="font-mono text-xs">
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
          </code>{" "}
          to <code className="font-mono text-xs">.env.local</code> to save and
          load recipes.
        </div>
      )}

      {!loading && isAnonymous && recipes.length > 0 && !bannerDismissed && (
        <aside className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3">
          <p className="text-xs leading-snug text-stone-700">
            Sign in to back up your recipes across devices and share links.
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => openAuthModal({ mode: "upgrade" })}
              className="min-h-9 rounded-lg bg-stone-950 px-3 text-xs font-semibold text-white transition-colors hover:bg-stone-800"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setBannerDismissed(true);
                try {
                  window.sessionStorage.setItem(
                    BACKUP_BANNER_DISMISSED_KEY,
                    "1",
                  );
                } catch {
                  // Ignore storage errors
                }
              }}
              aria-label="Dismiss backup reminder"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </aside>
      )}

      {recipes.length > 0 && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-stone-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search recipes or ingredients…"
            aria-label="Search recipes"
            className="min-h-12 w-full rounded-xl border border-stone-200 bg-white py-2.5 pr-11 pl-11 text-base text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-800"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 animate-pulse rounded-2xl border border-stone-200 bg-white"
            />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4"
        >
          <p className="text-sm text-red-800">{error}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setError(null);
              setReloadCount((c) => c + 1);
            }}
            className="min-h-10 rounded-xl bg-red-800 px-3.5 py-2 text-sm font-medium text-white hover:bg-red-900"
          >
            Try again
          </button>
        </div>
      ) : recipes.length === 0 ? (
        <section className="rounded-2xl border border-stone-200 bg-white p-6 text-center">
          <h2 className="text-lg font-bold text-stone-950">
            Start your kitchen
          </h2>
          <p className="mt-1.5 text-sm text-stone-600">
            Paste messy notes or a TikTok caption to extract a recipe, or write
            one from scratch.
          </p>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-stone-950 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-stone-800 active:bg-stone-900"
            >
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              <span>Import from notes / TikTok</span>
            </button>

            <Link
              href="/recipes/new"
              className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-3 text-base font-semibold text-stone-950 transition-colors hover:bg-stone-50"
            >
              <PenLine className="h-5 w-5" aria-hidden="true" />
              <span>Write manually</span>
            </Link>
          </div>
        </section>
      ) : filteredRecipes.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-10 text-center">
          <p className="text-sm font-medium text-stone-900">
            No recipes match &ldquo;{query}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-3 min-h-10 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-900 hover:bg-stone-50"
          >
            Clear search
          </button>
        </section>
      ) : (
        <ul className="space-y-3">
          {filteredRecipes.map((recipe) => {
            const timerCount = recipe.steps.filter(
              (s) => s.timer_seconds && s.timer_seconds > 0,
            ).length;

            return (
              <li key={recipe.id}>
                <Link
                  href={`/recipes/${recipe.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 transition-colors hover:border-stone-300 hover:bg-stone-50/70 active:bg-stone-100"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <h2 className="truncate text-base font-bold text-stone-950">
                      {recipe.title}
                    </h2>
                    {recipe.description && (
                      <p className="line-clamp-2 text-sm text-stone-600">
                        {recipe.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs font-medium text-stone-500">
                      <span>
                        {recipe.ingredients.length}{" "}
                        {recipe.ingredients.length === 1
                          ? "ingredient"
                          : "ingredients"}
                      </span>
                      <span>
                        {recipe.steps.length}{" "}
                        {recipe.steps.length === 1 ? "step" : "steps"}
                      </span>
                      {timerCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-stone-700">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {timerCount} {timerCount === 1 ? "timer" : "timers"}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight
                    className="h-5 w-5 shrink-0 text-stone-400"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <ImportRecipeModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={handleImported}
      />
    </div>
  );
}
