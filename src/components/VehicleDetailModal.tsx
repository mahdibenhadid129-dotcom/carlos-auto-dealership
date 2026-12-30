"use client";

import React, { useEffect, useState } from "react";
import {
  Calendar,
  Car,
  Cog,
  Gauge,
  Hash,
  Info,
  Mail,
  Palette,
  PhoneCall,
  Settings2,
  ShieldCheck,
  X,
} from "lucide-react";
import { PreApprovalForm } from "@/components/PreApprovalForm";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import {
  buildMailtoUrl,
  buildWhatsAppUrl,
  CALL_TEXT_PHONE_DISPLAY,
  formatCurrency,
  formatMileage,
} from "@/lib/validation";
import type { SiteSettings, Vehicle } from "@/types/dealership";

interface VehicleDetailModalProps {
  vehicle: Vehicle | null;
  settings: SiteSettings;
  onClose: () => void;
  onOpenCallOrText: (vehicle: Vehicle) => void;
}

export function VehicleDetailModal({
  vehicle,
  settings,
  onClose,
  onOpenCallOrText,
}: VehicleDetailModalProps) {
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  useEffect(() => {
    setActivePhotoIndex(0);
  }, [vehicle?.id]);

  useEffect(() => {
    if (!vehicle) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [vehicle, onClose]);

  if (!vehicle) return null;

  const photos =
    vehicle.gallery_urls && vehicle.gallery_urls.length > 0
      ? vehicle.gallery_urls
      : [vehicle.image_url];
  const currentPhoto = photos[activePhotoIndex] || vehicle.image_url;
  const whatsappUrl = buildWhatsAppUrl(settings.whatsapp_digits, vehicle.title);
  const emailUrl = buildMailtoUrl(
    settings.contact_email,
    `Inquiry about ${vehicle.title}`
  );

  const specs = [
    { icon: Calendar, label: "Year", value: String(vehicle.year) },
    { icon: Gauge, label: "Mileage", value: formatMileage(vehicle.mileage) },
    { icon: Settings2, label: "Transmission", value: vehicle.transmission },
    { icon: Cog, label: "Engine", value: vehicle.engine },
    { icon: Car, label: "Drivetrain", value: vehicle.drivetrain },
    { icon: Palette, label: "Exterior Color", value: vehicle.exterior_color },
    { icon: Palette, label: "Interior Color", value: vehicle.interior_color },
    { icon: Hash, label: "VIN", value: vehicle.vin || "Available on request" },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicle-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#040812]/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-t-3xl border border-slate-700/75 bg-[#0E1729] shadow-[0_28px_80px_rgba(0,0,0,0.85)] sm:rounded-3xl"
      >
        {/* Sticky Modal Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-800 bg-[#0E1729]/95 px-5 py-4 backdrop-blur-md sm:px-7">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wider text-white">
                {formatCurrency(vehicle.down_payment)} DOWN PAYMENT
              </span>
              <span className="text-xs font-medium text-slate-400">
                {vehicle.year} · {vehicle.body_style}
              </span>
            </div>
            <h2
              id="vehicle-modal-title"
              className="mt-1 truncate text-lg font-extrabold text-white sm:text-2xl"
            >
              {vehicle.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close vehicle details"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-[#142038] text-slate-300 transition hover:border-blue-500 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="grid grid-cols-1 gap-6 p-5 sm:p-7 lg:grid-cols-12">
          {/* Left Column: Gallery + Specs + Description */}
          <div className="space-y-6 lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-slate-700/60 bg-[#08101E]">
              <div className="relative aspect-[16/10] w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentPhoto}
                  alt={vehicle.title}
                  className="h-full w-full object-cover"
                />
              </div>

              {photos.length > 1 && (
                <div className="flex gap-2 overflow-x-auto border-t border-slate-800 p-3">
                  {photos.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setActivePhotoIndex(idx)}
                      className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                        activePhotoIndex === idx
                          ? "border-blue-500"
                          : "border-transparent opacity-70 hover:opacity-100"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`${vehicle.title} view ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Trim Highlights */}
            {vehicle.trim_highlights.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {vehicle.trim_highlights.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-blue-500/25 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* Description */}
            {vehicle.description && (
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                  Vehicle Overview
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  {vehicle.description}
                </p>
              </div>
            )}

            {/* Detailed Specifications Grid */}
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                Specifications
              </h3>
              <dl className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {specs.map(({ icon: Icon, label, value }) => (
                  <div
                    key={label}
                    className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#121D32] px-3.5 py-2.5"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-blue-400" />
                    <div className="min-w-0">
                      <dt className="text-[11px] font-medium text-slate-400">
                        {label}
                      </dt>
                      <dd className="truncate text-xs font-semibold text-white">
                        {value}
                      </dd>
                    </div>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* Right Column: Read-Only Financing Box + WhatsApp + Pre-Approval Form */}
          <div className="space-y-5 lg:col-span-5">
            {/* Read-Only Financing Summary Box (NO calculators or sliders) */}
            <div className="rounded-2xl border border-blue-500/30 bg-[#131F36] p-5 shadow-lg">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
                  Dealership Pricing &amp; Terms
                </h3>
                <span className="rounded bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-blue-300">
                  Fixed Deal Terms
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-700/70 bg-[#0B1322] p-3">
                  <p className="text-[11px] font-medium text-slate-400">
                    Full Price
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-white">
                    {formatCurrency(vehicle.price)}
                  </p>
                </div>

                <div className="rounded-xl border border-blue-500/40 bg-blue-600/15 p-3">
                  <p className="text-[11px] font-medium text-blue-200">
                    Down Payment
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-white">
                    {formatCurrency(vehicle.down_payment)}
                  </p>
                </div>

                {vehicle.monthly_payment !== null &&
                  vehicle.monthly_payment > 0 && (
                    <div className="rounded-xl border border-slate-700/70 bg-[#0B1322] p-3">
                      <p className="text-[11px] font-medium text-slate-400">
                        Est. Monthly Payment
                      </p>
                      <p className="mt-0.5 text-lg font-extrabold text-blue-400">
                        {formatCurrency(vehicle.monthly_payment)}/mo
                      </p>
                    </div>
                  )}

                {vehicle.loan_term_months !== null &&
                  vehicle.loan_term_months > 0 && (
                    <div className="rounded-xl border border-slate-700/70 bg-[#0B1322] p-3">
                      <p className="text-[11px] font-medium text-slate-400">
                        Loan Term
                      </p>
                      <p className="mt-0.5 text-lg font-extrabold text-white">
                        {vehicle.loan_term_months} months
                      </p>
                    </div>
                  )}
              </div>

              {/* 1-Year Warranty Included Banner */}
              <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-bold text-emerald-200">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>1-Year Warranty Included with Every Vehicle</span>
              </div>

              <div className="mt-4 space-y-2.5">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-600/20 px-4 py-3 text-sm font-bold text-emerald-300 transition hover:bg-emerald-600/30 hover:text-white"
                >
                  <WhatsAppIcon className="h-4 w-4 text-[#10B981]" />
                  <span>WhatsApp Only ({settings.phone_display})</span>
                </a>

                <a
                  href={emailUrl}
                  className="glow-btn-blue flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white transition active:scale-[0.98]"
                >
                  <Mail className="h-4 w-4 shrink-0" />
                  <span>Email Us Directly</span>
                </a>

                <button
                  type="button"
                  onClick={() => onOpenCallOrText(vehicle)}
                  className="glow-btn-gold flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-black transition active:scale-[0.98]"
                >
                  <PhoneCall className="h-4 w-4 shrink-0" />
                  <span>Call / Text: {CALL_TEXT_PHONE_DISPLAY}</span>
                </button>
              </div>

              {/* Mandatory Legal Disclaimer inside Financing Box */}
              <p className="mt-3.5 flex items-start gap-2 text-[11px] leading-relaxed text-slate-400">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span>{settings.legal_disclaimer}</span>
              </p>
            </div>

            {/* Clean Pre-Approval Form (No Credit Needed) */}
            <div className="rounded-2xl border border-slate-700/70 bg-[#121D32] p-5">
              <h3 className="text-base font-extrabold text-white">
                Get Pre-Approved (No Credit Needed)
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Reserve the {vehicle.title} or ask about nationwide delivery.
              </p>
              <div className="mt-4">
                <PreApprovalForm
                  leadType="pre_approval"
                  fixedVehicle={vehicle}
                  submitLabel="Get Pre-Approved Now"
                  compact
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
