"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Clock,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { ImportRecipeModal } from "@/components/ImportRecipeModal";
import {
  createRecipe,
  updateRecipe,
  type RecipeDraft,
} from "@/lib/recipes";

interface IngredientFormRow {
  id: string;
  name: string;
  amount: string;
  unit: string;
}

interface StepFormRow {
  id: string;
  instruction: string;
  timerMinutes: string;
  timerSeconds: string;
}

interface RecipeEditorProps {
  mode: "create" | "edit";
  recipeId?: string;
  initialDraft?: RecipeDraft;
  wasImported?: boolean;
}

let rowCounter = 0;
function nextRowId(prefix: string): string {
  rowCounter += 1;
  return `${prefix}-${rowCounter}`;
}

function createEmptyIngredient(): IngredientFormRow {
  return { id: nextRowId("ing"), name: "", amount: "", unit: "" };
}

function createEmptyStep(): StepFormRow {
  return {
    id: nextRowId("step"),
    instruction: "",
    timerMinutes: "",
    timerSeconds: "",
  };
}

function draftToIngredientRows(draft?: RecipeDraft): IngredientFormRow[] {
  if (!draft || draft.ingredients.length === 0) {
    return [createEmptyIngredient()];
  }
  return draft.ingredients.map((item) => ({
    id: nextRowId("ing"),
    name: item.name,
    amount: item.amount,
    unit: item.unit,
  }));
}

function draftToStepRows(draft?: RecipeDraft): StepFormRow[] {
  if (!draft || draft.steps.length === 0) {
    return [createEmptyStep()];
  }
  return draft.steps.map((step) => {
    const total = step.timer_seconds ?? 0;
    const mins = total > 0 ? Math.floor(total / 60) : 0;
    const secs = total > 0 ? total % 60 : 0;
    return {
      id: nextRowId("step"),
      instruction: step.instruction,
      timerMinutes: mins > 0 ? String(mins) : "",
      timerSeconds: secs > 0 ? String(secs) : "",
    };
  });
}

function parseTimerToSeconds(
  minutesText: string,
  secondsText: string,
): number | undefined {
  const mins = Number.parseInt(minutesText, 10);
  const secs = Number.parseInt(secondsText, 10);
  const total =
    (Number.isFinite(mins) && mins > 0 ? mins * 60 : 0) +
    (Number.isFinite(secs) && secs > 0 ? secs : 0);
  return total > 0 ? total : undefined;
}

