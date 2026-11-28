import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

export interface AuthSessionResult {
  user: User;
  isAnonymous: boolean;
  createdGuestSession: boolean;
}

export interface EmailUpgradeResult {
  user: User | null;
  requiresEmailConfirmation: boolean;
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

export function isIdentityAlreadyExistsError(error: unknown): boolean {
  if (!error) return false;
  const code =
    typeof error === "object" && "code" in error && typeof error.code === "string"
      ? error.code.toLowerCase()
      : "";
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === "string"
        ? error.toLowerCase()
        : "";

  return (
    code === "identity_already_exists" ||
    code === "email_exists" ||
    code === "user_already_exists" ||
    message.includes("identity_already_exists") ||
    message.includes("email_exists") ||
    message.includes("user_already_exists") ||
    message.includes("identity is already linked") ||
    message.includes("already been registered") ||
    message.includes("already registered") ||
    message.includes("already exists") ||
    message.includes("already in use")
  );
}

function buildCallbackUrl(nextPath?: string): string {
  const url = new URL("/auth/callback", window.location.origin);
  if (nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")) {
    url.searchParams.set("next", nextPath);
  }
  return url.toString();
}

export async function linkGoogleIdentity(nextPath?: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.auth.linkIdentity({
    provider: "google",
    options: {
      redirectTo: buildCallbackUrl(nextPath),
    },
  });

  if (error) {
    throw error;
  }
}

export async function signInWithGoogleOAuth(nextPath?: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: buildCallbackUrl(nextPath),
    },
  });

  if (error) {
    throw error;
  }
}

export async function upgradeGuestWithEmailPassword(
  email: string,
  password: string,
  nextPath?: string,
): Promise<EmailUpgradeResult> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.updateUser(
    {
      email: email.trim(),
      password,
    },
    {
      emailRedirectTo: buildCallbackUrl(nextPath),
    },
  );

  if (error) {
    throw error;
  }

  // If Supabase requires email verification before finalizing the upgrade,
  // `new_email` will be populated while `is_anonymous` remains true until confirmed.
  const requiresEmailConfirmation = Boolean(
    data.user?.new_email && data.user.is_anonymous,
  );

  return {
    user: data.user ?? null,
    requiresEmailConfirmation,
  };
}

export async function signUpWithEmailPassword(
  email: string,
  password: string,
  nextPath?: string,
): Promise<EmailUpgradeResult> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: buildCallbackUrl(nextPath),
    },
  });

  if (error) {
    throw error;
  }

  // Supabase obfuscates duplicate signups when email confirmation is enabled
  // by returning a user object with an empty identities array instead of an error.
  if (
    data.user &&
    (!data.user.identities || data.user.identities.length === 0)
  ) {
    const duplicateError = new Error(
      "An account with this email already exists.",
    ) as Error & { code?: string };
    duplicateError.code = "user_already_exists";
    throw duplicateError;
  }

  const requiresEmailConfirmation = Boolean(data.user && !data.session);
  return {
    user: data.user ?? null,
    requiresEmailConfirmation,
  };
}

export async function signInWithEmailPassword(
  email: string,
  password: string,
): Promise<User> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error || !data.user) {
    throw error ?? new Error("Failed to sign in.");
  }

  return data.user;
}

export async function signOutUser(): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw error;
  }
}
