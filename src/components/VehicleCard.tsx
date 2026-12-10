"use client";

import React from "react";
import { buildWhatsAppUrl, formatCurrency } from "@/lib/validation";
import type { Vehicle } from "@/types/dealership";

interface VehicleCardProps {
  vehicle: Vehicle;
  whatsappDigits: string;
  onSelect: (vehicle: Vehicle) => void;
}

export function VehicleCard({
  vehicle,
  whatsappDigits,
  onSelect,
}: VehicleCardProps) {
  const whatsappUrl = buildWhatsAppUrl(whatsappDigits, vehicle.title);
  const hasMonthlyPayment =
    vehicle.monthly_payment !== null && vehicle.monthly_payment > 0;

  // Build second summary line cleanly:
  // Show Monthly ONLY if the owner entered it; follow with trim highlights.
  const secondLineParts: string[] = [];
  if (hasMonthlyPayment && vehicle.monthly_payment !== null) {
    secondLineParts.push(`Monthly: ${formatCurrency(vehicle.monthly_payment)}`);
  }
  const highlightsToShow = hasMonthlyPayment
    ? vehicle.trim_highlights.slice(0, 1)
    : vehicle.trim_highlights.slice(0, 2);

  highlightsToShow.forEach((h) => {
    if (h && h.trim()) secondLineParts.push(h.trim());
  });

  if (secondLineParts.length === 0) {
    secondLineParts.push(`${vehicle.year} ${vehicle.body_style}`);
  }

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
      className="card-luxury group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl transition-all duration-300 hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      {/* Top Showroom Photo Container */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0A1221]">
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

      {/* Card Details Body */}
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[17px] font-bold leading-snug text-white transition-colors group-hover:text-blue-400">
            {vehicle.title}
          </h3>
          <span className="shrink-0 rounded bg-slate-800/80 px-1.5 py-0.5 text-[11px] font-semibold text-slate-300">
            {vehicle.year}
          </span>
        </div>

        {/* Pricing & Trim Summary */}
        <div className="mt-2 space-y-1 text-[13px] leading-relaxed text-slate-300">
          <p className="font-medium text-slate-200">
            <span>Full Price: {formatCurrency(vehicle.price)}</span>
            <span className="mx-1.5 text-slate-500">|</span>
            <span className="text-blue-300">
              Down: {formatCurrency(vehicle.down_payment)}
            </span>
          </p>
          <p className="truncate text-xs text-slate-400">
            {secondLineParts.join(" | ")}
          </p>
        </div>

        {/* Full-Width Bright Blue WhatsApp Button */}
        <div className="mt-4 pt-1">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="glow-btn-blue flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-center text-[13.5px] font-bold text-white transition active:scale-[0.98]"
          >
            Inquire on WhatsApp
          </a>
        </div>
      </div>
    </article>
  );
}
