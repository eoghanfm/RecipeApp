"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookmarkPlus,
  Check,
  Clock,
  Flame,
  Globe,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { CookMode } from "@/components/CookMode";
import { formatDuration, type Recipe } from "@/lib/recipes";
import { clonePublicRecipeToMyKitchen } from "@/lib/sharing";

interface PublicRecipeViewProps {
  recipe: Recipe;
}

export function PublicRecipeView({ recipe }: PublicRecipeViewProps) {
  const router = useRouter();
  const { user } = useAuth();
  const isOwner = Boolean(user && user.id === recipe.user_id);

  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(
    () => new Set(),
  );
  const [cooking, setCooking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  async function handleSaveToKitchen() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const cloned = await clonePublicRecipeToMyKitchen(recipe);
      router.push(`/recipes/${cloned.id}?saved=1`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save recipe to your kitchen.",
      );
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 pt-[env(safe-area-inset-top)] pb-6">
      {/* Minimal public top bar */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="text-sm font-bold tracking-tight text-stone-500 transition-colors hover:text-stone-950"
        >
          Kitchen
        </Link>

        {isOwner ? (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Viewing your public link</span>
            </span>
            <Link
              href={`/recipes/${recipe.id}`}
              className="text-xs font-semibold text-stone-700 underline hover:text-stone-950"
            >
              Manage
            </Link>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-stone-200/70 px-2.5 py-1 text-xs font-medium text-stone-700">
            Shared Recipe
          </span>
        )}
      </div>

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

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          {error}
        </div>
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
            No ingredients listed.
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
            No steps listed.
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

      {/* Sticky Bottom CTA for visitors (hidden when viewing your own link) */}
      {!isOwner && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-sm">
          <div className="mx-auto max-w-lg">
            <button
              type="button"
              onClick={() => void handleSaveToKitchen()}
              disabled={saving}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-stone-950 px-5 py-3.5 text-base font-bold text-white transition-colors hover:bg-stone-800 active:bg-stone-900 disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2
                    className="h-5 w-5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Saving to your kitchen…</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-5 w-5" aria-hidden="true" />
                  <span>Save to my kitchen</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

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
