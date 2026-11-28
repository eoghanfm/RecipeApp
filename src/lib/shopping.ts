import { ensureAuthenticatedUser, getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import type { ShoppingItemRow, StapleRow } from "@/types/database";

export const STARTER_STAPLES = [
  "Salt",
  "Black pepper",
  "Olive oil",
  "Garlic",
  "Soy sauce",
] as const;

export interface NewShoppingItemInput {
  name: string;
  amount?: string | null;
  recipeId?: string | null;
}

export interface AddShoppingBatchResult {
  added: ShoppingItemRow[];
  skippedDuplicates: number;
}

function normalizeItemName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Case-insensitive loose substring match between a recipe ingredient name
 * and the user's staples list (e.g. "olive oil" matches "extra virgin olive oil").
 */
export function findMatchingStaple(
  ingredientName: string,
  staples: readonly StapleRow[],
): StapleRow | null {
  const normIng = normalizeItemName(ingredientName);
  if (normIng.length < 2) return null;

  for (const staple of staples) {
    const normStaple = normalizeItemName(staple.name);
    if (normStaple.length < 2) continue;

    if (normIng.includes(normStaple) || normStaple.includes(normIng)) {
      return staple;
    }
  }

  return null;
}

export async function listShoppingItems(): Promise<ShoppingItemRow[]> {
  const supabase = createClient();
  const user = await getCurrentUser(supabase);
  if (!user) return [];

  const { data, error } = await supabase
    .from("shopping_items")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function addShoppingItem(
  input: NewShoppingItemInput,
): Promise<ShoppingItemRow> {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error("Enter an item name.");
  }

  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("shopping_items")
    .insert({
      user_id: user.id,
      name: trimmedName,
      amount: input.amount?.trim() || null,
      recipe_id: input.recipeId ?? null,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to add item.");
  }

  return data;
}

/**
 * Adds selected ingredients to the shopping list while skipping exact duplicate
 * unchecked items already on the list (case-insensitive trimmed name match).
 */
export async function addShoppingItemsBatch(
  items: readonly NewShoppingItemInput[],
): Promise<AddShoppingBatchResult> {
  const cleaned = items
    .map((item) => ({
      name: item.name.trim(),
      amount: item.amount?.trim() || null,
      recipeId: item.recipeId ?? null,
    }))
    .filter((item) => item.name.length > 0);

  if (cleaned.length === 0) {
    return { added: [], skippedDuplicates: 0 };
  }

  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const { data: existingUnchecked, error: fetchError } = await supabase
    .from("shopping_items")
    .select("name")
    .eq("user_id", user.id)
    .eq("checked", false);

  if (fetchError) {
    throw new Error(fetchError.message);
  }

  const existingNames = new Set(
    (existingUnchecked ?? []).map((row) => normalizeItemName(row.name)),
  );

  const toInsert: Array<{
    user_id: string;
    name: string;
    amount: string | null;
    recipe_id: string | null;
  }> = [];
  let skippedDuplicates = 0;

  for (const item of cleaned) {
    const key = normalizeItemName(item.name);
    if (existingNames.has(key)) {
      skippedDuplicates += 1;
      continue;
    }
    existingNames.add(key);
    toInsert.push({
      user_id: user.id,
      name: item.name,
      amount: item.amount,
      recipe_id: item.recipeId,
    });
  }

  if (toInsert.length === 0) {
    return { added: [], skippedDuplicates };
  }

  const { data, error } = await supabase
    .from("shopping_items")
    .insert(toInsert)
    .select("*");

  if (error) {
    throw new Error(error.message);
  }

  return {
    added: data ?? [],
    skippedDuplicates,
  };
}

export async function toggleShoppingItem(
  id: string,
  checked: boolean,
): Promise<ShoppingItemRow> {
  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("shopping_items")
    .update({ checked })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to update item.");
  }

  return data;
}

export async function deleteShoppingItem(id: string): Promise<void> {
  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const { error } = await supabase
    .from("shopping_items")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(error.message);
  }
}

export async function clearCheckedShoppingItems(): Promise<void> {
  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const { error } = await supabase
    .from("shopping_items")
    .delete()
    .eq("user_id", user.id)
    .eq("checked", true);

  if (error) {
    throw new Error(error.message);
  }
}

export async function listStaples(): Promise<StapleRow[]> {
  const supabase = createClient();
  const user = await getCurrentUser(supabase);
  if (!user) return [];

  const { data, error } = await supabase
    .from("staples")
    .select("*")
    .eq("user_id", user.id)
    .order("name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function addStaple(name: string): Promise<StapleRow> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Enter a staple name.");
  }

  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("staples")
    .insert({
      user_id: user.id,
      name: trimmed,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error(`"${trimmed}" is already in your staples.`);
    }
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error("Failed to add staple.");
  }

  return data;
}

export async function seedStarterStaples(): Promise<StapleRow[]> {
  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const existing = await listStaples();
  const existingNames = new Set(existing.map((s) => normalizeItemName(s.name)));

  const toInsert = STARTER_STAPLES.filter(
    (name) => !existingNames.has(normalizeItemName(name)),
  ).map((name) => ({
    user_id: user.id,
    name,
  }));

  if (toInsert.length > 0) {
    const { error } = await supabase.from("staples").insert(toInsert);
    if (error && error.code !== "23505") {
      throw new Error(error.message);
    }
  }

  return listStaples();
}

export async function deleteStaple(id: string): Promise<void> {
  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const { error } = await supabase
    .from("staples")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(error.message);
  }
}
