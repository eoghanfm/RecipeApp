"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import type { RecipeDraft } from "@/lib/recipes";

interface ImportRecipeModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (draft: RecipeDraft) => void;
}

export function ImportRecipeModal({
  open,
  onClose,
  onImported,
}: ImportRecipeModalProps) {
  if (!open) return null;
  return <ImportRecipeModalContent onClose={onClose} onImported={onImported} />;
}

function ImportRecipeModalContent({
  onClose,
  onImported,
}: Omit<ImportRecipeModalProps, "open">) {
  const [rawText, setRawText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !loading) {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [loading, onClose]);

  async function handleExtract(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = rawText.trim();
    if (!trimmed) {
      setError("Paste your recipe notes, caption, or transcript first.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/parse-recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText: trimmed }),
      });

      const data = (await response.json()) as {
        recipe?: RecipeDraft;
        error?: string;
      };

      if (!response.ok || !data.recipe) {
        throw new Error(data.error ?? "Could not extract recipe.");
      }

      setRawText("");
      onImported(data.recipe);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to extract recipe.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:pb-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-stone-950" aria-hidden="true" />
            <h2
              id="import-modal-title"
              className="text-lg font-bold text-stone-950"
            >
              Import from notes / TikTok
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close modal"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-950 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1.5 text-sm text-stone-600">
          Paste messy notes, a TikTok caption or transcript, or raw recipe text.
          We&apos;ll extract ingredients, steps, and timers for you to review.
        </p>

        <form onSubmit={handleExtract} className="mt-4 space-y-4">
          <textarea
            ref={textareaRef}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            disabled={loading}
            rows={7}
            placeholder="e.g. 2 chicken thighs, garlic, soy sauce, honey... sear 4 mins each side then simmer 10 mins until sticky"
            className="w-full resize-y rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-3 text-base text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:bg-white focus:outline-none disabled:opacity-60"
          />

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button
              type="submit"
              disabled={loading || rawText.trim().length === 0}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-stone-950 px-4 py-3 text-base font-medium text-white transition-colors hover:bg-stone-800 active:bg-stone-900 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2
                    className="h-5 w-5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Extracting recipe…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Extract Recipe</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex min-h-12 items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-3 text-base font-medium text-stone-800 transition-colors hover:bg-stone-50 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
