"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Camera, ShoppingBasket } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Recipes", icon: BookOpen },
  { href: "/shopping", label: "Shopping", icon: ShoppingBasket },
  { href: "/cooked", label: "Cooked", icon: Camera },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  if (pathname.startsWith("/r/")) {
    return null;
  }

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid max-w-lg grid-cols-3">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === "/"
              ? pathname === "/" || pathname.startsWith("/recipes")
              : pathname === href || pathname.startsWith(`${href}/`);

          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex min-h-16 flex-col items-center justify-center gap-1 px-2 py-2.5 text-xs font-medium transition-colors ${
                isActive
                  ? "text-stone-950"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-10 rounded-full bg-stone-950"
                />
              )}
              <Icon
                className="h-6 w-6"
                strokeWidth={isActive ? 2.4 : 1.8}
                aria-hidden="true"
              />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
