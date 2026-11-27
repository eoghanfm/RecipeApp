import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

export interface AuthSessionResult {
  user: User;
  isAnonymous: boolean;
  createdGuestSession: boolean;
}

let pendingAnonymousSignIn: Promise<AuthSessionResult> | null = null;

/**
 * Returns the currently signed-in user (permanent or anonymous) without
 * creating a new anonymous session. Useful for read-only views.
 */
export async function getCurrentUser(
  client?: SupabaseClient<Database>,
): Promise<User | null> {
  const supabase = client ?? createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session?.user) {
    return session.user;
  }

  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

/**
 * Silent Guest Mode helper.
 *
 * Call this right before any write action (creating a recipe, importing one,
 * adding a shopping item, or cloning a shared recipe). If no user session
 * exists yet, silently signs the visitor in anonymously via Supabase Auth so
 * their data persists immediately with zero login wall.
 */
export async function ensureAuthenticatedUser(
  client?: SupabaseClient<Database>,
): Promise<AuthSessionResult> {
  const supabase = client ?? createClient();

  const existingUser = await getCurrentUser(supabase);
  if (existingUser) {
    return {
      user: existingUser,
      isAnonymous: Boolean(existingUser.is_anonymous),
      createdGuestSession: false,
    };
  }

  if (pendingAnonymousSignIn) {
    return pendingAnonymousSignIn;
  }

  pendingAnonymousSignIn = (async () => {
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.user) {
      throw new Error(
        error?.message ??
          "Failed to start anonymous guest session. Ensure Anonymous Sign-Ins are enabled in Supabase Auth settings.",
      );
    }

    return {
      user: data.user,
      isAnonymous: Boolean(data.user.is_anonymous),
      createdGuestSession: true,
    };
  })();

  try {
    return await pendingAnonymousSignIn;
  } finally {
    pendingAnonymousSignIn = null;
  }
}
