import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  getSessionTimeoutMs,
  isConfiguredOwnerUser,
  SESSION_ACTIVITY_COOKIE,
} from "@/lib/auth";

type CookieToSet = {
  name: string;
  value: string;
  options?: CookieOptions;
};

const MANAGEMENT_ROUTE = "/carlos-manage-8x42kp";
const ADMIN_API_PREFIX = "/api/admin";

function isSupabaseEnvReady(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      key &&
      url.startsWith("https://") &&
      !url.includes("your-project-ref") &&
      !key.includes("your-supabase-anon-key")
  );
}

function applyPrivateHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  response.headers.set(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, private"
  );
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isManagementPage =
    pathname === MANAGEMENT_ROUTE || pathname.startsWith(`${MANAGEMENT_ROUTE}/`);
  const isAdminApi =
    pathname === ADMIN_API_PREFIX || pathname.startsWith(`${ADMIN_API_PREFIX}/`);

  if (!isManagementPage && !isAdminApi) {
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });
  applyPrivateHeaders(response);

  if (!isSupabaseEnvReady()) {
    if (isAdminApi) {
      return applyPrivateHeaders(
        NextResponse.json(
          { error: "Authentication service is not configured." },
          { status: 503 }
        )
      );
    }
    if (pathname !== MANAGEMENT_ROUTE) {
      const loginUrl = new URL(MANAGEMENT_ROUTE, request.url);
      return applyPrivateHeaders(NextResponse.redirect(loginUrl));
    }
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          applyPrivateHeaders(response);
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Enforce automatic inactivity session timeout
  const lastActiveRaw = request.cookies.get(SESSION_ACTIVITY_COOKIE)?.value;
  const lastActiveMs = lastActiveRaw ? Number(lastActiveRaw) : NaN;
  const timeoutMs = getSessionTimeoutMs();
  const isTimedOut =
    Number.isFinite(lastActiveMs) && Date.now() - lastActiveMs > timeoutMs;

  if (isTimedOut) {
    await supabase.auth.signOut();
    response.cookies.delete(SESSION_ACTIVITY_COOKIE);
    if (isAdminApi) {
      const expiredRes = NextResponse.json(
        { error: "Session expired due to inactivity. Please log in again." },
        { status: 401 }
      );
      expiredRes.cookies.delete(SESSION_ACTIVITY_COOKIE);
      return applyPrivateHeaders(expiredRes);
    }
    if (pathname !== MANAGEMENT_ROUTE) {
      const loginUrl = new URL(`${MANAGEMENT_ROUTE}?reason=timeout`, request.url);
      const redirectRes = NextResponse.redirect(loginUrl);
      redirectRes.cookies.delete(SESSION_ACTIVITY_COOKIE);
      return applyPrivateHeaders(redirectRes);
    }
    return response;
  }

  // Verify user server-side against Supabase Auth
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isOwner = isConfiguredOwnerUser(user);

  if (!isOwner) {
    if (user) {
      await supabase.auth.signOut();
    }
    if (isAdminApi) {
      return applyPrivateHeaders(
        NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      );
    }
    if (pathname !== MANAGEMENT_ROUTE) {
      const loginUrl = new URL(MANAGEMENT_ROUTE, request.url);
      return applyPrivateHeaders(NextResponse.redirect(loginUrl));
    }
    return response;
  }

  // Sliding idle-timeout refresh for authenticated owner
  response.cookies.set(SESSION_ACTIVITY_COOKIE, String(Date.now()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.ceil(timeoutMs / 1000) + 60,
  });

  return response;
}

export const config = {
  matcher: ["/carlos-manage-8x42kp/:path*", "/api/admin/:path*"],
};
