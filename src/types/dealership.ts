export type BodyStyle =
  | "Sedan"
  | "SUV"
  | "Truck"
  | "Coupe"
  | "Hatchback"
  | "Van"
  | "Other";

export interface Vehicle {
  id: string;
  slug: string;
  title: string;
  make: string;
  model: string;
  body_style: BodyStyle;
  year: number;
  price: number;
  down_payment: number;
  monthly_payment: number | null;
  loan_term_months: number | null;
  mileage: number;
  transmission: string;
  engine: string;
  drivetrain: string;
  exterior_color: string;
  interior_color: string;
  vin: string;
  trim_highlights: string[];
  description: string;
  image_url: string;
  gallery_urls: string[];
  is_featured: boolean;
  is_available: boolean;
  sale_status?: "available" | "sold";
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface Testimonial {
  id: string;
  name: string;
  location: string;
  vehicle: string;
  rating: number;
  quote: string;
}

export interface SiteSettings {
  id: number;
  dealership_name: string;
  dealership_tagline: string;
  phone_display: string;
  whatsapp_digits: string;
  contact_email: string;
  hero_badge: string;
  hero_headline: string;
  hero_subheadline: string;
  hero_subtext: string;
  hero_image_url: string;
  logo_url: string | null;
  about_title: string;
  about_body: string;
  testimonials: Testimonial[];
  footer_text: string;
  legal_disclaimer: string;
  updated_at?: string;
}

export type LeadType = "pre_approval" | "contact" | "inquiry";
export type LeadStatus = "new" | "contacted" | "approved" | "closed";

export interface Lead {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  vehicle_id: string | null;
  vehicle_title: string | null;
  message: string;
  lead_type: LeadType;
  status: LeadStatus;
  created_at: string;
}

export interface VehicleFilters {
  maxPrice: string;
  makeModel: string;
  year: string;
}
