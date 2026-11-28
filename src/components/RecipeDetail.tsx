"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  Clock,
  Flame,
  Globe,
  Loader2,
  Pencil,
  Share2,
  ShoppingBasket,
  Trash2,
} from "lucide-react";
import { AddToShoppingModal } from "@/components/AddToShoppingModal";
import { CookMode } from "@/components/CookMode";
import { LogMealPhotoModal } from "@/components/LogMealPhotoModal";
import { ShareRecipeModal } from "@/components/ShareRecipeModal";
import {
  deleteMealLog,
  formatCookedDate,
  listMealLogsForRecipe,
  type MealLogItem,
} from "@/lib/mealLogs";
import {
  deleteRecipe,
  formatDuration,
  getRecipeById,
  type Recipe,
} from "@/lib/recipes";
import type { AddShoppingBatchResult } from "@/lib/shopping";

interface RecipeDetailProps {
  id: string;
}

export function RecipeDetail({ id }: RecipeDetailProps) {
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [mealLogs, setMealLogs] = useState<MealLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(
    () => new Set(),
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [cooking, setCooking] = useState(false);
  const [shoppingModalOpen, setShoppingModalOpen] = useState(false);
  const [shoppingNotice, setShoppingNotice] = useState<string | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("saved") === "1") {
      url.searchParams.delete("saved");
      window.history.replaceState({}, "", url.pathname + url.search + url.hash);
      const timer = window.setTimeout(() => setSavedToast(true), 0);
      const hideTimer = window.setTimeout(() => setSavedToast(false), 4500);
      return () => {
        window.clearTimeout(timer);
        window.clearTimeout(hideTimer);
      };
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [data, logs] = await Promise.all([
          getRecipeById(id),
          listMealLogsForRecipe(id).catch(() => [] as MealLogItem[]),
        ]);
        if (!cancelled) {
          setRecipe(data);
          setMealLogs(logs);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load recipe.",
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
  }, [id]);

  function toggleIngredient(index: number) {
    setCheckedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      await deleteRecipe(id);
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete recipe.",
      );
      setDeleting(false);
      setConfirmingDelete(false);
    }
  }

  function handleShoppingAdded(result: AddShoppingBatchResult) {
    if (result.added.length > 0) {
      const count = result.added.length;
      const skippedText =
        result.skippedDuplicates > 0
          ? ` (${result.skippedDuplicates} already on list)`
          : "";
      setShoppingNotice(
        `Added ${count} ${count === 1 ? "item" : "items"} to your shopping list${skippedText}.`,
      );
    } else if (result.skippedDuplicates > 0) {
      setShoppingNotice("Selected items are already on your shopping list.");
    }
  }

  async function handleDeleteMealLog(log: MealLogItem) {
    setDeletingLogId(log.id);
    setError(null);
    try {
      await deleteMealLog(log);
      setMealLogs((prev) => prev.filter((item) => item.id !== log.id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete meal log.",
      );
    } finally {
      setDeletingLogId(null);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5" aria-busy="true">
        <div className="h-11 w-28 animate-pulse rounded-xl bg-stone-200" />
        <div className="h-8 w-2/3 animate-pulse rounded-xl bg-stone-200" />
        <div className="h-44 animate-pulse rounded-2xl bg-white" />
        <div className="h-56 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (!recipe) {
    return (
      <div className="space-y-4">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-medium text-stone-900 hover:bg-stone-100"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Recipes</span>
        </Link>

        <section className="rounded-2xl border border-stone-200 bg-white p-6 text-center">
          <h1 className="text-lg font-bold text-stone-950">Recipe not found</h1>
          <p className="mt-1 text-sm text-stone-600">
            {error ?? "This recipe may have been deleted."}
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-medium text-stone-900 transition-colors hover:bg-stone-100"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Recipes</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-semibold text-stone-950 transition-colors hover:bg-stone-100"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>Share</span>
          </button>
          <Link
            href={`/recipes/${recipe.id}/edit`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-semibold text-stone-950 transition-colors hover:bg-stone-100"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span>Edit</span>
          </Link>
          <button
            type="button"
            onClick={() => setConfirmingDelete((prev) => !prev)}
            aria-label="Delete recipe"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {confirmingDelete && (
        <div
          role="alertdialog"
          aria-label="Confirm delete recipe"
          className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4"
        >
          <p className="text-sm font-medium text-red-900">
            Delete this recipe permanently?
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              disabled={deleting}
              className="min-h-10 rounded-xl border border-stone-300 bg-white px-3 text-sm font-medium text-stone-800 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={deleting}
              className="flex min-h-10 items-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {deleting && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>Delete</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {savedToast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-900"
        >
          <Check className="h-4 w-4 shrink-0 text-emerald-600" strokeWidth={2.6} />
          <span>Saved to your kitchen.</span>
        </div>
      )}

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-stone-950">
            {recipe.title}
          </h1>
          {recipe.is_public && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              <Globe className="h-3 w-3" aria-hidden="true" />
              <span>Public</span>
            </span>
          )}
        </div>
        {recipe.description && (
          <p className="text-base leading-relaxed text-stone-600">
            {recipe.description}
          </p>
        )}
      </header>

      {/* Primary & Secondary Actions */}
      <div className="space-y-2.5">
        {recipe.steps.length > 0 && (
          <button
            type="button"
            onClick={() => setCooking(true)}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-stone-950 px-5 py-3.5 text-base font-bold text-white transition-colors hover:bg-stone-800 active:bg-stone-900"
          >
            <Flame className="h-5 w-5" aria-hidden="true" />
            <span>Start Cooking</span>
          </button>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setShoppingModalOpen(true)}
            disabled={recipe.ingredients.length === 0}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-950 transition-colors hover:bg-stone-100 disabled:opacity-50"
          >
            <ShoppingBasket className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Add to Shopping List</span>
          </button>

          <button
            type="button"
            onClick={() => setLogModalOpen(true)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-950 transition-colors hover:bg-stone-100"
          >
            <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Log a Cook</span>
          </button>
        </div>

        {shoppingNotice && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
            <span>{shoppingNotice}</span>
            <Link
              href="/shopping"
              className="shrink-0 font-semibold underline hover:text-emerald-950"
            >
              View list
            </Link>
          </div>
        )}
      </div>

      {/* Ingredients */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-950">
          Ingredients{" "}
          <span className="font-normal text-stone-500">
            ({recipe.ingredients.length})
          </span>
        </h2>

        {recipe.ingredients.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-stone-300 bg-white px-4 py-5 text-sm text-stone-500">
            No ingredients listed yet.
          </p>
        ) : (
          <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
            {recipe.ingredients.map((item, idx) => {
              const checked = checkedIngredients.has(idx);
              const quantity = [item.amount, item.unit]
                .filter(Boolean)
                .join(" ");

              return (
                <li key={`${item.name}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => toggleIngredient(idx)}
                    aria-pressed={checked}
                    className="flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-stone-50 active:bg-stone-100"
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        checked
                          ? "border-stone-950 bg-stone-950 text-white"
                          : "border-stone-300 bg-white"
                      }`}
                    >
                      {checked && (
                        <Check className="h-4 w-4" strokeWidth={2.5} />
                      )}
                    </span>
                    <span
                      className={`text-base ${
                        checked
                          ? "text-stone-400 line-through"
                          : "text-stone-950"
                      }`}
                    >
                      {quantity && (
                        <strong className="mr-1.5 font-semibold">
                          {quantity}
                        </strong>
                      )}
                      {item.name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Steps */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-stone-950">
          Steps{" "}
          <span className="font-normal text-stone-500">
            ({recipe.steps.length})
          </span>
        </h2>

        {recipe.steps.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-stone-300 bg-white px-4 py-5 text-sm text-stone-500">
            No steps listed yet.
          </p>
        ) : (
          <ol className="space-y-3">
            {recipe.steps.map((step, idx) => {
              const durationLabel = formatDuration(step.timer_seconds);
              return (
                <li
                  key={`${step.order}-${idx}`}
                  className="rounded-2xl border border-stone-200 bg-white p-4"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stone-950 text-xs font-bold text-white">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <p className="text-base leading-relaxed text-stone-950">
                        {step.instruction}
                      </p>
                      {durationLabel && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-800">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{durationLabel}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Past Meal Photo History */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-stone-950">
            Cooked History{" "}
            <span className="font-normal text-stone-500">
              ({mealLogs.length})
            </span>
          </h2>
          <button
            type="button"
            onClick={() => setLogModalOpen(true)}
            className="text-sm font-semibold text-stone-700 hover:text-stone-950"
          >
            + Log photo
          </button>
        </div>

        {mealLogs.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-stone-300 bg-white px-4 py-5 text-sm text-stone-500">
            No cooks logged yet. Snap a photo and save tweak notes next time you
            make this.
          </p>
        ) : (
          <ul className="space-y-3">
            {mealLogs.map((log) => (
              <li
                key={log.id}
                className="flex gap-3 rounded-2xl border border-stone-200 bg-white p-3"
              >
                {log.signedPhotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={log.signedPhotoUrl}
                    alt={`${recipe.title} cooked on ${formatCookedDate(log.cooked_at)}`}
                    loading="lazy"
                    className="h-20 w-20 shrink-0 rounded-xl bg-stone-100 object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-xs text-stone-400">
                    No photo
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1 text-xs font-semibold text-stone-500">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{formatCookedDate(log.cooked_at)}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleDeleteMealLog(log)}
                      disabled={deletingLogId === log.id}
                      aria-label="Delete meal log"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                    >
                      {deletingLogId === log.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  {log.notes ? (
                    <p className="text-sm leading-snug text-stone-800">
                      {log.notes}
                    </p>
                  ) : (
                    <p className="text-xs text-stone-400">No notes added</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {cooking && (
        <CookMode
          recipe={recipe}
          initialCheckedIngredients={checkedIngredients}
          onExit={() => setCooking(false)}
          onLogMealPhoto={() => setLogModalOpen(true)}
        />
      )}

      <AddToShoppingModal
        open={shoppingModalOpen}
        recipeId={recipe.id}
        ingredients={recipe.ingredients}
        onClose={() => setShoppingModalOpen(false)}
        onAdded={handleShoppingAdded}
      />

      <LogMealPhotoModal
        open={logModalOpen}
        recipeId={recipe.id}
        recipeTitle={recipe.title}
        onClose={() => setLogModalOpen(false)}
        onLogged={(created) => {
          setMealLogs((prev) => [created, ...prev]);
          if (cooking) {
            setCooking(false);
          }
        }}
      />

      <ShareRecipeModal
        open={shareModalOpen}
        recipe={recipe}
        onRecipeUpdated={(updated) => setRecipe(updated)}
        onClose={() => setShareModalOpen(false)}
      />
    </div>
  );
}
