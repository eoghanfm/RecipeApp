"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, ShoppingBasket, X } from "lucide-react";
import {
  addShoppingItemsBatch,
  findMatchingStaple,
  listShoppingItems,
  listStaples,
  type AddShoppingBatchResult,
} from "@/lib/shopping";
import type { RecipeIngredient } from "@/types/database";

interface AddToShoppingModalProps {
  open: boolean;
  recipeId: string;
  ingredients: RecipeIngredient[];
  onClose: () => void;
  onAdded: (result: AddShoppingBatchResult) => void;
}

interface ChecklistEntry {
  index: number;
  ingredient: RecipeIngredient;
  matchedStapleName: string | null;
  alreadyOnList: boolean;
}

export function AddToShoppingModal({
  open,
  recipeId,
  ingredients,
  onClose,
  onAdded,
}: AddToShoppingModalProps) {
  if (!open) return null;
  return (
    <AddToShoppingModalContent
      recipeId={recipeId}
      ingredients={ingredients}
      onClose={onClose}
      onAdded={onAdded}
    />
  );
}

function AddToShoppingModalContent({
  recipeId,
  ingredients,
  onClose,
  onAdded,
}: Omit<AddToShoppingModalProps, "open">) {
  const [entries, setEntries] = useState<ChecklistEntry[]>([]);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [staples, shoppingItems] = await Promise.all([
          listStaples(),
          listShoppingItems(),
        ]);
        if (cancelled) return;

        const uncheckedNames = new Set(
          shoppingItems
            .filter((item) => !item.checked)
            .map((item) => item.name.trim().toLowerCase().replace(/\s+/g, " ")),
        );

        const nextEntries: ChecklistEntry[] = [];
        const nextSelected = new Set<number>();

        ingredients.forEach((ingredient, index) => {
          const matchedStaple = findMatchingStaple(ingredient.name, staples);
          const normName = ingredient.name
            .trim()
            .toLowerCase()
            .replace(/\s+/g, " ");
          const alreadyOnList = uncheckedNames.has(normName);

          nextEntries.push({
            index,
            ingredient,
            matchedStapleName: matchedStaple?.name ?? null,
            alreadyOnList,
          });

          // Auto-untick staples and items already unchecked on the shopping list
          if (!matchedStaple && !alreadyOnList) {
            nextSelected.add(index);
          }
        });

        setEntries(nextEntries);
        setSelected(nextSelected);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load staples.",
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
  }, [ingredients]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [saving, onClose]);

  function toggleIndex(index: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  async function handleSubmit() {
    if (selected.size === 0 || saving) return;

    setSaving(true);
    setError(null);
    try {
      const chosen = entries
        .filter((entry) => selected.has(entry.index))
        .map((entry) => {
          const amountText = [entry.ingredient.amount, entry.ingredient.unit]
            .filter(Boolean)
            .join(" ");
          return {
            name: entry.ingredient.name,
            amount: amountText || null,
            recipeId,
          };
        });

      const result = await addShoppingItemsBatch(chosen);
      onAdded(result);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to add items to shopping list.",
      );
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-shopping-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-xl sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-stone-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBasket
              className="h-5 w-5 text-stone-950"
              aria-hidden="true"
            />
            <h2
              id="add-shopping-title"
              className="text-lg font-bold text-stone-950"
            >
              Add to Shopping List
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {loading ? (
            <div className="space-y-2.5 py-2" aria-busy="true">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-12 animate-pulse rounded-xl bg-stone-100"
                />
              ))}
            </div>
          ) : entries.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-500">
              This recipe has no ingredients to add.
            </p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {entries.map((entry) => {
                const isChecked = selected.has(entry.index);
                const quantity = [
                  entry.ingredient.amount,
                  entry.ingredient.unit,
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <li key={`${entry.ingredient.name}-${entry.index}`}>
                    <button
                      type="button"
                      onClick={() => toggleIndex(entry.index)}
                      aria-pressed={isChecked}
                      className="flex min-h-13 w-full items-center justify-between gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-stone-50 active:bg-stone-100"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            isChecked
                              ? "border-stone-950 bg-stone-950 text-white"
                              : "border-stone-300 bg-white"
                          }`}
                        >
                          {isChecked && (
                            <Check className="h-4 w-4" strokeWidth={2.6} />
                          )}
                        </span>
                        <span
                          className={`truncate text-base ${
                            isChecked ? "text-stone-950" : "text-stone-500"
                          }`}
                        >
                          {quantity && (
                            <strong className="mr-1.5 font-semibold">
                              {quantity}
                            </strong>
                          )}
                          {entry.ingredient.name}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {entry.matchedStapleName && (
                          <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">
                            Staple
                          </span>
                        )}
                        {entry.alreadyOnList && (
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                            On list
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {error && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {error}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-stone-200 px-5 py-4">
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={loading || saving || selected.size === 0}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-stone-950 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-stone-800 active:bg-stone-900 disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Adding…</span>
              </>
            ) : (
              <span>
                Add Selected {selected.size > 0 ? `(${selected.size})` : ""}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
