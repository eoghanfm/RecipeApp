import type { ReactNode } from "react";
import { BottomNav } from "@/components/BottomNav";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-stone-50">
      <main className="flex-1 px-4 pt-6 pb-24">{children}</main>
      <BottomNav />
    </div>
  );
}
