import type { ReactNode } from "react";
import { AuthProvider } from "@/components/AuthProvider";
import { BottomNav } from "@/components/BottomNav";
import { TopHeader } from "@/components/TopHeader";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <AuthProvider>
      <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-stone-50">
        <TopHeader />
        <main className="flex-1 px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
          {children}
        </main>
        <BottomNav />
      </div>
    </AuthProvider>
  );
}
