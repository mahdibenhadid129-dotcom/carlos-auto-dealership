"use client";

import React, { useEffect, useState } from "react";
import { Mail, Menu, PhoneCall, X } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import {
  buildMailtoUrl,
  buildWhatsAppUrl,
  CALL_TEXT_PHONE_DISPLAY,
} from "@/lib/validation";
import type { SiteSettings } from "@/types/dealership";

interface HeaderProps {
  settings: SiteSettings;
  onOpenCallOrText: () => void;
}

const NAV_ITEMS = [
  { id: "inventory", label: "Inventory", href: "#inventory" },
  { id: "special-deals", label: "Special Deals", href: "#special-deals" },
  { id: "financing", label: "Financing", href: "#financing" },
  { id: "testimonials", label: "Testimonials", href: "#testimonials" },
  { id: "about", label: "About Carlos", href: "#about" },
  { id: "contact", label: "Contact Us", href: "#contact" },
];

export function Header({ settings, onOpenCallOrText }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("inventory");

  useEffect(() => {
    const sections = NAV_ITEMS.map((item) =>
      document.getElementById(item.id)
    ).filter((el): el is HTMLElement => Boolean(el));

    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      {
        rootMargin: "-25% 0px -55% 0px",
        threshold: [0.1, 0.35, 0.6],
      }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, []);

  const whatsappHref = buildWhatsAppUrl(settings.whatsapp_digits);
  const emailHref = buildMailtoUrl(settings.contact_email);

  return (
    <header className="sticky top-0 z-40 w-full bg-[#09111E]/95 backdrop-blur-md">
      {/* Strictly single compact horizontal row combining Logo, Nav Links, and Action Buttons */}
      <div className="mx-auto flex h-[74px] max-w-[1440px] flex-nowrap items-center justify-between gap-2.5 px-4 sm:px-6 lg:px-6">
        <div className="shrink-0">
          <BrandLogo
            dealershipName={settings.dealership_name}
            tagline={settings.dealership_tagline}
            logoUrl={settings.logo_url}
            size="sm"
          />
        </div>

        {/* Desktop Single-Line Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden min-w-0 flex-nowrap items-center gap-3.5 xl:gap-5 lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={() => setActiveSection(item.id)}
                className={`relative whitespace-nowrap py-2 text-[12.5px] font-medium transition-colors xl:text-[13px] ${
                  isActive ? "text-white" : "text-slate-300 hover:text-white"
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.95)]"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Desktop Compact Action Buttons (Single Row: WhatsApp Only + Call/Text + Email Us) */}
        <div className="hidden shrink-0 flex-nowrap items-center gap-2 lg:flex">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            title={`WhatsApp Only: ${settings.phone_display}`}
            className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700/70 bg-[#111B2E] px-2.5 py-1.5 transition hover:border-emerald-500/50 hover:bg-[#152238]"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-[#10B981]">
              <WhatsAppIcon className="h-3.5 w-3.5" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-[9.5px] font-semibold uppercase tracking-wide text-emerald-400">
                WhatsApp Only
              </span>
              <span className="text-[12px] font-semibold text-white">
                {settings.phone_display}
              </span>
            </span>
          </a>

          <button
            type="button"
            onClick={onOpenCallOrText}
            className="glow-btn-gold inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-left transition active:scale-[0.98]"
          >
            <PhoneCall className="h-3.5 w-3.5 shrink-0" />
            <span className="flex flex-col leading-tight">
              <span className="text-[9.5px] font-extrabold uppercase tracking-wide text-[#08101E]/80">
                Call or Text
              </span>
              <span className="hidden text-[12px] font-black text-[#08101E] 2xl:inline">
                {CALL_TEXT_PHONE_DISPLAY}
              </span>
              <span className="text-[11.5px] font-black text-[#08101E] 2xl:hidden">
                (629) 270-5318
              </span>
            </span>
          </button>

          <a
            href={emailHref}
            className="glow-btn-blue inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-[12.5px] font-semibold text-white transition active:scale-[0.98]"
          >
            <Mail className="h-3.5 w-3.5 shrink-0" />
            <span>Email Us</span>
          </a>
        </div>

        {/* Mobile Single-Row Quick Actions + Hamburger */}
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={onOpenCallOrText}
            className="glow-btn-gold inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-black"
          >
            <PhoneCall className="h-3.5 w-3.5 shrink-0" />
            <span>Call / Text</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700/70 bg-[#111B2E] text-slate-200 transition hover:border-blue-500/50 hover:text-white"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Signature subtle glowing blue hairline under header */}
      <div className="relative h-px w-full bg-slate-800/80">
        <div className="glow-line-blue mx-auto h-[1.5px] w-3/4 max-w-4xl" />
      </div>

      {/* Mobile Collapsible Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="border-b border-slate-800 bg-[#0B1424] px-4 pb-5 pt-3 shadow-2xl lg:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-blue-600/15 text-white"
                      : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="h-2 w-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.9)]" />
                  )}
                </a>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenCallOrText();
              }}
              className="glow-btn-gold flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-black"
            >
              <PhoneCall className="h-4 w-4" />
              <span>Call / Text: {CALL_TEXT_PHONE_DISPLAY}</span>
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-[#111B2E] px-4 py-3 text-sm font-semibold text-white"
            >
              <WhatsAppIcon className="h-4 w-4 text-[#10B981]" />
              <span>WhatsApp Only: {settings.phone_display}</span>
            </a>

            <a
              href={emailHref}
              className="glow-btn-blue flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-white"
            >
              <Mail className="h-4 w-4" />
              <span>Email Us</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
