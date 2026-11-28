"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { User } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export function TopHeader() {
  const pathname = usePathname();
  const { user, isAnonymous, isPermanent, openAuthModal } = useAuth();

  // Public shared links render their own minimal header
  if (pathname.startsWith("/r/")) {
    return null;
  }

  const initial = user?.email?.[0]?.toUpperCase() ?? null;

  return (
    <div className="flex items-center justify-between px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-1">
      <Link
        href="/"
        className="text-sm font-bold tracking-tight text-stone-500 transition-colors hover:text-stone-950"
      >
        Kitchen
      </Link>

      <button
        type="button"
        onClick={() => openAuthModal()}
        aria-label={
          isPermanent
            ? "Account settings"
            : isAnonymous
              ? "Guest account — tap to save or sign in"
              : "Sign in"
        }
        className="flex min-h-10 items-center gap-2 rounded-full border border-stone-200 bg-white py-1 pr-3 pl-1.5 text-xs font-semibold text-stone-800 transition-colors hover:border-stone-300 hover:bg-stone-100"
      >
        {isPermanent && initial ? (
          <>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-stone-950 text-xs font-bold text-white">
              {initial}
            </span>
            <span className="max-w-28 truncate">{user?.email}</span>
          </>
        ) : (
          <>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-stone-100 text-stone-600">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span>{isAnonymous ? "Guest" : "Sign in"}</span>
          </>
        )}
      </button>
    </div>
  );
}
