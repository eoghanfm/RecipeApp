"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  Share2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import type { Recipe } from "@/lib/recipes";
import { setRecipePublicSharing } from "@/lib/sharing";

interface ShareRecipeModalProps {
  open: boolean;
  recipe: Recipe;
  onRecipeUpdated: (updated: Recipe) => void;
  onClose: () => void;
}

export function ShareRecipeModal({
  open,
  recipe,
  onRecipeUpdated,
  onClose,
}: ShareRecipeModalProps) {
  if (!open) return null;
  return (
    <ShareRecipeModalContent
      recipe={recipe}
      onRecipeUpdated={onRecipeUpdated}
      onClose={onClose}
    />
  );
}

function ShareRecipeModalContent({
  recipe,
  onRecipeUpdated,
  onClose,
}: Omit<ShareRecipeModalProps, "open">) {
  const { isPermanent, openAuthModal } = useAuth();
  const [updating, setUpdating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const shareUrl =
    recipe.is_public && recipe.share_slug
      ? `${origin}/r/${recipe.share_slug}`
      : null;

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !updating) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [updating, onClose]);

  async function handleTogglePublic() {
    if (updating) return;
    setUpdating(true);
    setError(null);
    setCopied(false);

    try {
      const updated = await setRecipePublicSharing({
        recipeId: recipe.id,
        title: recipe.title,
        isPublic: !recipe.is_public,
        existingSlug: recipe.share_slug,
      });
      onRecipeUpdated(updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update share settings.",
      );
    } finally {
      setUpdating(false);
    }
  }

  async function handleCopy() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy automatically — select and copy the URL above.");
    }
  }

  async function handleNativeShare() {
    if (!shareUrl || !canNativeShare) return;
    try {
      await navigator.share({
        title: recipe.title,
        text: recipe.description ?? `Check out ${recipe.title}`,
        url: shareUrl,
      });
    } catch {
      // User cancelled native share sheet
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !updating) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:pb-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Share2 className="h-5 w-5 text-stone-950" aria-hidden="true" />
            <h2
              id="share-modal-title"
              className="text-lg font-bold text-stone-950"
            >
              Share Recipe
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={updating}
            aria-label="Close share modal"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!isPermanent ? (
          <div className="mt-4 space-y-4">
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
              <div className="flex items-start gap-3">
                <Lock
                  className="mt-0.5 h-5 w-5 shrink-0 text-stone-700"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-stone-950">
                    Sign in to publish shareable links
                  </p>
                  <p className="text-sm leading-relaxed text-stone-600">
                    You&apos;re currently using a guest session. Upgrade your
                    account to keep all your saved recipes and share read-only
                    links with friends.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                openAuthModal({ mode: "upgrade" });
              }}
              className="flex min-h-12 w-full items-center justify-center rounded-xl bg-stone-950 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-stone-800"
            >
              Sign in / Upgrade Account
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Public Link Toggle */}
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-stone-50 p-4">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  {recipe.is_public ? (
                    <Globe
                      className="h-4 w-4 text-emerald-700"
                      aria-hidden="true"
                    />
                  ) : (
                    <Lock
                      className="h-4 w-4 text-stone-500"
                      aria-hidden="true"
                    />
                  )}
                  <span className="text-sm font-bold text-stone-950">
                    Public Link
                  </span>
                </div>
                <p className="text-xs text-stone-600">
                  {recipe.is_public
                    ? "Anyone with this link can view, cook, or save a copy."
                    : "Private — only visible in your kitchen."}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={recipe.is_public}
                aria-label="Toggle public link"
                disabled={updating}
                onClick={() => void handleTogglePublic()}
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
                  recipe.is_public ? "bg-emerald-600" : "bg-stone-300"
                }`}
              >
                <span
                  className={`inline-flex h-6 w-6 transform items-center justify-center rounded-full bg-white shadow-sm transition-transform ${
                    recipe.is_public ? "translate-x-7" : "translate-x-1"
                  }`}
                >
                  {updating && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-stone-600" />
                  )}
                </span>
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            {shareUrl && (
              <div className="space-y-3">
                <div className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-3">
                  <p className="font-mono text-xs break-all text-stone-800 select-all">
                    {shareUrl}
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
                      copied
                        ? "bg-emerald-600 text-white"
                        : "bg-stone-950 text-white hover:bg-stone-800"
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4" strokeWidth={2.6} />
                        <span>Link Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>

                  {canNativeShare && (
                    <button
                      type="button"
                      onClick={() => void handleNativeShare()}
                      className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-950 hover:bg-stone-100"
                    >
                      <Share2 className="h-4 w-4" />
                      <span>Share</span>
                    </button>
                  )}
                </div>

                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-950"
                >
                  <span>Open public link</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
