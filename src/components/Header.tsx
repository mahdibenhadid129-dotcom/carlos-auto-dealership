"use client";

import React, { useEffect, useState } from "react";
import { Menu, Phone, X } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { buildTelUrl, buildWhatsAppUrl } from "@/lib/validation";
import type { SiteSettings } from "@/types/dealership";

interface HeaderProps {
  settings: SiteSettings;
}

const NAV_ITEMS = [
  { id: "inventory", label: "Inventory", href: "#inventory" },
  { id: "special-deals", label: "Special Deals", href: "#special-deals" },
  { id: "financing", label: "Financing", href: "#financing" },
  { id: "testimonials", label: "Testimonials", href: "#testimonials" },
  { id: "about", label: "About Carlos", href: "#about" },
  { id: "contact", label: "Contact Us", href: "#contact" },
];

export function Header({ settings }: HeaderProps) {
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
  const telHref = buildTelUrl(settings.phone_display || settings.whatsapp_digits);

  return (
    <header className="sticky top-0 z-40 w-full bg-[#09111E]/95 backdrop-blur-md">
      <div className="mx-auto flex h-[78px] max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <BrandLogo
          dealershipName={settings.dealership_name}
          tagline={settings.dealership_tagline}
          logoUrl={settings.logo_url}
        />

        {/* Desktop Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 xl:gap-7 lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={() => setActiveSection(item.id)}
                className={`relative py-2 text-[13.5px] font-medium transition-colors ${
                  isActive
                    ? "text-white"
                    : "text-slate-300 hover:text-white"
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

        {/* Desktop WhatsApp Pill + Call Now CTA */}
        <div className="hidden items-center gap-3 lg:flex">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 rounded-lg border border-slate-700/70 bg-[#111B2E] px-3 py-1.5 transition hover:border-emerald-500/50 hover:bg-[#152238]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-[#10B981]">
              <WhatsAppIcon className="h-4 w-4" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-[10px] font-medium text-slate-400">
                WhatsApp
              </span>
              <span className="text-[13px] font-semibold text-white">
                {settings.phone_display}
              </span>
            </span>
          </a>

          <a
            href={telHref}
            className="glow-btn-blue inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[13.5px] font-semibold text-white transition active:scale-[0.98]"
          >
            <Phone className="h-4 w-4" />
            <span>Call Now</span>
          </a>
        </div>

        {/* Mobile Quick Call CTA + Hamburger */}
        <div className="flex items-center gap-2 lg:hidden">
          <a
            href={telHref}
            className="glow-btn-blue inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white"
          >
            <Phone className="h-3.5 w-3.5" />
            <span>Call Now</span>
          </a>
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
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-[#111B2E] px-4 py-3 text-sm font-semibold text-white"
            >
              <WhatsAppIcon className="h-4 w-4 text-[#10B981]" />
              <span>WhatsApp: {settings.phone_display}</span>
            </a>
            <a
              href={telHref}
              className="glow-btn-blue flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-white"
            >
              <Phone className="h-4 w-4" />
              <span>Call Now · {settings.phone_display}</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
