"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Sparkles, X } from "lucide-react";
import {
  addStaple,
  deleteStaple,
  seedStarterStaples,
  STARTER_STAPLES,
} from "@/lib/shopping";
import type { StapleRow } from "@/types/database";

interface StaplesModalProps {
  open: boolean;
  staples: StapleRow[];
  onStaplesChange: (staples: StapleRow[]) => void;
  onClose: () => void;
}

export function StaplesModal({
  open,
  staples,
  onStaplesChange,
  onClose,
}: StaplesModalProps) {
  if (!open) return null;
  return (
    <StaplesModalContent
      staples={staples}
      onStaplesChange={onStaplesChange}
      onClose={onClose}
    />
  );
}

function StaplesModalContent({
  staples,
  onStaplesChange,
  onClose,
}: Omit<StaplesModalProps, "open">) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [busy, onClose]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    setBusy(true);
    setError(null);
    try {
      const created = await addStaple(trimmed);
      const next = [...staples, created].sort((a, b) =>
        a.name.localeCompare(b.name),
      );
      onStaplesChange(next);
      setName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add staple.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSeedStarters() {
    setBusy(true);
    setError(null);
    try {
      const updated = await seedStarterStaples();
      onStaplesChange(updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to add starter staples.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    const previous = staples;
    onStaplesChange(staples.filter((s) => s.id !== id));
    setError(null);

    try {
      await deleteStaple(id);
    } catch (err) {
      onStaplesChange(previous);
      setError(
        err instanceof Error ? err.message : "Failed to remove staple.",
      );
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="staples-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="flex max-h-[82dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-xl sm:rounded-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-stone-200 px-5 py-4">
          <div>
            <h2
              id="staples-modal-title"
              className="text-lg font-bold text-stone-950"
            >
              Kitchen Staples
            </h2>
            <p className="text-xs text-stone-500">
              Auto-unticked when adding recipe ingredients to your shopping
              list.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close staples"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={busy}
              placeholder="Add staple (e.g. olive oil, salt)"
              aria-label="New staple name"
              className="min-h-12 flex-1 rounded-xl border border-stone-300 bg-stone-50 px-3.5 text-base text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || !name.trim()}
              aria-label="Add staple"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-stone-950 text-white transition-colors hover:bg-stone-800 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Plus className="h-5 w-5" />
              )}
            </button>
          </form>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          {staples.length === 0 ? (
            <div className="space-y-3 rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-4 text-center">
              <p className="text-sm font-medium text-stone-800">
                No staples saved yet
              </p>
              <p className="text-xs text-stone-500">
                Start with common essentials: {STARTER_STAPLES.join(", ")}.
              </p>
              <button
                type="button"
                onClick={() => void handleSeedStarters()}
                disabled={busy}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-stone-950 px-4 text-sm font-semibold text-white transition-colors hover:bg-stone-800 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Add starter staples</span>
              </button>
            </div>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {staples.map((staple) => (
                <li
                  key={staple.id}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 py-1.5 pr-1.5 pl-3 text-sm font-medium text-stone-900"
                >
                  <span>{staple.name}</span>
                  <button
                    type="button"
                    onClick={() => void handleDelete(staple.id)}
                    aria-label={`Remove ${staple.name}`}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-200 hover:text-stone-900"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
