"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeDollarSign,
  Car,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Star,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { MarkAsSoldModal } from "@/components/admin/MarkAsSoldModal";
import { VehicleCard } from "@/components/VehicleCard";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { buildMailtoUrl, buildWhatsAppUrl, formatCurrency } from "@/lib/validation";
import type {
  BodyStyle,
  Lead,
  LeadStatus,
  SiteSettings,
  Vehicle,
} from "@/types/dealership";

interface AdminDashboardProps {
  ownerEmail: string;
  initialVehicles: Vehicle[];
  initialLeads: Lead[];
  initialSettings: SiteSettings;
  initialTab?: AdminTab;
}

type AdminTab = "inventory" | "leads" | "site";

interface VehicleFormState {
  title: string;
  make: string;
  model: string;
  body_style: BodyStyle;
  year: string;
  price: string;
  down_payment: string;
  monthly_payment: string;
  loan_term_months: string;
  mileage: string;
  transmission: string;
  engine: string;
  drivetrain: string;
  exterior_color: string;
  interior_color: string;
  vin: string;
  trim_highlights_text: string;
  description: string;
  image_url: string;
  gallery_urls: string[];
  is_featured: boolean;
  is_available: boolean;
  sort_order: string;
}

const EMPTY_VEHICLE_FORM: VehicleFormState = {
  title: "",
  make: "",
  model: "",
  body_style: "Sedan",
  year: String(new Date().getFullYear()),
  price: "5000",
  down_payment: "500",
  monthly_payment: "",
  loan_term_months: "24",
  mileage: "45000",
  transmission: "Automatic",
  engine: "2.0L Turbo I4",
  drivetrain: "FWD",
  exterior_color: "Metallic Charcoal",
  interior_color: "Black Leather",
  vin: "",
  trim_highlights_text: "Low Mileage, Fully Inspected",
  description: "",
  image_url: "/images/kia-k5.jpg",
  gallery_urls: [],
  is_featured: false,
  is_available: true,
  sort_order: "50",
};

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function vehicleToForm(v: Vehicle): VehicleFormState {
  return {
    title: v.title,
    make: v.make,
    model: v.model,
    body_style: v.body_style,
    year: String(v.year),
    price: String(v.price),
    down_payment: String(v.down_payment),
    monthly_payment:
      v.monthly_payment !== null && v.monthly_payment > 0
        ? String(v.monthly_payment)
        : "",
    loan_term_months:
      v.loan_term_months !== null ? String(v.loan_term_months) : "",
    mileage: String(v.mileage),
    transmission: v.transmission,
    engine: v.engine,
    drivetrain: v.drivetrain,
    exterior_color: v.exterior_color,
    interior_color: v.interior_color,
    vin: v.vin,
    trim_highlights_text: (v.trim_highlights || []).join(", "),
    description: v.description || "",
    image_url: v.image_url,
    gallery_urls: v.gallery_urls || [],
    is_featured: v.is_featured,
    is_available: v.is_available,
    sort_order: String(v.sort_order ?? 100),
  };
}

