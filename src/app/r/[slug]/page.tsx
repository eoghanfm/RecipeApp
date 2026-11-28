import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicRecipeView } from "@/components/PublicRecipeView";
import { mapRecipeRow, type Recipe } from "@/lib/recipes";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

interface PublicRecipePageProps {
  params: Promise<{ slug: string }>;
}

const getPublicRecipeBySlug = cache(
  async (slug: string): Promise<Recipe | null> => {
    if (!isSupabaseConfigured()) {
      return null;
    }

    const supabase = await createClient();
    const { data } = await supabase
      .from("recipes")
      .select("*")
      .eq("share_slug", slug)
      .eq("is_public", true)
      .maybeSingle();

    return data ? mapRecipeRow(data) : null;
  },
);

function buildShareDescription(recipe: Recipe): string {
  const customDesc = recipe.description?.trim();
  if (customDesc) {
    return customDesc;
  }

  const parts: string[] = [];
  if (recipe.ingredients.length > 0) {
    parts.push(
      `${recipe.ingredients.length} ${
        recipe.ingredients.length === 1 ? "ingredient" : "ingredients"
      }`,
    );
  }
  if (recipe.steps.length > 0) {
    parts.push(
      `${recipe.steps.length} ${recipe.steps.length === 1 ? "step" : "steps"}`,
    );
  }

  if (parts.length > 0) {
    return `${parts.join(" · ")} — Cook step-by-step with built-in timers or save to your kitchen.`;
  }

  return "View and cook this shared recipe with built-in timers.";
}

export async function generateMetadata({
  params,
}: PublicRecipePageProps): Promise<Metadata> {
  const { slug } = await params;
  const recipe = await getPublicRecipeBySlug(slug);

  if (!recipe) {
    return {
      title: "Recipe Not Found",
      description: "This shared recipe link was not found or is no longer public.",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const description = buildShareDescription(recipe);
  const coverImage = recipe.cover_image_url?.trim() || null;

  return {
    title: recipe.title,
    description,
    openGraph: {
      type: "article",
      siteName: "Kitchen",
      title: recipe.title,
      description,
      ...(coverImage
        ? {
            images: [
              {
                url: coverImage,
                alt: recipe.title,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: coverImage ? "summary_large_image" : "summary",
      title: recipe.title,
      description,
      ...(coverImage ? { images: [coverImage] } : {}),
    },
  };
}

export default async function PublicRecipePage({
  params,
}: PublicRecipePageProps) {
  const { slug } = await params;

  if (!isSupabaseConfigured()) {
    return (
      <div className="space-y-4 pt-[calc(1rem+env(safe-area-inset-top))]">
        <section className="rounded-2xl border border-stone-200 bg-white p-6 text-center">
          <h1 className="text-lg font-bold text-stone-950">
            Recipe unavailable
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Supabase is not configured for this environment.
          </p>
        </section>
      </div>
    );
  }

  const recipe = await getPublicRecipeBySlug(slug);

  if (!recipe) {
    return (
      <div className="space-y-5 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <Link
          href="/"
          className="text-sm font-bold tracking-tight text-stone-500 transition-colors hover:text-stone-950"
        >
          Kitchen
        </Link>

        <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 text-center">
          <h1 className="text-xl font-bold text-stone-950">
            Recipe not found or no longer public
          </h1>
          <p className="text-sm text-stone-600">
            This link may have been turned off by its owner or mistyped.
          </p>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-stone-950 px-5 text-sm font-semibold text-white transition-colors hover:bg-stone-800"
          >
            Go to Kitchen
          </Link>
        </section>
      </div>
    );
  }

  return <PublicRecipeView recipe={recipe} />;
}
