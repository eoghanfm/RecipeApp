"use client";

import { useMemo, useSyncExternalStore } from "react";
import { RecipeEditor } from "@/components/RecipeEditor";
import { getImportedDraftRaw, parseImportedDraftRaw } from "@/lib/recipes";

const emptySubscribe = () => () => {};

function getClientImportedDraftSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get("imported") !== "1") return null;
  return getImportedDraftRaw();
}

export default function NewRecipePage() {
  const rawDraft = useSyncExternalStore(
    emptySubscribe,
    getClientImportedDraftSnapshot,
    () => null,
  );

  const importedDraft = useMemo(
    () => parseImportedDraftRaw(rawDraft),
    [rawDraft],
  );

  return (
    <RecipeEditor
      key={importedDraft ? "imported" : "manual"}
      mode="create"
      initialDraft={importedDraft ?? undefined}
      wasImported={Boolean(importedDraft)}
    />
  );
}