export function AdminDashboard({
  ownerEmail,
  initialVehicles,
  initialLeads,
  initialSettings,
  initialTab = "inventory",
}: AdminDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [vehicles, setVehicles] = useState<Vehicle[]>(initialVehicles);
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [settings, setSettings] = useState<SiteSettings>(initialSettings);

  // Toast / status banner
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Vehicle form state
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [vehicleForm, setVehicleForm] =
    useState<VehicleFormState>(EMPTY_VEHICLE_FORM);
  const [savingVehicle, setSavingVehicle] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  // Settings save state
  const [savingSettings, setSavingSettings] = useState(false);
  const [refreshingLeads, setRefreshingLeads] = useState(false);
  const [sellingVehicle, setSellingVehicle] = useState<Vehicle | null>(null);

  const showBanner = (type: "success" | "error", text: string) => {
    setBanner({ type, text });
    setTimeout(() => {
      setBanner((curr) => (curr?.text === text ? null : curr));
    }, 5500);
  };

  const handleUnauthorized = () => {
    router.refresh();
  };

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  };

  const uploadImage = async (
    file: File,
    folder: "vehicles" | "hero" | "branding"
  ): Promise<string | null> => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      showBanner("error", "Only JPG, PNG, or WebP images are allowed.");
      return null;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      showBanner("error", "Image must be 5 MB or smaller.");
      return null;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", folder);

    const res = await fetch("/api/admin/upload", {
      method: "POST",
      body: formData,
    });
    if (res.status === 401) {
      handleUnauthorized();
      return null;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) {
      showBanner("error", data.error || "Failed to upload image.");
      return null;
    }
    return data.url as string;
  };

  const handleVehiclePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    isGallery = false
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingField(isGallery ? "gallery" : "main");
    try {
      const url = await uploadImage(file, "vehicles");
      if (url) {
        if (isGallery) {
          setVehicleForm((prev) => ({
            ...prev,
            gallery_urls: Array.from(
              new Set([...(prev.gallery_urls || []), url])
            ),
          }));
        } else {
          setVehicleForm((prev) => ({
            ...prev,
            image_url: url,
            gallery_urls: prev.gallery_urls.includes(url)
              ? prev.gallery_urls
              : [url, ...prev.gallery_urls.filter((g) => g !== prev.image_url)],
          }));
        }
        showBanner("success", "Vehicle photo uploaded to Supabase Storage.");
      }
    } finally {
      setUploadingField(null);
    }
  };

  const handleSiteImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "hero" | "logo"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingField(target);
    try {
      const url = await uploadImage(
        file,
        target === "hero" ? "hero" : "branding"
      );
      if (url) {
        setSettings((prev) =>
          target === "hero"
            ? { ...prev, hero_image_url: url }
            : { ...prev, logo_url: url }
        );
        showBanner(
          "success",
          `${target === "hero" ? "Hero image" : "Logo"} uploaded. Review the live preview and click Save Changes.`
        );
      }
    } finally {
      setUploadingField(null);
    }
  };

  const previewVehicle: Vehicle = useMemo(() => {
    const parsedPrice = Number(vehicleForm.price) || 0;
    const parsedDown = Number(vehicleForm.down_payment) || 0;
    const parsedMonthly =
      vehicleForm.monthly_payment.trim() === ""
        ? null
        : Number(vehicleForm.monthly_payment);
    const parsedTerm =
      vehicleForm.loan_term_months.trim() === ""
        ? null
        : Number(vehicleForm.loan_term_months);
    const highlights = vehicleForm.trim_highlights_text
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    return {
      id: editingVehicleId || "preview",
      slug: "preview",
      title: vehicleForm.title.trim() || "2022 Sample Luxury Sedan",
      make: vehicleForm.make.trim() || "Make",
      model: vehicleForm.model.trim() || "Model",
      body_style: vehicleForm.body_style,
      year: Number(vehicleForm.year) || new Date().getFullYear(),
      price: parsedPrice,
      down_payment: parsedDown,
      monthly_payment:
        parsedMonthly !== null && Number.isFinite(parsedMonthly)
          ? parsedMonthly
          : null,
      loan_term_months:
        parsedTerm !== null && Number.isFinite(parsedTerm) ? parsedTerm : null,
      mileage: Number(vehicleForm.mileage) || 0,
      transmission: vehicleForm.transmission,
      engine: vehicleForm.engine,
      drivetrain: vehicleForm.drivetrain,
      exterior_color: vehicleForm.exterior_color,
      interior_color: vehicleForm.interior_color,
      vin: vehicleForm.vin,
      trim_highlights: highlights,
      description: vehicleForm.description,
      image_url: vehicleForm.image_url || "/images/kia-k5.jpg",
      gallery_urls:
        vehicleForm.gallery_urls.length > 0
          ? vehicleForm.gallery_urls
          : [vehicleForm.image_url || "/images/kia-k5.jpg"],
      is_featured: vehicleForm.is_featured,
      is_available: vehicleForm.is_available,
      sort_order: Number(vehicleForm.sort_order) || 100,
    };
  }, [vehicleForm, editingVehicleId]);

  const handleSaveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingVehicle(true);

    const highlights = vehicleForm.trim_highlights_text
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      title: vehicleForm.title,
      make: vehicleForm.make,
      model: vehicleForm.model,
      body_style: vehicleForm.body_style,
      year: Number(vehicleForm.year),
      price: Number(vehicleForm.price),
      down_payment: Number(vehicleForm.down_payment),
      monthly_payment:
        vehicleForm.monthly_payment.trim() === ""
          ? null
          : Number(vehicleForm.monthly_payment),
      loan_term_months:
        vehicleForm.loan_term_months.trim() === ""
          ? null
          : Number(vehicleForm.loan_term_months),
      mileage: Number(vehicleForm.mileage) || 0,
      transmission: vehicleForm.transmission,
      engine: vehicleForm.engine,
      drivetrain: vehicleForm.drivetrain,
      exterior_color: vehicleForm.exterior_color,
      interior_color: vehicleForm.interior_color,
      vin: vehicleForm.vin,
      trim_highlights: highlights,
      description: vehicleForm.description,
      image_url: vehicleForm.image_url,
      gallery_urls:
        vehicleForm.gallery_urls.length > 0
          ? vehicleForm.gallery_urls
          : [vehicleForm.image_url],
      is_featured: vehicleForm.is_featured,
      is_available: vehicleForm.is_available,
      sort_order: Number(vehicleForm.sort_order) || 100,
    };

    try {
      const endpoint = editingVehicleId
        ? `/api/admin/vehicles/${editingVehicleId}`
        : "/api/admin/vehicles";
      const method = editingVehicleId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showBanner("error", data.error || "Could not save vehicle.");
        return;
      }

      const saved = data.vehicle as Vehicle;
      if (editingVehicleId) {
        setVehicles((prev) =>
          prev.map((item) => (item.id === saved.id ? saved : item))
        );
        showBanner("success", `Updated "${saved.title}" successfully.`);
      } else {
        setVehicles((prev) => [saved, ...prev]);
        showBanner("success", `Added "${saved.title}" to your live inventory.`);
      }

      setEditingVehicleId(null);
      setVehicleForm(EMPTY_VEHICLE_FORM);
    } finally {
      setSavingVehicle(false);
    }
  };

  const handleDeleteVehicle = async (vehicle: Vehicle) => {
    if (!window.confirm(`Delete "${vehicle.title}" permanently from the website?`)) {
      return;
    }

    const res = await fetch(`/api/admin/vehicles/${vehicle.id}`, {
      method: "DELETE",
    });
    if (res.status === 401) {
      handleUnauthorized();
      return;
    }
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      showBanner("error", data.error || "Could not delete vehicle.");
      return;
    }

    setVehicles((prev) => prev.filter((item) => item.id !== vehicle.id));
    if (editingVehicleId === vehicle.id) {
      setEditingVehicleId(null);
      setVehicleForm(EMPTY_VEHICLE_FORM);
    }
    showBanner("success", `Deleted "${vehicle.title}".`);
  };

  const handleRefreshLeads = async () => {
    setRefreshingLeads(true);
    try {
      const res = await fetch("/api/admin/leads");
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.leads)) {
        setLeads(data.leads);
      }
    } finally {
      setRefreshingLeads(false);
    }
  };

  const handleLeadStatusChange = async (leadId: string, status: LeadStatus) => {
    const res = await fetch(`/api/admin/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.status === 401) {
      handleUnauthorized();
      return;
    }
    if (res.ok) {
      setLeads((prev) =>
        prev.map((l) => (l.id === leadId ? { ...l, status } : l))
      );
      showBanner("success", "Lead status updated.");
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    if (!window.confirm("Delete this customer inquiry?")) return;
    const res = await fetch(`/api/admin/leads/${leadId}`, {
      method: "DELETE",
    });
    if (res.status === 401) {
      handleUnauthorized();
      return;
    }
    if (res.ok) {
      setLeads((prev) => prev.filter((l) => l.id !== leadId));
      showBanner("success", "Lead deleted.");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showBanner("error", data.error || "Failed to save site settings.");
        return;
      }
      if (data.settings) {
        setSettings(data.settings);
      }
      showBanner("success", "Website hero, branding, and content updated live!");
    } finally {
      setSavingSettings(false);
    }
  };

  const updateTestimonial = (
    index: number,
    field: "name" | "location" | "vehicle" | "quote" | "rating",
    value: string | number
  ) => {
    setSettings((prev) => {
      const next = [...prev.testimonials];
      const existing = next[index];
      if (!existing) return prev;
      next[index] = { ...existing, [field]: value };
      return { ...prev, testimonials: next };
    });
  };

  const newLeadsCount = leads.filter((l) => l.status === "new").length;

  return (
    <div className="min-h-screen bg-[#09111E] pb-16 text-slate-100">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0B1424]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div>
            <h1 className="text-base font-black uppercase tracking-wider text-white sm:text-lg">
              Carlos Auto · Owner Console
            </h1>
            <p className="text-[11px] text-slate-400">
              Signed in as {ownerEmail}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#121D32] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-blue-500 hover:text-white"
            >
              <span>View Site</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/20 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 pb-3 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab("inventory")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === "inventory"
                ? "glow-btn-blue text-white"
                : "border border-slate-800 bg-[#111B2E] text-slate-300 hover:text-white"
            }`}
          >
            <Car className="h-4 w-4" />
            <span>Vehicles ({vehicles.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("leads")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === "leads"
                ? "glow-btn-blue text-white"
                : "border border-slate-800 bg-[#111B2E] text-slate-300 hover:text-white"
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Customer Leads ({leads.length})</span>
            {newLeadsCount > 0 && (
              <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                {newLeadsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("site")}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === "site"
                ? "glow-btn-blue text-white"
                : "border border-slate-800 bg-[#111B2E] text-slate-300 hover:text-white"
            }`}
          >
            <Settings className="h-4 w-4" />
            <span>Hero, Logo &amp; Site Text</span>
          </button>

          <Link
            href="/carlos-manage-8x42kp/finance"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25 hover:text-white sm:text-sm"
          >
            <TrendingUp className="h-4 w-4" />
            <span>Sales &amp; Profit</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {banner && (
          <div
            role="status"
            className={`mb-6 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold sm:text-sm ${
              banner.type === "success"
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                : "border-red-500/40 bg-red-500/15 text-red-200"
            }`}
          >
            <span className="flex items-center gap-2">
              {banner.type === "success" && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              <span>{banner.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss message"
              className="text-slate-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* ==================== TAB 1: INVENTORY ==================== */}
        {activeTab === "inventory" && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Add / Edit Vehicle Form */}
              <form
                onSubmit={handleSaveVehicle}
                className="space-y-4 rounded-2xl border border-slate-700/70 bg-[#111B2E] p-5 sm:p-6 lg:col-span-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
                  <h2 className="flex items-center gap-2 text-base font-extrabold text-white sm:text-lg">
                    {editingVehicleId ? (
                      <>
                        <Pencil className="h-4 w-4 text-blue-400" />
                        <span>Edit Vehicle</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 text-blue-400" />
                        <span>Add New Vehicle</span>
                      </>
                    )}
                  </h2>

                  {editingVehicleId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingVehicleId(null);
                        setVehicleForm(EMPTY_VEHICLE_FORM);
                      }}
                      className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                {/* Main Photo Upload */}
                <div className="rounded-xl border border-slate-700/70 bg-[#0A1220] p-4">
                  <label className="block text-xs font-bold text-slate-200">
                    Vehicle Showroom Photo (JPG, PNG, WebP · Max 5 MB)
                  </label>
                  <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-blue-500/40 bg-blue-600/15 px-4 py-2.5 text-xs font-bold text-blue-300 transition hover:bg-blue-600/25 hover:text-white">
                      {uploadingField === "main" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      <span>Upload Main Photo</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handleVehiclePhotoUpload(e, false)}
                        className="hidden"
                      />
                    </label>

                    <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#121D32] px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-blue-400">
                      {uploadingField === "gallery" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ImagePlus className="h-4 w-4" />
                      )}
                      <span>Add Gallery Photo</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handleVehiclePhotoUpload(e, true)}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <input
                    type="text"
                    required
                    value={vehicleForm.image_url}
                    onChange={(e) =>
                      setVehicleForm({
                        ...vehicleForm,
                        image_url: e.target.value,
                      })
                    }
                    placeholder="/images/kia-k5.jpg or https://..."
                    className="mt-3 w-full rounded-lg border border-slate-700 bg-[#111B2E] px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                  />

                  {vehicleForm.gallery_urls.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {vehicleForm.gallery_urls.map((url) => (
                        <div
                          key={url}
                          className="relative h-12 w-16 overflow-hidden rounded-lg border border-slate-700"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt="Gallery"
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setVehicleForm((prev) => ({
                                ...prev,
                                gallery_urls: prev.gallery_urls.filter(
                                  (g) => g !== url
                                ),
                              }))
                            }
                            aria-label="Remove gallery photo"
                            className="absolute right-0.5 top-0.5 rounded-full bg-black/75 p-0.5 text-white hover:bg-red-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Car Display Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={vehicleForm.title}
                      onChange={(e) =>
                        setVehicleForm({ ...vehicleForm, title: e.target.value })
                      }
                      placeholder="Kia K5 Sport Sedan"
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Make *
                    </label>
                    <input
                      type="text"
                      required
                      value={vehicleForm.make}
                      onChange={(e) =>
                        setVehicleForm({ ...vehicleForm, make: e.target.value })
                      }
                      placeholder="Kia"
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Model *
                    </label>
                    <input
                      type="text"
                      required
                      value={vehicleForm.model}
                      onChange={(e) =>
                        setVehicleForm({ ...vehicleForm, model: e.target.value })
                      }
                      placeholder="K5"
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Body Style *
                    </label>
                    <select
                      value={vehicleForm.body_style}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          body_style: e.target.value as BodyStyle,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    >
                      {["Sedan", "SUV", "Truck", "Coupe", "Hatchback", "Van", "Other"].map(
                        (s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>

                {/* Owner-Controlled Pricing & Financing Terms */}
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Full Price ($) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={500000}
                      required
                      value={vehicleForm.price}
                      onChange={(e) =>
                        setVehicleForm({ ...vehicleForm, price: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-blue-300">
                      Down Payment ($) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      required
                      value={vehicleForm.down_payment}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          down_payment: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-blue-500/40 bg-[#0A1220] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Monthly ($) Optional
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={25000}
                      value={vehicleForm.monthly_payment}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          monthly_payment: e.target.value,
                        })
                      }
                      placeholder="Leave blank to hide"
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Loan Term (Months)
                    </label>
                    <input
                      type="number"
                      min={6}
                      max={96}
                      value={vehicleForm.loan_term_months}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          loan_term_months: e.target.value,
                        })
                      }
                      placeholder="24"
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Specs */}
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Year *
                    </label>
                    <input
                      type="number"
                      min={1990}
                      max={2030}
                      required
                      value={vehicleForm.year}
                      onChange={(e) =>
                        setVehicleForm({ ...vehicleForm, year: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Mileage
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={vehicleForm.mileage}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          mileage: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Drivetrain
                    </label>
                    <input
                      type="text"
                      value={vehicleForm.drivetrain}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          drivetrain: e.target.value,
                        })
                      }
                      placeholder="AWD / FWD / 4x4"
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Transmission
                    </label>
                    <input
                      type="text"
                      value={vehicleForm.transmission}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          transmission: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Engine
                    </label>
                    <input
                      type="text"
                      value={vehicleForm.engine}
                      onChange={(e) =>
                        setVehicleForm({ ...vehicleForm, engine: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      VIN
                    </label>
                    <input
                      type="text"
                      value={vehicleForm.vin}
                      onChange={(e) =>
                        setVehicleForm({ ...vehicleForm, vin: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Exterior Color
                    </label>
                    <input
                      type="text"
                      value={vehicleForm.exterior_color}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          exterior_color: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Interior Color
                    </label>
                    <input
                      type="text"
                      value={vehicleForm.interior_color}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          interior_color: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Sort Order
                    </label>
                    <input
                      type="number"
                      value={vehicleForm.sort_order}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          sort_order: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Trim / Feature Highlights (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={vehicleForm.trim_highlights_text}
                    onChange={(e) =>
                      setVehicleForm({
                        ...vehicleForm,
                        trim_highlights_text: e.target.value,
                      })
                    }
                    placeholder="Sport Trim, Leather, Sunroof"
                    className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Vehicle Description
                  </label>
                  <textarea
                    rows={3}
                    value={vehicleForm.description}
                    onChange={(e) =>
                      setVehicleForm({
                        ...vehicleForm,
                        description: e.target.value,
                      })
                    }
                    placeholder="Fully inspected, clean title, ready for immediate pickup or nationwide delivery."
                    className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-6 pt-1">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={vehicleForm.is_featured}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          is_featured: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-slate-600 bg-[#0A1220] text-blue-600"
                    />
                    <span>Show in Featured Deals (Top Row)</span>
                  </label>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={vehicleForm.is_available}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          is_available: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-slate-600 bg-[#0A1220] text-blue-600"
                    />
                    <span>Published / Visible on Website</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingVehicle}
                  className="glow-btn-blue inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white transition disabled:opacity-60 sm:w-auto"
                >
                  {savingVehicle ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>
                    {editingVehicleId
                      ? "Save Vehicle Updates"
                      : "Publish Vehicle to Website"}
                  </span>
                </button>
              </form>

              {/* Live Card Preview */}
              <div className="lg:col-span-4">
                <div className="sticky top-36 rounded-2xl border border-blue-500/30 bg-[#0E1729] p-5">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-blue-400">
                    Live Vehicle Card Preview
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Exactly how customers will see this car on the website.
                  </p>
                  <div className="pointer-events-none mt-4">
                    <VehicleCard
                      vehicle={previewVehicle}
                      whatsappDigits={settings.whatsapp_digits}
                      contactEmail={settings.contact_email}
                      onSelect={() => {}}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Existing Vehicles List */}
            <div className="rounded-2xl border border-slate-700/70 bg-[#111B2E] p-5 sm:p-6">
              <h2 className="text-base font-extrabold text-white sm:text-lg">
                Current Inventory ({vehicles.length})
              </h2>

              {vehicles.length === 0 ? (
                <p className="mt-4 text-sm text-slate-400">
                  No vehicles in Supabase yet. Run <code>supabase/seed.sql</code>{" "}
                  or add your first vehicle above.
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {vehicles.map((v) => (
                    <div
                      key={v.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-700/70 bg-[#0B1322] p-4"
                    >
                      <div className="flex gap-3.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={v.image_url}
                          alt={v.title}
                          className="h-16 w-24 shrink-0 rounded-lg object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {v.sale_status === "sold" && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
                                SOLD
                              </span>
                            )}
                            {v.is_featured && (
                              <span className="rounded bg-blue-600/25 px-1.5 py-0.5 text-[10px] font-bold text-blue-300">
                                FEATURED
                              </span>
                            )}
                            {!v.is_available && v.sale_status !== "sold" && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                HIDDEN
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 truncate text-sm font-bold text-white">
                            {v.title}
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-300">
                            {formatCurrency(v.price)} · Down{" "}
                            {formatCurrency(v.down_payment)}
                            {v.monthly_payment
                              ? ` · ${formatCurrency(v.monthly_payment)}/mo`
                              : ""}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-col gap-2 border-t border-slate-800 pt-3">
                        {v.sale_status === "sold" ? (
                          <Link
                            href="/carlos-manage-8x42kp/finance"
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25 hover:text-white"
                          >
                            <TrendingUp className="h-3.5 w-3.5" />
                            <span>View Sale &amp; Schedule</span>
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSellingVehicle(v)}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-600/20 px-3 py-2 text-xs font-extrabold text-emerald-300 transition hover:bg-emerald-600 hover:text-white"
                          >
                            <BadgeDollarSign className="h-3.5 w-3.5" />
                            <span>Mark as Sold</span>
                          </button>
                        )}
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingVehicleId(v.id);
                              setVehicleForm(vehicleToForm(v));
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-600/15 px-3 py-2 text-xs font-bold text-blue-300 transition hover:bg-blue-600/25 hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVehicle(v)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-300 transition hover:bg-red-500/25 hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: LEADS ==================== */}
        {activeTab === "leads" && (
          <div className="rounded-2xl border border-slate-700/70 bg-[#111B2E] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  Customer Inquiries &amp; Pre-Approvals
                </h2>
                <p className="text-xs text-slate-400">
                  All submissions from vehicle detail forms, financing pre-approvals, and Contact Us.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRefreshLeads}
                disabled={refreshingLeads}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0B1322] px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-blue-500"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshingLeads ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </button>
            </div>

            {leads.length === 0 ? (
              <div className="py-12 text-center">
                <MessageSquare className="mx-auto h-10 w-10 text-slate-600" />
                <p className="mt-3 text-sm font-semibold text-slate-300">
                  No customer inquiries yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  New pre-approval and contact submissions will appear here immediately.
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-3.5">
                {leads.map((lead) => (
                  <div
                    key={lead.id}
                    className="rounded-xl border border-slate-700/70 bg-[#0B1322] p-4"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-extrabold text-white">
                            {lead.full_name}
                          </h3>
                          <span className="rounded-full bg-blue-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-300">
                            {lead.lead_type.replace("_", " ")}
                          </span>
                          {lead.vehicle_title && (
                            <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200">
                              {lead.vehicle_title}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300">
                          {lead.phone} · {lead.email}
                        </p>
                        {lead.message && (
                          <p className="pt-1 text-xs leading-relaxed text-slate-400">
                            {lead.message}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-500">
                          {new Date(lead.created_at).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={buildMailtoUrl(
                            lead.email,
                            `Carlos Auto Dealership — Follow-up${lead.vehicle_title ? ` on ${lead.vehicle_title}` : ""}`
                          )}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#121D32] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-blue-400"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          <span>Email</span>
                        </a>
                        <a
                          href={buildWhatsAppUrl(
                            lead.phone,
                            undefined,
                            `Hi ${lead.full_name}, this is Carlos Auto Dealership following up on your inquiry${lead.vehicle_title ? ` about the ${lead.vehicle_title}` : ""}.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                        >
                          <WhatsAppIcon className="h-3.5 w-3.5" />
                          <span>WhatsApp</span>
                        </a>

                        <select
                          aria-label="Lead status"
                          value={lead.status}
                          onChange={(e) =>
                            handleLeadStatusChange(
                              lead.id,
                              e.target.value as LeadStatus
                            )
                          }
                          className="rounded-lg border border-slate-700 bg-[#121D32] px-2.5 py-1.5 text-xs font-bold text-white focus:border-blue-500 focus:outline-none"
                        >
                          <option value="new">New</option>
                          <option value="contacted">Contacted</option>
                          <option value="approved">Approved</option>
                          <option value="closed">Closed</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => handleDeleteLead(lead.id)}
                          aria-label="Delete lead"
                          className="inline-flex items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/25"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: SITE, HERO & BRANDING ==================== */}
        {activeTab === "site" && (
          <form onSubmit={handleSaveSettings} className="space-y-6">
            {/* Live Hero & Branding Preview */}
            <div className="overflow-hidden rounded-2xl border border-blue-500/35 bg-[#0A1220]">
              <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-blue-400">
                  Live Hero &amp; Logo Preview (Before Saving)
                </p>
                <div className="scale-90 origin-right">
                  <BrandLogo
                    dealershipName={settings.dealership_name}
                    tagline={settings.dealership_tagline}
                    logoUrl={settings.logo_url}
                  />
                </div>
              </div>

              <div className="relative overflow-hidden px-6 py-10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={settings.hero_image_url}
                  alt="Hero preview"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-75"
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(90deg, rgba(9,17,30,0.97) 0%, rgba(9,17,30,0.88) 45%, rgba(9,17,30,0.25) 100%)",
                  }}
                />
                <div className="relative z-10 max-w-xl">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-[#0F1B30]/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-100">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {settings.hero_badge}
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  </span>
                  <h3 className="mt-3 text-2xl font-black uppercase leading-tight text-white sm:text-3xl">
                    <span className="block">{settings.hero_headline}</span>
                    <span className="block text-blue-400">
                      {settings.hero_subheadline}
                    </span>
                  </h3>
                  <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                    {settings.hero_subtext}
                  </p>
                  <p className="mt-3 text-xs text-slate-300">
                    WhatsApp: {settings.phone_display} · Send Us a DM for Info
                  </p>
                </div>
              </div>
            </div>

            {/* Hero Images & Branding Uploads */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-4 rounded-2xl border border-slate-700/70 bg-[#111B2E] p-5 sm:p-6">
                <h2 className="text-base font-extrabold text-white">
                  Hero Background Image &amp; Logo
                </h2>

                <div className="rounded-xl border border-slate-700/70 bg-[#0A1220] p-4">
                  <p className="text-xs font-bold text-slate-200">
                    Hero Background Image (JPG, PNG, WebP · Max 5 MB)
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-blue-500/40 bg-blue-600/15 px-4 py-2 text-xs font-bold text-blue-300 hover:bg-blue-600/25 hover:text-white">
                      {uploadingField === "hero" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      <span>Upload Hero Image</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handleSiteImageUpload(e, "hero")}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setSettings({
                          ...settings,
                          hero_image_url: "/images/hero-showroom.jpg",
                        })
                      }
                      className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                    >
                      Reset Default
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-700/70 bg-[#0A1220] p-4">
                  <p className="text-xs font-bold text-slate-200">
                    Custom Dealership Logo (JPG, PNG, WebP · Max 5 MB)
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-blue-500/40 bg-blue-600/15 px-4 py-2 text-xs font-bold text-blue-300 hover:bg-blue-600/25 hover:text-white">
                      {uploadingField === "logo" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      <span>Upload Logo</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handleSiteImageUpload(e, "logo")}
                        className="hidden"
                      />
                    </label>
                    {settings.logo_url && (
                      <button
                        type="button"
                        onClick={() =>
                          setSettings({ ...settings, logo_url: null })
                        }
                        className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                      >
                        Use Official Carlos Logo
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Dealership Name
                    </label>
                    <input
                      type="text"
                      required
                      value={settings.dealership_name}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          dealership_name: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Header Tagline
                    </label>
                    <input
                      type="text"
                      required
                      value={settings.dealership_tagline}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          dealership_tagline: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Display Phone / WhatsApp
                    </label>
                    <input
                      type="text"
                      required
                      value={settings.phone_display}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          phone_display: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      WhatsApp Digits (for wa.me link)
                    </label>
                    <input
                      type="text"
                      required
                      value={settings.whatsapp_digits}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          whatsapp_digits: e.target.value,
                        })
                      }
                      placeholder="12272092682"
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Dealership Email (for Email Us buttons)
                    </label>
                    <input
                      type="email"
                      required
                      value={settings.contact_email}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          contact_email: e.target.value,
                        })
                      }
                      placeholder="carlosautosaledealership@gmail.com"
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Hero Copy & About Carlos */}
              <div className="space-y-4 rounded-2xl border border-slate-700/70 bg-[#111B2E] p-5 sm:p-6">
                <h2 className="text-base font-extrabold text-white">
                  Hero Headlines &amp; About Carlos
                </h2>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Top Pill Badge Text
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.hero_badge}
                    onChange={(e) =>
                      setSettings({ ...settings, hero_badge: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Main White Headline
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.hero_headline}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        hero_headline: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Royal Blue Subheadline
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.hero_subheadline}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        hero_subheadline: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Hero Subtext
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.hero_subtext}
                    onChange={(e) =>
                      setSettings({ ...settings, hero_subtext: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    About Carlos Title
                  </label>
                  <input
                    type="text"
                    required
                    value={settings.about_title}
                    onChange={(e) =>
                      setSettings({ ...settings, about_title: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    About Carlos Description
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={settings.about_body}
                    onChange={(e) =>
                      setSettings({ ...settings, about_body: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Editable Testimonials */}
            <div className="rounded-2xl border border-slate-700/70 bg-[#111B2E] p-5 sm:p-6">
              <h2 className="text-base font-extrabold text-white">
                Customer Testimonials (Editable)
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                {settings.testimonials.map((t, index) => (
                  <div
                    key={t.id}
                    className="space-y-3 rounded-xl border border-slate-700/70 bg-[#0A1220] p-4"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-blue-400">
                      Review #{index + 1}
                    </p>
                    <input
                      type="text"
                      required
                      value={t.name}
                      onChange={(e) =>
                        updateTestimonial(index, "name", e.target.value)
                      }
                      placeholder="Customer Name"
                      className="w-full rounded-lg border border-slate-700 bg-[#111B2E] px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      required
                      value={t.location}
                      onChange={(e) =>
                        updateTestimonial(index, "location", e.target.value)
                      }
                      placeholder="City, State"
                      className="w-full rounded-lg border border-slate-700 bg-[#111B2E] px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      required
                      value={t.vehicle}
                      onChange={(e) =>
                        updateTestimonial(index, "vehicle", e.target.value)
                      }
                      placeholder="Purchased Vehicle"
                      className="w-full rounded-lg border border-slate-700 bg-[#111B2E] px-3 py-2 text-xs text-white"
                    />
                    <textarea
                      rows={3}
                      required
                      value={t.quote}
                      onChange={(e) =>
                        updateTestimonial(index, "quote", e.target.value)
                      }
                      placeholder="Customer review quote..."
                      className="w-full rounded-lg border border-slate-700 bg-[#111B2E] px-3 py-2 text-xs text-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Footer & Legal Disclaimer */}
            <div className="space-y-4 rounded-2xl border border-slate-700/70 bg-[#111B2E] p-5 sm:p-6">
              <h2 className="text-base font-extrabold text-white">
                Footer &amp; Legal Disclaimer
              </h2>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Footer Text
                </label>
                <input
                  type="text"
                  required
                  value={settings.footer_text}
                  onChange={(e) =>
                    setSettings({ ...settings, footer_text: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Financing Legal Disclaimer
                </label>
                <textarea
                  rows={2}
                  required
                  value={settings.legal_disclaimer}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      legal_disclaimer: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-[#0A1220] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="glow-btn-blue inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white transition disabled:opacity-60 sm:w-auto"
              >
                {savingSettings ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Save All Website Changes</span>
              </button>
            </div>
          </form>
        )}
      </main>

      <MarkAsSoldModal
        vehicle={sellingVehicle}
        onClose={() => setSellingVehicle(null)}
        onUnauthorized={handleUnauthorized}
        onSaleCreated={(sale, vehicleId) => {
          setVehicles((prev) =>
            prev.map((item) =>
              item.id === vehicleId
                ? { ...item, sale_status: "sold", is_available: false }
                : item
            )
          );
          setSellingVehicle(null);
          showBanner(
            "success",
            `Sale recorded for ${sale.vehicle_title} (${sale.payments.length} scheduled payments generated). Open "Sales & Profit" to view the schedule.`
          );
        }}
      />
    </div>
  );
}
