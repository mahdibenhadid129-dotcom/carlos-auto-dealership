import { NextResponse } from "next/server";
import { sendOwnerLeadNotification } from "@/lib/email";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { leadSubmissionSchema, sanitizeText } from "@/lib/validation";

export async function POST(request: Request) {
  const ip = getClientIp(request);

  // Anti-spam rate limit: max 10 submissions per IP per 15 minutes
  const limit = checkRateLimit("leads", ip, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error:
          "Too many inquiries submitted recently. Please wait a few minutes or message us directly on WhatsApp.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const parsed = leadSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message || "Please check all required fields.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  // Silent honeypot check: if a bot filled the hidden field, silently succeed
  // without storing spam or alerting the owner.
  if (parsed.data.website_url && parsed.data.website_url.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Online form storage is not connected yet. Please message us directly on WhatsApp for immediate assistance.",
      },
      { status: 503 }
    );
  }

  const cleanLead = {
    full_name: sanitizeText(parsed.data.full_name, 120),
    phone: sanitizeText(parsed.data.phone, 30),
    email: sanitizeText(parsed.data.email, 160).toLowerCase(),
    vehicle_id: parsed.data.vehicle_id || null,
    vehicle_title: parsed.data.vehicle_title
      ? sanitizeText(parsed.data.vehicle_title, 160)
      : null,
    message: sanitizeText(parsed.data.message || "", 1500),
    lead_type: parsed.data.lead_type,
    status: "new" as const,
  };

  if (cleanLead.full_name.length < 2 || cleanLead.phone.length < 7) {
    return NextResponse.json(
      { error: "Please enter a valid name and phone number." },
      { status: 400 }
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("leads").insert(cleanLead);

    if (error) {
      return NextResponse.json(
        { error: "Could not save your inquiry right now. Please try again." },
        { status: 500 }
      );
    }

    // Fire-and-forget optional email notification to owner
    await sendOwnerLeadNotification(cleanLead);

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 }
    );
  }
}
