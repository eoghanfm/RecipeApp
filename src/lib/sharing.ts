import { ensureAuthenticatedUser } from "@/lib/auth";
import { mapRecipeRow, type Recipe } from "@/lib/recipes";
import { createClient } from "@/lib/supabase/client";
import type { Json } from "@/types/database";

const SLUG_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

function randomSuffix(length = 6): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += SLUG_ALPHABET[bytes[i] % SLUG_ALPHABET.length];
  }
  return out;
}

export function generateShareSlug(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36)
    .replace(/-+$/g, "");

  const suffix = randomSuffix(6);
  return base ? `${base}-${suffix}` : `recipe-${suffix}`;
}

export async function setRecipePublicSharing(params: {
  recipeId: string;
  title: string;
  isPublic: boolean;
  existingSlug: string | null;
}): Promise<Recipe> {
  const supabase = createClient();
  const { user, isAnonymous } = await ensureAuthenticatedUser(supabase);

  if (params.isPublic && isAnonymous) {
    throw new Error("Sign in to publish shareable recipe links.");
  }

  if (!params.isPublic) {
    const { data, error } = await supabase
      .from("recipes")
      .update({ is_public: false })
      .eq("id", params.recipeId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Failed to disable public sharing.");
    }

    return mapRecipeRow(data);
  }

  // Turning ON: reuse existing slug if available, else generate a unique slug
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const slug =
      attempt === 0 && params.existingSlug
        ? params.existingSlug
        : generateShareSlug(params.title);

    const { data, error } = await supabase
      .from("recipes")
      .update({
        is_public: true,
        share_slug: slug,
      })
      .eq("id", params.recipeId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (!error && data) {
      return mapRecipeRow(data);
    }

    // Retry with a fresh random suffix on unique slug collision
    if (error?.code === "23505") {
      continue;
    }

    throw new Error(error?.message ?? "Failed to enable public link.");
  }

  throw new Error("Could not generate a unique share link. Please try again.");
}

export async function clonePublicRecipeToMyKitchen(
  source: Recipe,
): Promise<Recipe> {
  const supabase = createClient();
  const { user } = await ensureAuthenticatedUser(supabase);

  const { data, error } = await supabase
    .from("recipes")
    .insert({
      user_id: user.id,
      title: source.title,
      description: source.description,
      cover_image_url: source.cover_image_url,
      ingredients: source.ingredients as unknown as Json,
      steps: source.steps as unknown as Json,
      is_public: false,
      share_slug: null,
      forked_from_id: source.id,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to save recipe to your kitchen.");
  }

  return mapRecipeRow(data);
}
