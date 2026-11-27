export default function ShoppingPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-stone-950">
          Shopping
        </h1>
        <p className="text-sm text-stone-600">
          Your checkable shopping list and kitchen staples arrive in Slice 4.
        </p>
      </header>

      <section className="rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-10 text-center">
        <p className="text-sm font-medium text-stone-900">
          Shopping list is empty
        </p>
        <p className="mt-1 text-sm text-stone-500">
          Ingredients you add from recipes will appear here.
        </p>
      </section>
    </div>
  );
}
