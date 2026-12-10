interface LeadEmailPayload {
  full_name: string;
  phone: string;
  email: string;
  vehicle_title?: string | null;
  message?: string;
  lead_type: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Optional email notification to the owner via Resend API when configured.
 * Silently no-ops if RESEND_API_KEY or OWNER_NOTIFICATION_EMAIL are omitted.
 */
export async function sendOwnerLeadNotification(
  lead: LeadEmailPayload
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const toEmail = process.env.OWNER_NOTIFICATION_EMAIL?.trim();
  const fromEmail =
    process.env.EMAIL_FROM?.trim() ||
    "Carlos Auto Dealership <onboarding@resend.dev>";

  if (!apiKey || !toEmail) {
    return;
  }

  const subject = lead.vehicle_title
    ? `New ${lead.lead_type === "pre_approval" ? "Pre-Approval" : "Inquiry"}: ${lead.vehicle_title} (${lead.full_name})`
    : `New Customer Inquiry from ${lead.full_name}`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; color: #0f172a;">
      <h2 style="color: #1d4ed8;">New Lead — Carlos Auto Dealership</h2>
      <p><strong>Type:</strong> ${escapeHtml(lead.lead_type)}</p>
      <p><strong>Full Name:</strong> ${escapeHtml(lead.full_name)}</p>
      <p><strong>Phone:</strong> ${escapeHtml(lead.phone)}</p>
      <p><strong>Email:</strong> ${escapeHtml(lead.email)}</p>
      <p><strong>Selected Vehicle:</strong> ${escapeHtml(lead.vehicle_title || "General Inquiry")}</p>
      <p><strong>Delivery City / Message:</strong><br/>${escapeHtml(lead.message || "(None provided)")}</p>
    </div>
  `;

  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject,
        html,
      }),
    });
  } catch {
    // Non-blocking notification failure; lead is already persisted in Supabase
  }
}
