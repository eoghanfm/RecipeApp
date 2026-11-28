"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Loader2,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { StaplesModal } from "@/components/StaplesModal";
import {
  addShoppingItem,
  clearCheckedShoppingItems,
  deleteShoppingItem,
  listShoppingItems,
  listStaples,
  toggleShoppingItem,
} from "@/lib/shopping";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { ShoppingItemRow, StapleRow } from "@/types/database";

export function ShoppingList() {
  const configured = isSupabaseConfigured();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [items, setItems] = useState<ShoppingItemRow[]>([]);
  const [staples, setStaples] = useState<StapleRow[]>([]);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [adding, setAdding] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [staplesOpen, setStaplesOpen] = useState(false);

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;

    async function load() {
      try {
        const [loadedItems, loadedStaples] = await Promise.all([
          listShoppingItems(),
          listStaples(),
        ]);
        if (!cancelled) {
          setItems(loadedItems);
          setStaples(loadedStaples);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load shopping list.",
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

  const { uncheckedItems, checkedItems } = useMemo(() => {
    const unchecked: ShoppingItemRow[] = [];
    const checked: ShoppingItemRow[] = [];
    for (const item of items) {
      if (item.checked) {
        checked.push(item);
      } else {
        unchecked.push(item);
      }
    }
    return { uncheckedItems: unchecked, checkedItems: checked };
  }, [items]);

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || adding) return;

    setAdding(true);
    setError(null);
    try {
      const created = await addShoppingItem({
        name: trimmedName,
        amount: amount.trim() || null,
      });
      setItems((prev) => [created, ...prev]);
      setName("");
      setAmount("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add item.");
    } finally {
      setAdding(false);
    }
  }

  async function handleToggle(item: ShoppingItemRow) {
    const nextChecked = !item.checked;
    setItems((prev) =>
      prev.map((row) =>
        row.id === item.id ? { ...row, checked: nextChecked } : row,
      ),
    );
    setError(null);

    try {
      await toggleShoppingItem(item.id, nextChecked);
    } catch (err) {
      // Revert on failure
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, checked: item.checked } : row,
        ),
      );
      setError(err instanceof Error ? err.message : "Failed to update item.");
    }
  }

  async function handleDelete(id: string) {
    const previous = items;
    setItems((prev) => prev.filter((row) => row.id !== id));
    setError(null);

    try {
      await deleteShoppingItem(id);
    } catch (err) {
      setItems(previous);
      setError(err instanceof Error ? err.message : "Failed to delete item.");
    }
  }

  async function handleClearChecked() {
    if (checkedItems.length === 0 || clearing) return;
    const previous = items;
    setClearing(true);
    setItems((prev) => prev.filter((row) => !row.checked));
    setError(null);

    try {
      await clearCheckedShoppingItems();
    } catch (err) {
      setItems(previous);
      setError(
        err instanceof Error ? err.message : "Failed to clear checked items.",
      );
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-stone-950">
          Shopping
        </h1>

        <button
          type="button"
          onClick={() => setStaplesOpen(true)}
          className="flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-900 transition-colors hover:bg-stone-100"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>Manage Staples</span>
          {staples.length > 0 && (
            <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-xs font-bold text-stone-700">
              {staples.length}
            </span>
          )}
        </button>
      </header>

      {/* Quick-add bar */}
      <form onSubmit={handleQuickAdd} className="flex gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={adding || !configured}
          placeholder="Add item…"
          aria-label="Shopping item name"
          className="min-h-12 min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-3.5 text-base text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:outline-none disabled:opacity-60"
        />
        <input
          type="text"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          disabled={adding || !configured}
          placeholder="Amt"
          aria-label="Optional amount"
          className="min-h-12 w-24 shrink-0 rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={adding || !name.trim() || !configured}
          aria-label="Add shopping item"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-stone-950 text-white transition-colors hover:bg-stone-800 active:bg-stone-900 disabled:opacity-50"
        >
          {adding ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Plus className="h-5 w-5" />
          )}
        </button>
      </form>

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
        <div className="space-y-2.5" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-14 animate-pulse rounded-2xl border border-stone-200 bg-white"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-10 text-center">
          <p className="text-base font-semibold text-stone-950">
            Shopping list is empty
          </p>
          <p className="mt-1 text-sm text-stone-500">
            Add items above or push missing ingredients straight from any
            recipe.
          </p>
        </section>
      ) : (
        <div className="space-y-6">
          {/* Unchecked Items */}
          {uncheckedItems.length > 0 && (
            <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
              {uncheckedItems.map((item) => (
                <li key={item.id} className="flex items-center">
                  <button
                    type="button"
                    onClick={() => void handleToggle(item)}
                    aria-pressed={false}
                    className="flex min-h-14 flex-1 items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-stone-50 active:bg-stone-100"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 border-stone-300 bg-white" />
                    <span className="min-w-0 flex-1 text-base font-medium text-stone-950">
                      {item.name}
                      {item.amount && (
                        <span className="ml-2 text-sm font-normal text-stone-500">
                          {item.amount}
                        </span>
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Checked Items (muted bottom section) */}
          {checkedItems.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-bold tracking-wide text-stone-500 uppercase">
                  Checked ({checkedItems.length})
                </h2>
                <button
                  type="button"
                  onClick={() => void handleClearChecked()}
                  disabled={clearing}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-stone-600 transition-colors hover:bg-stone-200/70 hover:text-stone-950 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear checked</span>
                </button>
              </div>

              <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200/80 bg-stone-100/70">
                {checkedItems.map((item) => (
                  <li key={item.id} className="flex items-center">
                    <button
                      type="button"
                      onClick={() => void handleToggle(item)}
                      aria-pressed={true}
                      className="flex min-h-13 flex-1 items-center gap-3.5 px-4 py-2.5 text-left transition-colors hover:bg-stone-200/50"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-stone-500 bg-stone-500 text-white">
                        <Check className="h-4 w-4" strokeWidth={2.6} />
                      </span>
                      <span className="min-w-0 flex-1 text-base text-stone-400 line-through">
                        {item.name}
                        {item.amount && (
                          <span className="ml-2 text-sm">{item.amount}</span>
                        )}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-stone-400 hover:bg-stone-200 hover:text-stone-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <StaplesModal
        open={staplesOpen}
        staples={staples}
        onStaplesChange={setStaples}
        onClose={() => setStaplesOpen(false)}
      />
    </div>
  );
}
