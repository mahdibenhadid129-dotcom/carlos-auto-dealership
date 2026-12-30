"use client";

import React from "react";
import { ArrowRight, Check, PhoneCall, ShieldCheck, Star } from "lucide-react";
import { buildWhatsAppUrl, CALL_TEXT_PHONE_DISPLAY } from "@/lib/validation";
import type { SiteSettings } from "@/types/dealership";

interface HeroSectionProps {
  settings: SiteSettings;
  onOpenCallOrText: () => void;
}

export function HeroSection({ settings, onOpenCallOrText }: HeroSectionProps) {
  const whatsappHref = buildWhatsAppUrl(settings.whatsapp_digits);

  return (
    <section
      id="top"
      className="relative overflow-hidden bg-[#09111E] pb-20 pt-10 sm:pb-24 sm:pt-14 lg:pb-28 lg:pt-16"
    >
      {/* Showroom Background Image */}
      <div className="pointer-events-none absolute inset-0 z-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={settings.hero_image_url || "/images/hero-showroom.jpg"}
          alt="Carlos Auto Dealership Luxury Showroom"
          className="h-full w-full object-cover object-right opacity-85 sm:object-[72%_center]"
        />
        {/* Luxury multi-stop dark navy gradient so left typography stays razor sharp */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(9,17,30,0.98) 0%, rgba(9,17,30,0.92) 38%, rgba(9,17,30,0.58) 64%, rgba(9,17,30,0.22) 100%)",
          }}
        />
        {/* Top & bottom dark vignette blend */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(9,17,30,0.55) 0%, rgba(9,17,30,0.08) 30%, rgba(9,17,30,0.22) 72%, rgba(9,17,30,0.98) 100%)",
          }}
        />
      </div>

      {/* Subtle Architectural Diagonal Accent Lines (top-left & bottom corners) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-0 h-44 w-64 border-b border-r border-blue-500/15 bg-gradient-to-br from-blue-500/[0.06] to-transparent [clip-path:polygon(0_0,100%_0,62%_100%,0_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-12 left-0 z-10 hidden h-[2px] w-48 glow-line-blue sm:block"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-12 right-0 z-10 hidden h-[2px] w-48 glow-line-blue sm:block"
      />

      {/* Hero Foreground Content */}
      <div className="relative z-10 mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          {/* Top Trust Pill Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-[#0F1B30]/85 px-3.5 py-1.5 shadow-[0_0_24px_rgba(37,99,235,0.22)] backdrop-blur-sm">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400 shrink-0" />
            <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-100 sm:text-xs">
              {settings.hero_badge}
            </span>
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400 shrink-0" />
          </div>

          {/* Headline + Bright Blue Subheadline */}
          <h1 className="mt-5 text-[34px] font-black uppercase leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-[54px]">
            <span className="block">{settings.hero_headline}</span>
            <span className="mt-1 block bg-gradient-to-r from-blue-400 via-blue-500 to-blue-400 bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(37,99,235,0.35)]">
              {settings.hero_subheadline}
            </span>
          </h1>

          {/* Clean Subtext */}
          <p className="mt-4 max-w-xl text-xs font-semibold uppercase tracking-[0.1em] text-slate-300 sm:text-sm">
            {settings.hero_subtext}
          </p>

          {/* Feature Checkmarks & Warranty Trust Badge */}
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {[
              "Down Payments from $500",
              "Instant Approvals",
              "Direct WhatsApp Support",
            ].map((benefit) => (
              <div
                key={benefit}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700/75 bg-[#101A2E]/85 px-3 py-2 text-xs font-medium text-slate-200 backdrop-blur-sm sm:text-[13px]"
              >
                <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>{benefit}</span>
              </div>
            ))}
            <div className="inline-flex items-center gap-2 rounded-lg border border-blue-400/45 bg-blue-600/20 px-3 py-2 text-xs font-semibold text-blue-100 shadow-[0_0_16px_rgba(37,99,235,0.22)] backdrop-blur-sm sm:text-[13px]">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>1-Year Warranty Included</span>
            </div>
          </div>

          {/* Clickable WhatsApp Only Line + Call/Text Line */}
          <div className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm text-slate-300">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-white transition hover:text-emerald-400"
            >
              WhatsApp Only: {settings.phone_display}
            </a>
            <span className="text-slate-500" aria-hidden="true">
              ·
            </span>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-slate-300 transition hover:text-emerald-400"
            >
              Send Us a DM for Info
            </a>
            <span className="text-slate-500" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={onOpenCallOrText}
              className="font-semibold text-amber-300 transition hover:text-amber-200"
            >
              Call / Text: {CALL_TEXT_PHONE_DISPLAY}
            </button>
          </div>

          {/* CTA Buttons */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <a
              href="#inventory"
              className="glow-btn-blue inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold text-white transition active:scale-[0.98] sm:px-7"
            >
              <span>Browse Inventory</span>
              <ArrowRight className="h-4 w-4" />
            </a>

            <button
              type="button"
              onClick={onOpenCallOrText}
              className="glow-btn-gold inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-black transition active:scale-[0.98]"
            >
              <PhoneCall className="h-4 w-4 shrink-0" />
              <span>Call / Text: {CALL_TEXT_PHONE_DISPLAY}</span>
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-600/80 bg-[#121D32]/90 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:border-emerald-400/70 hover:bg-[#172540] active:scale-[0.98]"
            >
              <span>WhatsApp Only: {settings.phone_display}</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