export function RecipeEditor({
  mode,
  recipeId,
  initialDraft,
  wasImported = false,
}: RecipeEditorProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initialDraft?.title ?? "");
  const [description, setDescription] = useState(
    initialDraft?.description ?? "",
  );
  const [ingredients, setIngredients] = useState<IngredientFormRow[]>(() =>
    draftToIngredientRows(initialDraft),
  );
  const [steps, setSteps] = useState<StepFormRow[]>(() =>
    draftToStepRows(initialDraft),
  );
  const [importedBanner, setImportedBanner] = useState(wasImported);
  const [importOpen, setImportOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const backHref = mode === "edit" && recipeId ? `/recipes/${recipeId}` : "/";

  function applyDraft(draft: RecipeDraft) {
    setTitle(draft.title);
    setDescription(draft.description);
    setIngredients(draftToIngredientRows(draft));
    setSteps(draftToStepRows(draft));
    setImportedBanner(true);
    setImportOpen(false);
    setError(null);
  }

  function updateIngredient(
    id: string,
    field: "name" | "amount" | "unit",
    value: string,
  ) {
    setIngredients((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  }

  function removeIngredient(id: string) {
    setIngredients((prev) => {
      const next = prev.filter((row) => row.id !== id);
      return next.length > 0 ? next : [createEmptyIngredient()];
    });
  }

  function updateStep(
    id: string,
    field: "instruction" | "timerMinutes" | "timerSeconds",
    value: string,
  ) {
    const cleaned =
      field === "instruction" ? value : value.replace(/[^\d]/g, "");
    setSteps((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: cleaned } : row)),
    );
  }

  function moveStep(index: number, direction: -1 | 1) {
    const target = index + direction;
    setSteps((prev) => {
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  }

  function removeStep(id: string) {
    setSteps((prev) => {
      const next = prev.filter((row) => row.id !== id);
      return next.length > 0 ? next : [createEmptyStep()];
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Give your recipe a title before saving.");
      return;
    }

    const draft: RecipeDraft = {
      title,
      description,
      ingredients: ingredients.map(({ name, amount, unit }) => ({
        name,
        amount,
        unit,
      })),
      steps: steps.map((step, idx) => {
        const timerSeconds = parseTimerToSeconds(
          step.timerMinutes,
          step.timerSeconds,
        );
        return {
          order: idx + 1,
          instruction: step.instruction,
          ...(timerSeconds ? { timer_seconds: timerSeconds } : {}),
        };
      }),
    };

    setSaving(true);
    try {
      const saved =
        mode === "edit" && recipeId
          ? await updateRecipe(recipeId, draft)
          : await createRecipe(draft);

      router.push(`/recipes/${saved.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save recipe.");
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            href={backHref}
            aria-label="Back"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-900 transition-colors hover:bg-stone-100"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-stone-950">
            {mode === "edit" ? "Edit Recipe" : "New Recipe"}
          </h1>
        </div>

        {mode === "create" && (
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-900 transition-colors hover:bg-stone-100"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>AI Import</span>
          </button>
        )}
      </header>

      {importedBanner && (
        <div className="flex items-start gap-2.5 rounded-xl border border-stone-200 bg-white px-3.5 py-3 text-sm text-stone-700">
          <Sparkles
            className="mt-0.5 h-4 w-4 shrink-0 text-stone-950"
            aria-hidden="true"
          />
          <p>
            Pre-filled from your notes. Review ingredients, steps, and timers,
            then tap <strong className="text-stone-950">Save Recipe</strong>.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-7">
        {/* Basic Info */}
        <section className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="recipe-title"
              className="block text-sm font-semibold text-stone-950"
            >
              Title
            </label>
            <input
              id="recipe-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Sticky Garlic Honey Chicken"
              required
              className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base font-medium text-stone-950 placeholder:font-normal placeholder:text-stone-400 focus:border-stone-950 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="recipe-description"
              className="block text-sm font-semibold text-stone-950"
            >
              Description{" "}
              <span className="font-normal text-stone-500">(optional)</span>
            </label>
            <textarea
              id="recipe-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Quick note about this dish..."
              className="w-full resize-y rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:outline-none"
            />
          </div>
        </section>

        {/* Ingredients */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-950">Ingredients</h2>
            <span className="text-xs font-medium text-stone-500">
              {ingredients.filter((i) => i.name.trim()).length} added
            </span>
          </div>

          <div className="space-y-2.5">
            {ingredients.map((item, idx) => (
              <div
                key={item.id}
                className="space-y-2 rounded-2xl border border-stone-200 bg-white p-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) =>
                      updateIngredient(item.id, "name", e.target.value)
                    }
                    aria-label={`Ingredient ${idx + 1} name`}
                    placeholder="Ingredient name (e.g. garlic)"
                    className="min-h-11 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-base text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeIngredient(item.id)}
                    aria-label={`Remove ingredient ${idx + 1}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-stone-400 transition-colors hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={item.amount}
                    onChange={(e) =>
                      updateIngredient(item.id, "amount", e.target.value)
                    }
                    aria-label={`Ingredient ${idx + 1} amount`}
                    placeholder="Amount (e.g. 2)"
                    className="min-h-10 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={item.unit}
                    onChange={(e) =>
                      updateIngredient(item.id, "unit", e.target.value)
                    }
                    aria-label={`Ingredient ${idx + 1} unit`}
                    placeholder="Unit (e.g. cloves)"
                    className="min-h-10 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setIngredients((prev) => [...prev, createEmptyIngredient()])
            }
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 transition-colors hover:border-stone-400 hover:bg-stone-100"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add ingredient</span>
          </button>
        </section>

        {/* Steps */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-950">Steps</h2>
            <span className="text-xs font-medium text-stone-500">
              {steps.filter((s) => s.instruction.trim()).length} added
            </span>
          </div>

          <div className="space-y-3">
            {steps.map((step, idx) => (
              <div
                key={step.id}
                className="space-y-2.5 rounded-2xl border border-stone-200 bg-white p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-7 items-center rounded-lg bg-stone-950 px-2.5 text-xs font-bold text-white">
                    Step {idx + 1}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveStep(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move step ${idx + 1} up`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-950 disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStep(idx, 1)}
                      disabled={idx === steps.length - 1}
                      aria-label={`Move step ${idx + 1} down`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-950 disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeStep(step.id)}
                      aria-label={`Remove step ${idx + 1}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <textarea
                  value={step.instruction}
                  onChange={(e) =>
                    updateStep(step.id, "instruction", e.target.value)
                  }
                  rows={3}
                  aria-label={`Step ${idx + 1} instruction`}
                  placeholder="Describe what to do in this step..."
                  className="w-full resize-y rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-base text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:bg-white focus:outline-none"
                />

                <div className="flex items-center gap-2 pt-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-stone-600">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    <span>Timer</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={step.timerMinutes}
                      onChange={(e) =>
                        updateStep(step.id, "timerMinutes", e.target.value)
                      }
                      aria-label={`Step ${idx + 1} timer minutes`}
                      placeholder="0"
                      className="min-h-10 w-16 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-center text-sm text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:bg-white focus:outline-none"
                    />
                    <span className="text-xs text-stone-500">min</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={step.timerSeconds}
                      onChange={(e) =>
                        updateStep(step.id, "timerSeconds", e.target.value)
                      }
                      aria-label={`Step ${idx + 1} timer seconds`}
                      placeholder="0"
                      className="min-h-10 w-16 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-center text-sm text-stone-950 placeholder:text-stone-400 focus:border-stone-950 focus:bg-white focus:outline-none"
                    />
                    <span className="text-xs text-stone-500">sec</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSteps((prev) => [...prev, createEmptyStep()])}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 transition-colors hover:border-stone-400 hover:bg-stone-100"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add step</span>
          </button>
        </section>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <div className="pt-1">
          <button
            type="submit"
            disabled={saving}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-stone-950 px-5 py-3.5 text-base font-semibold text-white transition-colors hover:bg-stone-800 active:bg-stone-900 disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Saving…</span>
              </>
            ) : mode === "edit" ? (
              "Save Changes"
            ) : (
              "Save Recipe"
            )}
          </button>
        </div>
      </form>

      <ImportRecipeModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={applyDraft}
      />
    </div>
  );
}
