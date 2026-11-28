import Link from "next/link";
import { PublicRecipeView } from "@/components/PublicRecipeView";
import { mapRecipeRow } from "@/lib/recipes";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

interface PublicRecipePageProps {
  params: Promise<{ slug: string }>;
}

export default async function PublicRecipePage({
  params,
}: PublicRecipePageProps) {
  const { slug } = await params;

  if (!isSupabaseConfigured()) {
    return (
      <div className="space-y-4 pt-6">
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

  const supabase = await createClient();
  const { data } = await supabase
    .from("recipes")
    .select("*")
    .eq("share_slug", slug)
    .eq("is_public", true)
    .maybeSingle();

  if (!data) {
    return (
      <div className="space-y-5 pt-4">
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

  const recipe = mapRecipeRow(data);
  return <PublicRecipeView recipe={recipe} />;
}
