import { z } from "zod";

/**
 * Strips control characters, HTML tags, and angle brackets to neutralize XSS payloads.
 */
export function sanitizeText(input: string, maxLength = 500): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/<[^>]*>?/gm, "")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeDigits(input: string, maxLength = 20): string {
  return input.replace(/[^\d]/g, "").slice(0, maxLength);
}

export function isValidImageUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith("/images/")) {
    return /^\/images\/[a-zA-Z0-9._-]+$/.test(url);
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatMileage(miles: number): string {
  return `${new Intl.NumberFormat("en-US").format(miles)} mi`;
}

/**
 * Builds the WhatsApp deep link using https://wa.me/<digits> with a pre-filled message.
 */
export function buildWhatsAppUrl(
  whatsappDigits: string,
  carTitle?: string,
  customMessage?: string
): string {
  const digits = sanitizeDigits(whatsappDigits || "12272092682") || "12272092682";
  const text = customMessage
    ? customMessage
    : carTitle
      ? `Hi Carlos Auto Dealership, I'm interested in the ${carTitle}. Is it still available? Please send me more details on financing and delivery.`
      : "Hi Carlos Auto Dealership, I'd like more information about your available vehicles and financing options.";

  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * Builds a clean mailto: link using the owner's configured dealership email
 * and an optional URL-encoded subject line.
 */
export function buildMailtoUrl(email: string, subject?: string): string {
  const cleanEmail =
    sanitizeText(email || "carlosautosaledealership@gmail.com", 160)
      .replace(/\s+/g, "")
      .toLowerCase() || "carlosautosaledealership@gmail.com";

  if (!subject) {
    return `mailto:${cleanEmail}`;
  }

  return `mailto:${cleanEmail}?subject=${encodeURIComponent(subject)}`;
}

export const CALL_TEXT_PHONE_DISPLAY = "+1 (629) 270-5318";
export const CALL_TEXT_PHONE_DIGITS = "16292705318";

export interface SmsVehicleContext {
  year: number;
  title: string;
  price: number;
  down_payment: number;
}

export function buildCallTelUrl(digits = CALL_TEXT_PHONE_DIGITS): string {
  const cleanDigits = sanitizeDigits(digits || CALL_TEXT_PHONE_DIGITS) || CALL_TEXT_PHONE_DIGITS;
  return `tel:+${cleanDigits}`;
}

export function buildSmsInquiryMessage(
  vehicle?: SmsVehicleContext | null
): string {
  if (vehicle) {
    return `Hi Carlos Auto Dealership, I'm interested in the ${vehicle.year} ${vehicle.title} listed at ${formatCurrency(vehicle.price)} (${formatCurrency(vehicle.down_payment)} down). Is it still available?`;
  }
  return "Hi Carlos Auto Dealership, I'm interested in viewing your available vehicles. Can we connect?";
}

/**
 * Builds an iOS + Android compatible SMS deep link using sms:+<digits>?&body=...
 */
export function buildSmsUrl(
  digits = CALL_TEXT_PHONE_DIGITS,
  vehicle?: SmsVehicleContext | null
): string {
  const cleanDigits = sanitizeDigits(digits || CALL_TEXT_PHONE_DIGITS) || CALL_TEXT_PHONE_DIGITS;
  const message = buildSmsInquiryMessage(vehicle);
  return `sms:+${cleanDigits}?&body=${encodeURIComponent(message)}`;
}

export function slugify(input: string): string {
  const base = sanitizeText(input, 80)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `vehicle-${Date.now()}`;
}

export const leadSubmissionSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Please enter your full name.")
    .max(120, "Name is too long."),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid phone number.")
    .max(30, "Phone number is too long.")
    .regex(/^[+\d()\s.-]+$/, "Please enter a valid phone number."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(160, "Email is too long."),
  vehicle_id: z.string().uuid().nullable().optional(),
  vehicle_title: z.string().trim().max(160).nullable().optional(),
  message: z.string().trim().max(1500, "Message is too long.").optional().default(""),
  lead_type: z.enum(["pre_approval", "contact", "inquiry"]).default("pre_approval"),
  // Silent anti-spam honeypot field — real users never fill this
  website_url: z.string().max(200).optional().default(""),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(160),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
});

export const vehicleInputSchema = z.object({
  title: z.string().trim().min(2, "Vehicle title is required.").max(140),
  make: z.string().trim().min(2, "Make is required.").max(60),
  model: z.string().trim().min(1, "Model is required.").max(80),
  body_style: z.enum(["Sedan", "SUV", "Truck", "Coupe", "Hatchback", "Van", "Other"]),
  year: z.coerce.number().int().min(1990).max(2030),
  price: z.coerce.number().int().min(0).max(500000),
  down_payment: z.coerce.number().int().min(0).max(100000),
  monthly_payment: z
    .union([z.literal(""), z.null(), z.undefined(), z.coerce.number().int().min(0).max(25000)])
    .transform((v) => (v === "" || v === undefined ? null : v)),
  loan_term_months: z
    .union([z.literal(""), z.null(), z.undefined(), z.coerce.number().int().min(6).max(96)])
    .transform((v) => (v === "" || v === undefined ? null : v)),
  mileage: z.coerce.number().int().min(0).max(999999).default(0),
  transmission: z.string().trim().min(1).max(80).default("Automatic"),
  engine: z.string().trim().min(1).max(100).default("2.5L 4-Cylinder"),
  drivetrain: z.string().trim().min(1).max(40).default("FWD"),
  exterior_color: z.string().trim().min(1).max(60).default("Metallic Charcoal"),
  interior_color: z.string().trim().min(1).max(60).default("Black Leather"),
  vin: z.string().trim().max(32).default(""),
  trim_highlights: z.array(z.string().trim().min(1).max(60)).max(8).default([]),
  description: z.string().trim().max(2000).default(""),
  image_url: z.string().trim().refine(isValidImageUrl, "A valid HTTPS or local image URL is required."),
  gallery_urls: z
    .array(z.string().trim().refine(isValidImageUrl, "Invalid gallery image URL."))
    .max(10)
    .default([]),
  is_featured: z.boolean().default(false),
  is_available: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(0).max(9999).default(100),
});

export const testimonialSchema = z.object({
  id: z.string().trim().min(1).max(40),
  name: z.string().trim().min(2).max(80),
  location: z.string().trim().min(2).max(80),
  vehicle: z.string().trim().min(2).max(100),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  quote: z.string().trim().min(10).max(500),
});

export const siteSettingsSchema = z.object({
  dealership_name: z.string().trim().min(2).max(120),
  dealership_tagline: z.string().trim().min(2).max(160),
  phone_display: z.string().trim().min(7).max(40),
  whatsapp_digits: z
    .string()
    .trim()
    .transform((val) => sanitizeDigits(val, 20))
    .refine((val) => val.length >= 10 && val.length <= 15, "Enter 10-15 digits for WhatsApp (including country code)."),
  contact_email: z
    .string()
    .trim()
    .email("Enter a valid dealership email address.")
    .max(160),
  hero_badge: z.string().trim().min(2).max(140),
  hero_headline: z.string().trim().min(2).max(140),
  hero_subheadline: z.string().trim().min(2).max(140),
  hero_subtext: z.string().trim().min(2).max(220),
  hero_image_url: z.string().trim().refine(isValidImageUrl, "Invalid hero image URL."),
  logo_url: z
    .union([z.null(), z.literal(""), z.string().trim().refine(isValidImageUrl, "Invalid logo URL.")])
    .transform((v) => (v === "" ? null : v)),
  about_title: z.string().trim().min(2).max(140),
  about_body: z.string().trim().min(10).max(2000),
  testimonials: z.array(testimonialSchema).min(1).max(6),
  footer_text: z.string().trim().min(5).max(300),
  legal_disclaimer: z.string().trim().min(10).max(500),
});

export const leadStatusUpdateSchema = z.object({
  status: z.enum(["new", "contacted", "approved", "closed"]),
});

/**
 * Validates actual file magic bytes so spoofed Content-Type headers are rejected.
 */
export function detectImageMimeFromBytes(
  buffer: Uint8Array
): "image/jpeg" | "image/png" | "image/webp" | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}
