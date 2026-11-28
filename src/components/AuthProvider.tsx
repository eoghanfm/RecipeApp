"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { AuthModal } from "@/components/AuthModal";
import { isIdentityAlreadyExistsError } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export type AuthModalMode = "upgrade" | "signin";

export interface OpenAuthModalOptions {
  mode?: AuthModalMode;
  notice?: string;
  nextPath?: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAnonymous: boolean;
  isPermanent: boolean;
  openAuthModal: (options?: OpenAuthModalOptions) => void;
  closeAuthModal: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(configured);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<AuthModalMode>("upgrade");
  const [modalNotice, setModalNotice] = useState<string | null>(null);
  const [modalNextPath, setModalNextPath] = useState<string | undefined>(
    undefined,
  );

  useEffect(() => {
    if (!configured) return;

    const supabase = createClient();
    let cancelled = false;

    async function init() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!cancelled) {
        setUser(session?.user ?? null);
        setLoading(false);
      }

      // Check for OAuth redirect errors (e.g., identity_already_exists when
      // a guest tries to link a Google account that already exists).
      const url = new URL(window.location.href);
      const authError = url.searchParams.get("auth_error");
      const authErrorDesc = url.searchParams.get("auth_error_desc");

      if (authError && !cancelled) {
        url.searchParams.delete("auth_error");
        url.searchParams.delete("auth_error_desc");
        window.history.replaceState({}, "", url.pathname + url.search + url.hash);

        if (
          isIdentityAlreadyExistsError({
            code: authError,
            message: authErrorDesc ?? "",
          })
        ) {
          setModalMode("signin");
          setModalNotice(
            "That Google account is already registered. Sign in below to access your existing account.",
          );
        } else {
          setModalMode("signin");
          setModalNotice(
            authErrorDesc || "Sign-in did not complete. Please try again.",
          );
        }
        setModalOpen(true);
      }
    }

    void init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!cancelled) {
        setUser(session?.user ?? null);
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [configured]);

  const isAnonymous = Boolean(user?.is_anonymous);
  const isPermanent = Boolean(user && !user.is_anonymous);

  const openAuthModal = useCallback(
    (options?: OpenAuthModalOptions) => {
      const defaultMode: AuthModalMode =
        options?.mode ?? (user && !user.is_anonymous ? "signin" : "upgrade");
      setModalMode(defaultMode);
      setModalNotice(options?.notice ?? null);
      setModalNextPath(
        options?.nextPath ??
          (typeof window !== "undefined" ? window.location.pathname : "/"),
      );
      setModalOpen(true);
    },
    [user],
  );

  const closeAuthModal = useCallback(() => {
    setModalOpen(false);
    setModalNotice(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAnonymous,
        isPermanent,
        openAuthModal,
        closeAuthModal,
      }}
    >
      {children}
      <AuthModal
        open={modalOpen}
        initialMode={modalMode}
        initialNotice={modalNotice}
        nextPath={modalNextPath}
        user={user}
        onClose={closeAuthModal}
      />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
