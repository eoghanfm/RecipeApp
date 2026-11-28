"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Clock,
  Flame,
  Loader2,
  Pencil,
  Trash2,
} from "lucide-react";
import { CookMode } from "@/components/CookMode";
import {
  deleteRecipe,
  formatDuration,
  getRecipeById,
  type Recipe,
} from "@/lib/recipes";

interface RecipeDetailProps {
  id: string;
}

export function RecipeDetail({ id }: RecipeDetailProps) {
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(
    () => new Set(),
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [cooking, setCooking] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await getRecipeById(id);
        if (!cancelled) {
          setRecipe(data);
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

      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-stone-950">
          {recipe.title}
        </h1>
        {recipe.description && (
          <p className="text-base leading-relaxed text-stone-600">
            {recipe.description}
          </p>
        )}
      </header>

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

      {cooking && (
        <CookMode
          recipe={recipe}
          initialCheckedIngredients={checkedIngredients}
          onExit={() => setCooking(false)}
        />
      )}
    </div>
  );
}
