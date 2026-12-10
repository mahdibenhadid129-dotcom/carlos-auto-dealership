import { NextResponse } from "next/server";
import {
  getSessionTimeoutMs,
  isConfiguredOwnerUser,
  SESSION_ACTIVITY_COOKIE,
} from "@/lib/auth";
import { checkRateLimit, getClientIp, resetRateLimit } from "@/lib/rate-limit";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validation";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  const ip = getClientIp(request);

  const ipLimit = checkRateLimit("login-ip", ip, MAX_ATTEMPTS, WINDOW_MS);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      {
        error: `Too many failed login attempts. Try again in ${Math.ceil(ipLimit.retryAfterSeconds / 60)} minute(s).`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(ipLimit.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Supabase environment variables are not configured yet. Update .env.local first.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const emailLimit = checkRateLimit(
    "login-email",
    email,
    MAX_ATTEMPTS,
    WINDOW_MS
  );
  if (!emailLimit.allowed) {
    return NextResponse.json(
      {
        error: `Too many failed login attempts. Try again in ${Math.ceil(emailLimit.retryAfterSeconds / 60)} minute(s).`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(emailLimit.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const configuredOwnerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (configuredOwnerEmail && email !== configuredOwnerEmail) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: parsed.data.password,
    });

    if (error || !data.user || !isConfiguredOwnerUser(data.user)) {
      if (data.user) {
        await supabase.auth.signOut();
      }
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    resetRateLimit("login-ip", ip);
    resetRateLimit("login-email", email);

    const timeoutMs = getSessionTimeoutMs();
    const res = NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );

    res.cookies.set(SESSION_ACTIVITY_COOKIE, String(Date.now()), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.ceil(timeoutMs / 1000) + 60,
    });

    return res;
  } catch {
    return NextResponse.json(
      { error: "Authentication error. Please try again." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
