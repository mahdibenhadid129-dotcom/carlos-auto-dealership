import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const SESSION_ACTIVITY_COOKIE = "carlos_last_active";

export function getSessionTimeoutMs(): number {
  const mins = Number(process.env.ADMIN_SESSION_TIMEOUT_MINUTES || "30");
  const safeMins = Number.isFinite(mins) && mins >= 5 && mins <= 480 ? mins : 30;
  return safeMins * 60 * 1000;
}

export function isConfiguredOwnerUser(user: Pick<User, "id" | "email"> | null): boolean {
  if (!user) return false;

  const ownerUserId = process.env.OWNER_USER_ID?.trim();
  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();

  // Fail closed if owner identity is not configured or still using placeholder UUID
  if (!ownerUserId || ownerUserId === "00000000-0000-0000-0000-000000000000") {
    return false;
  }

  if (user.id !== ownerUserId) {
    return false;
  }

  if (ownerEmail && user.email?.toLowerCase() !== ownerEmail) {
    return false;
  }

  return true;
}

/**
 * Server-side owner verification. Calls supabase.auth.getUser() to validate the JWT
 * against Supabase Auth (never trusts unverified cookie payload) and checks the single owner identity.
 */
export async function getVerifiedOwner(): Promise<{
  user: User;
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
} | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    if (!isConfiguredOwnerUser(user)) {
      return null;
    }

    return { user, supabase };
  } catch {
    return null;
  }
}
