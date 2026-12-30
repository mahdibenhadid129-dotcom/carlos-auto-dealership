"use client";

import React, { useEffect } from "react";
import { MessageSquareText, PhoneCall, X } from "lucide-react";
import {
  buildCallTelUrl,
  buildSmsInquiryMessage,
  buildSmsUrl,
  CALL_TEXT_PHONE_DIGITS,
  CALL_TEXT_PHONE_DISPLAY,
  formatCurrency,
  type SmsVehicleContext,
} from "@/lib/validation";

interface CallOrTextModalProps {
  open: boolean;
  vehicle: SmsVehicleContext | null;
  phoneDisplay?: string;
  phoneDigits?: string;
  onClose: () => void;
}

export function CallOrTextModal({
  open,
  vehicle,
  phoneDisplay = CALL_TEXT_PHONE_DISPLAY,
  phoneDigits = CALL_TEXT_PHONE_DIGITS,
  onClose,
}: CallOrTextModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const telHref = buildCallTelUrl(phoneDigits);
  const smsHref = buildSmsUrl(phoneDigits, vehicle);
  const smsPreview = buildSmsInquiryMessage(vehicle);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="call-or-text-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#040812]/85 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-amber-400/35 bg-gradient-to-b from-[#131F36] via-[#0E1729] to-[#0A111F] p-6 shadow-[0_28px_80px_rgba(0,0,0,0.9)]"
      >
        {/* Top subtle gold-blue accent glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400/80 to-transparent"
        />

        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-amber-300">
              Direct Call or Text Line
            </p>
            <h3
              id="call-or-text-modal-title"
              className="mt-1 text-2xl font-black tracking-tight text-white"
            >
              {phoneDisplay}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Choose how you would like to connect with Carlos Auto Dealership.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Call or Text dialog"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-[#142038] text-slate-300 transition hover:border-amber-400/60 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Selected Vehicle Context Badge */}
        {vehicle && (
          <div className="mt-4 rounded-xl border border-blue-500/30 bg-[#0A1221] px-3.5 py-2.5">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-blue-400">
              Selected Vehicle
            </p>
            <p className="mt-0.5 text-sm font-bold text-white">
              {vehicle.year} {vehicle.title}
            </p>
            <p className="mt-0.5 text-xs text-slate-300">
              Full Price: {formatCurrency(vehicle.price)} · Down:{" "}
              <span className="font-semibold text-blue-300">
                {formatCurrency(vehicle.down_payment)}
              </span>
            </p>
          </div>
        )}

        {/* Two Clear Choice Action Buttons */}
        <div className="mt-5 space-y-3">
          <a
            href={telHref}
            onClick={onClose}
            className="glow-btn-gold flex w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 text-sm font-black transition active:scale-[0.98]"
          >
            <PhoneCall className="h-4 w-4 shrink-0" />
            <span>Call {phoneDisplay}</span>
          </a>

          <a
            href={smsHref}
            onClick={onClose}
            className="glow-btn-blue flex w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 text-sm font-extrabold text-white transition active:scale-[0.98]"
          >
            <MessageSquareText className="h-4 w-4 shrink-0" />
            <span>Text {phoneDisplay}</span>
          </a>
        </div>

        {/* Pre-filled SMS Message Preview */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-[#080F1D] p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Pre-filled SMS message preview
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            &ldquo;{smsPreview}&rdquo;
          </p>
        </div>
      </div>
    </div>
  );
}
