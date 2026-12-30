"use client";

import React from "react";
import { Mail, PhoneCall, ShieldCheck } from "lucide-react";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import {
  buildMailtoUrl,
  buildWhatsAppUrl,
  CALL_TEXT_PHONE_DISPLAY,
  formatCurrency,
} from "@/lib/validation";
import type { Vehicle } from "@/types/dealership";

interface VehicleCardProps {
  vehicle: Vehicle;
  whatsappDigits: string;
  contactEmail?: string;
  callTextPhoneDisplay?: string;
  onSelect: (vehicle: Vehicle) => void;
  onCallOrText?: (vehicle: Vehicle) => void;
}

export function VehicleCard({
  vehicle,
  whatsappDigits,
  contactEmail,
  callTextPhoneDisplay = CALL_TEXT_PHONE_DISPLAY,
  onSelect,
  onCallOrText,
}: VehicleCardProps) {
  const whatsappUrl = buildWhatsAppUrl(whatsappDigits, vehicle.title);
  const emailUrl = buildMailtoUrl(
    contactEmail || "carlosautosaledealership@gmail.com",
    `Inquiry about ${vehicle.title}`
  );
  const hasMonthlyPayment =
    vehicle.monthly_payment !== null && vehicle.monthly_payment > 0;

  const trimLine =
    vehicle.trim_highlights && vehicle.trim_highlights.length > 0
      ? vehicle.trim_highlights.slice(0, 3).join(" · ")
      : `${vehicle.year} ${vehicle.body_style} · ${vehicle.transmission}`;

  return (
    <article
      onClick={() => onSelect(vehicle)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(vehicle);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`View details for ${vehicle.title}`}
      className="card-luxury group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl transition-all duration-300 hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      {/* Top Showroom Photo Container */}
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-[#0A1221]">
        {/* Top-Left Royal Blue Down Payment Badge */}
        <div className="absolute left-3 top-3 z-10 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-white shadow-[0_4px_16px_rgba(37,99,235,0.55)]">
          {formatCurrency(vehicle.down_payment)} DOWN PAYMENT
        </div>

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={vehicle.image_url}
          alt={`${vehicle.year} ${vehicle.title}`}
          loading="lazy"
          className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#11192A] via-[#11192A]/40 to-transparent" />
      </div>

      {/* Equal-Height Flex Body */}
      <div className="flex flex-1 flex-col p-4">
        {/* Title Row (clamped to 1 line) */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="line-clamp-1 text-[16.5px] font-bold leading-snug text-white transition-colors group-hover:text-blue-400">
            {vehicle.title}
          </h3>
          <span className="shrink-0 rounded bg-slate-800/90 px-1.5 py-0.5 text-[11px] font-semibold text-slate-300">
            {vehicle.year}
          </span>
        </div>

        {/* Trim / Specs Line (clamped to 1 line) */}
        <p className="mt-1 line-clamp-1 text-xs text-slate-400">{trimLine}</p>

        {/* Clean 3-Column Pricing Mini-Box + 1-Year Warranty Included Row */}
        <div className="mt-3 overflow-hidden rounded-xl border border-slate-700/60 bg-[#0A1221]/90">
          <div className="grid grid-cols-3 gap-1.5 p-2 text-center">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Full Price
              </p>
              <p className="mt-0.5 truncate text-xs font-extrabold text-white sm:text-[13px]">
                {formatCurrency(vehicle.price)}
              </p>
            </div>

            <div className="min-w-0 border-x border-slate-700/60 px-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-300">
                Down
              </p>
              <p className="mt-0.5 truncate text-xs font-extrabold text-blue-400 sm:text-[13px]">
                {formatCurrency(vehicle.down_payment)}
              </p>
            </div>

            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Monthly
              </p>
              <p className="mt-0.5 truncate text-xs font-extrabold text-emerald-400 sm:text-[13px]">
                {hasMonthlyPayment && vehicle.monthly_payment !== null
                  ? `${formatCurrency(vehicle.monthly_payment)}/mo`
                  : "Inquire"}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 border-t border-blue-500/20 bg-blue-500/[0.08] px-2.5 py-1.5 text-[11px] font-bold tracking-wide text-blue-200">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>1-Year Warranty Included</span>
          </div>
        </div>

        {/* Bottom Action Container: Side-by-Side WhatsApp + Email Us, then Full-Width Call / Text */}
        <div className="mt-auto space-y-2 pt-4">
          <div className="grid grid-cols-2 gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#10B981] px-3 py-2.5 text-xs font-bold text-white shadow-[0_0_16px_rgba(16,185,129,0.3)] transition hover:bg-[#059669] active:scale-[0.98]"
            >
              <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
              <span>WhatsApp</span>
            </a>

            <a
              href={emailUrl}
              onClick={(e) => e.stopPropagation()}
              className="glow-btn-blue inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold text-white transition active:scale-[0.98]"
            >
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span>Email Us</span>
            </a>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCallOrText?.(vehicle);
            }}
            className="glow-btn-gold flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-black tracking-tight transition duration-200 active:scale-[0.98]"
          >
            <PhoneCall className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              Call / Text: {callTextPhoneDisplay}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}
