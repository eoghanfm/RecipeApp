import { ensureAuthenticatedUser, getCurrentUser } from "@/lib/auth";
import { compressImageToWebP } from "@/lib/imageCompression";
import { createClient } from "@/lib/supabase/client";
import type { MealLogRow } from "@/types/database";

export const MEAL_PHOTOS_BUCKET = "meal-photos";
const SIGNED_URL_TTL_SECONDS = 3600;

export interface MealLogItem extends MealLogRow {
  signedPhotoUrl: string | null;
  recipeTitle: string | null;
}

interface MealLogJoinedRow extends MealLogRow {
  recipes: { title: string } | { title: string }[] | null;
}

function generatePhotoId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function isAbsoluteUrl(path: string): boolean {
  return path.startsWith("http://") || path.startsWith("https://");
}

function extractRecipeTitle(
  relation: MealLogJoinedRow["recipes"],
): string | null {
  if (!relation) return null;
  if (Array.isArray(relation)) {
    return relation[0]?.title ?? null;
  }
  return relation.title ?? null;
}

async function signPhotoUrls(
  paths: string[],
): Promise<Map<string, string | null>> {
  const result = new Map<string, string | null>();
  const storagePaths: string[] = [];

  for (const path of paths) {
    if (!path) continue;
    if (isAbsoluteUrl(path)) {
      result.set(path, path);
    } else {
      storagePaths.push(path);
    }
  }

  if (storagePaths.length === 0) {
    return result;
  }

  const supabase = createClient();
  const { data, error } = await supabase.storage
    .from(MEAL_PHOTOS_BUCKET)
    .createSignedUrls(storagePaths, SIGNED_URL_TTL_SECONDS);

  if (error || !data) {
    return result;
  }

  data.forEach((entry, index) => {
    const key = entry.path ?? storagePaths[index];
    if (key) {
      result.set(key, entry.signedUrl || null);
    }
  });

  return result;
}

export async function listMealLogsForRecipe(
  recipeId: string,
): Promise<MealLogItem[]> {
  const supabase = createClient();
  const user = await getCurrentUser(supabase);
  if (!user) return [];

  const { data, error } = await supabase
    .from("meal_logs")
    .select("*")
    .eq("recipe_id", recipeId)
    .eq("user_id", user.id)
    .order("cooked_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const rows = data ?? [];
  const signedMap = await signPhotoUrls(rows.map((r) => r.photo_url));

  return rows.map((row) => ({
    ...row,
    signedPhotoUrl: signedMap.get(row.photo_url) ?? null,
    recipeTitle: null,
  }));
}

export async function listAllMealLogs(): Promise<MealLogItem[]> {
  const supabase = createClient();
  const user = await getCurrentUser(supabase);
  if (!user) return [];

  const { data, error } = await supabase
    .from("meal_logs")
    .select("*, recipes(title)")
    .eq("user_id", user.id)
    .order("cooked_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const rows = (data ?? []) as unknown as MealLogJoinedRow[];
  const signedMap = await signPhotoUrls(rows.map((r) => r.photo_url));

  return rows.map((row) => ({
    id: row.id,
    recipe_id: row.recipe_id,
    user_id: row.user_id,
    photo_url: row.photo_url,
    notes: row.notes,
    cooked_at: row.cooked_at,
    signedPhotoUrl: signedMap.get(row.photo_url) ?? null,
    recipeTitle: extractRecipeTitle(row.recipes),
  }));
}

export async function createMealLog(params: {
  recipeId: string;
  file: File;
  notes?: string;
}): Promise<MealLogItem> {
  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const compressed = await compressImageToWebP(params.file, 1200, 0.8);
  const storagePath = `${user.id}/${generatePhotoId()}.${compressed.extension}`;

  const { error: uploadError } = await supabase.storage
    .from(MEAL_PHOTOS_BUCKET)
    .upload(storagePath, compressed.blob, {
      contentType: compressed.contentType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(
      `Photo upload failed: ${uploadError.message}. Make sure supabase/storage_setup.sql has been run.`,
    );
  }

  const { data, error: insertError } = await supabase
    .from("meal_logs")
    .insert({
      recipe_id: params.recipeId,
      user_id: user.id,
      photo_url: storagePath,
      notes: params.notes?.trim() || null,
    })
    .select("*")
    .single();

  if (insertError || !data) {
    // Clean up orphaned storage file if DB insert fails
    await supabase.storage.from(MEAL_PHOTOS_BUCKET).remove([storagePath]);
    throw new Error(insertError?.message ?? "Failed to save meal log.");
  }

  const signedMap = await signPhotoUrls([data.photo_url]);

  return {
    ...data,
    signedPhotoUrl: signedMap.get(data.photo_url) ?? null,
    recipeTitle: null,
  };
}

export async function deleteMealLog(log: {
  id: string;
  photo_url: string;
}): Promise<void> {
  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const { error } = await supabase
    .from("meal_logs")
    .delete()
    .eq("id", log.id)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(error.message);
  }

  if (log.photo_url && !isAbsoluteUrl(log.photo_url)) {
    await supabase.storage.from(MEAL_PHOTOS_BUCKET).remove([log.photo_url]);
  }
}

export function formatCookedDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}
