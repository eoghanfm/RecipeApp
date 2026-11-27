import { RecipeDetail } from "@/components/RecipeDetail";

interface RecipeDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function RecipeDetailPage({
  params,
}: RecipeDetailPageProps) {
  const { id } = await params;
  return <RecipeDetail id={id} />;
}
