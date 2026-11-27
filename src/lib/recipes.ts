import { ensureAuthenticatedUser, getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import type {
  Json,
  RecipeIngredient,
  RecipeRow,
  RecipeStep,
} from "@/types/database";

export interface Recipe {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  is_public: boolean;
  share_slug: string | null;
  forked_from_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecipeDraft {
  title: string;
  description: string;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
}

const IMPORT_DRAFT_STORAGE_KEY = "recipeapp:imported-draft";

export function parseIngredients(raw: Json): RecipeIngredient[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((item): item is Record<string, Json> => {
      return typeof item === "object" && item !== null && !Array.isArray(item);
    })
    .map((item) => ({
      name: typeof item.name === "string" ? item.name : "",
      amount: typeof item.amount === "string" ? item.amount : "",
      unit: typeof item.unit === "string" ? item.unit : "",
      ...(typeof item.checked === "boolean" ? { checked: item.checked } : {}),
    }))
    .filter((item) => item.name.trim().length > 0);
}

export function parseSteps(raw: Json): RecipeStep[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((item): item is Record<string, Json> => {
      return typeof item === "object" && item !== null && !Array.isArray(item);
    })
    .map((item, idx) => {
      const timerSeconds =
        typeof item.timer_seconds === "number" &&
        Number.isFinite(item.timer_seconds) &&
        item.timer_seconds > 0
          ? Math.round(item.timer_seconds)
          : undefined;

      return {
        order:
          typeof item.order === "number" && Number.isFinite(item.order)
            ? item.order
            : idx + 1,
        instruction:
          typeof item.instruction === "string" ? item.instruction : "",
        ...(timerSeconds ? { timer_seconds: timerSeconds } : {}),
      };
    })
    .filter((step) => step.instruction.trim().length > 0)
    .sort((a, b) => a.order - b.order)
    .map((step, idx) => ({ ...step, order: idx + 1 }));
}

export function mapRecipeRow(row: RecipeRow): Recipe {
  return {
    ...row,
    ingredients: parseIngredients(row.ingredients),
    steps: parseSteps(row.steps),
  };
}

export function sanitizeRecipeDraft(draft: RecipeDraft): RecipeDraft {
  const title = draft.title.trim();
  const description = draft.description.trim();

  const ingredients: RecipeIngredient[] = draft.ingredients
    .map((item) => ({
      name: item.name.trim(),
      amount: item.amount.trim(),
      unit: item.unit.trim(),
    }))
    .filter((item) => item.name.length > 0);

  const steps: RecipeStep[] = draft.steps
    .map((step) => {
      const seconds =
        typeof step.timer_seconds === "number" &&
        Number.isFinite(step.timer_seconds) &&
        step.timer_seconds > 0
          ? Math.round(step.timer_seconds)
          : undefined;

      return {
        order: step.order,
        instruction: step.instruction.trim(),
        ...(seconds ? { timer_seconds: seconds } : {}),
      };
    })
    .filter((step) => step.instruction.length > 0)
    .map((step, index) => ({
      ...step,
      order: index + 1,
    }));

  return { title, description, ingredients, steps };
}

export function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return "";
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (secs > 0) parts.push(`${secs}s`);
  return parts.join(" ");
}

export function saveImportedDraft(draft: RecipeDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      IMPORT_DRAFT_STORAGE_KEY,
      JSON.stringify(draft),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function getImportedDraftRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(IMPORT_DRAFT_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function parseImportedDraftRaw(raw: string | null): RecipeDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<RecipeDraft>;
    return {
      title: typeof parsed.title === "string" ? parsed.title : "",
      description:
        typeof parsed.description === "string" ? parsed.description : "",
      ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients : [],
      steps: Array.isArray(parsed.steps) ? parsed.steps : [],
    };
  } catch {
    return null;
  }
}

export function clearImportedDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(IMPORT_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function listMyRecipes(): Promise<Recipe[]> {
  const supabase = createClient();
  const user = await getCurrentUser(supabase);
  if (!user) return [];

  const { data, error } = await supabase
    .from("recipes")
    .select("*")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(mapRecipeRow);
}

export async function getRecipeById(id: string): Promise<Recipe | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("recipes")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? mapRecipeRow(data) : null;
}

export async function createRecipe(draft: RecipeDraft): Promise<Recipe> {
  const sanitized = sanitizeRecipeDraft(draft);
  if (!sanitized.title) {
    throw new Error("Please give your recipe a title.");
  }

  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("recipes")
    .insert({
      user_id: user.id,
      title: sanitized.title,
      description: sanitized.description || null,
      ingredients: sanitized.ingredients as unknown as Json,
      steps: sanitized.steps as unknown as Json,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to save recipe.");
  }

  clearImportedDraft();
  return mapRecipeRow(data);
}

export async function updateRecipe(
  id: string,
  draft: RecipeDraft,
): Promise<Recipe> {
  const sanitized = sanitizeRecipeDraft(draft);
  if (!sanitized.title) {
    throw new Error("Please give your recipe a title.");
  }

  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("recipes")
    .update({
      title: sanitized.title,
      description: sanitized.description || null,
      ingredients: sanitized.ingredients as unknown as Json,
      steps: sanitized.steps as unknown as Json,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to update recipe.");
  }

  return mapRecipeRow(data);
}

export async function deleteRecipe(id: string): Promise<void> {
  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const { error } = await supabase
    .from("recipes")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(error.message);
  }
}
