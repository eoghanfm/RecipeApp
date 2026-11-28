"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, X } from "lucide-react";
import { createMealLog, type MealLogItem } from "@/lib/mealLogs";

interface LogMealPhotoModalProps {
  open: boolean;
  recipeId: string;
  recipeTitle: string;
  onClose: () => void;
  onLogged: (log: MealLogItem) => void;
}

export function LogMealPhotoModal({
  open,
  recipeId,
  recipeTitle,
  onClose,
  onLogged,
}: LogMealPhotoModalProps) {
  if (!open) return null;
  return (
    <LogMealPhotoModalContent
      recipeId={recipeId}
      recipeTitle={recipeTitle}
      onClose={onClose}
      onLogged={onLogged}
    />
  );
}

function LogMealPhotoModalContent({
  recipeId,
  recipeTitle,
  onClose,
  onLogged,
}: Omit<LogMealPhotoModalProps, "open">) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!previewUrl) return;
    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [saving, onClose]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0] ?? null;
    setError(null);
    if (!selected) return;

    if (!selected.type.startsWith("image/")) {
      setError("Please pick an image file.");
      return;
    }

    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file || saving) {
      setError("Pick or take a photo first.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const created = await createMealLog({
        recipeId,
        file,
        notes,
      });
      onLogged({
        ...created,
        recipeTitle,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save meal photo.",
      );
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-meal-title"
      className="fixed inset-0 z-60 flex items-end justify-center bg-stone-950/60 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:pb-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <Camera
              className="h-5 w-5 shrink-0 text-stone-950"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2
                id="log-meal-title"
                className="text-lg font-bold text-stone-950"
              >
                Log Meal Photo
              </h2>
              <p className="truncate text-xs text-stone-500">{recipeTitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            disabled={saving}
            className="sr-only"
          />

          {previewUrl ? (
            <div className="relative overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Selected meal preview"
                className="aspect-[4/3] w-full object-cover"
              />
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={saving}
                className="absolute right-3 bottom-3 min-h-10 rounded-xl bg-stone-950/85 px-3.5 text-xs font-semibold text-white backdrop-blur-xs hover:bg-stone-950"
              >
                Change photo
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={saving}
              className="flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50 px-4 py-8 text-stone-700 transition-colors hover:border-stone-400 hover:bg-stone-100"
            >
              <ImagePlus className="h-8 w-8 text-stone-500" aria-hidden="true" />
              <span className="text-base font-semibold text-stone-950">
                Take or choose a photo
              </span>
              <span className="text-xs text-stone-500">
                Automatically compressed to WebP before upload
              </span>
            </button>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="meal-log-notes"
              className="block text-sm font-semibold text-stone-950"
            >
              Notes for next time{" "}
              <span className="font-normal text-stone-500">(optional)</span>
            </label>
            <textarea
              id="meal-log-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={saving}
              rows={2}
              placeholder="e.g. needed 5 mins longer, add extra garlic"
              className="w-full resize-y rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-base text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!file || saving}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-stone-950 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-stone-800 active:bg-stone-900 disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Compressing &amp; saving…</span>
              </>
            ) : (
              <span>Save Meal Log</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
