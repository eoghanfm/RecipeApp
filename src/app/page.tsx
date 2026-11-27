import { GuestAuthCheck } from "@/components/GuestAuthCheck";

export default function RecipesPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-stone-950">
          Recipes
        </h1>
        <p className="text-sm text-stone-600">
          Your personal kitchen library. Recipe CRUD &amp; AI import arrive in
          Slice 2.
        </p>
      </header>

      <GuestAuthCheck />
    </div>
  );
}
