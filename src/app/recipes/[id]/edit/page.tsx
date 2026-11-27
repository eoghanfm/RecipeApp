"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RecipeEditor } from "@/components/RecipeEditor";
import { getRecipeById, type Recipe } from "@/lib/recipes";

interface EditRecipePageProps {
  params: Promise<{ id: string }>;
}

export default function EditRecipePage({ params }: EditRecipePageProps) {
  const { id } = use(params);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await getRecipeById(id);
        if (!cancelled) {
          setRecipe(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load recipe.",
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
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-11 w-40 animate-pulse rounded-xl bg-stone-200" />
        <div className="h-12 animate-pulse rounded-xl bg-white" />
        <div className="h-44 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (!recipe) {
    return (
      <div className="space-y-4">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-medium text-stone-900 hover:bg-stone-100"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Recipes</span>
        </Link>
        <section className="rounded-2xl border border-stone-200 bg-white p-6 text-center">
          <h1 className="text-lg font-bold text-stone-950">Recipe not found</h1>
          <p className="mt-1 text-sm text-stone-600">
            {error ?? "This recipe could not be loaded."}
          </p>
        </section>
      </div>
    );
  }

  return (
    <RecipeEditor
      mode="edit"
      recipeId={recipe.id}
      initialDraft={{
        title: recipe.title,
        description: recipe.description ?? "",
        ingredients: recipe.ingredients,
        steps: recipe.steps,
      }}
    />
  );
}
