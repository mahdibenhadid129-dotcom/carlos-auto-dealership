import { NextResponse } from "next/server";
import { SESSION_ACTIVITY_COOKIE } from "@/lib/auth";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export async function POST() {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore signout error and clear session activity cookie anyway
    }
  }

  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } }
  );
  res.cookies.delete(SESSION_ACTIVITY_COOKIE);
  return res;
}
