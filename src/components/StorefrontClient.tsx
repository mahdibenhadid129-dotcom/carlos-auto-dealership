"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { CallOrTextModal } from "@/components/CallOrTextModal";
import { DealershipSections } from "@/components/DealershipSections";
import { Header } from "@/components/Header";
import { HeroSection } from "@/components/HeroSection";
import { SearchBar } from "@/components/SearchBar";
import { VehicleCard } from "@/components/VehicleCard";
import { VehicleDetailModal } from "@/components/VehicleDetailModal";
import {
  buildWhatsAppUrl,
  type SmsVehicleContext,
} from "@/lib/validation";
import type {
  SiteSettings,
  Vehicle,
  VehicleFilters,
} from "@/types/dealership";

interface StorefrontClientProps {
  vehicles: Vehicle[];
  settings: SiteSettings;
}

const EMPTY_FILTERS: VehicleFilters = {
  maxPrice: "",
  makeModel: "",
  year: "",
};

export function StorefrontClient({
  vehicles,
  settings,
}: StorefrontClientProps) {
  const [filters, setFilters] = useState<VehicleFilters>(EMPTY_FILTERS);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [callOrTextModal, setCallOrTextModal] = useState<{
    open: boolean;
    vehicle: SmsVehicleContext | null;
  }>({ open: false, vehicle: null });

  const openCallOrText = (vehicle: Vehicle | null = null) => {
    setCallOrTextModal({
      open: true,
      vehicle: vehicle
        ? {
            year: vehicle.year,
            title: vehicle.title,
            price: vehicle.price,
            down_payment: vehicle.down_payment,
          }
        : null,
    });
  };

  const featuredVehicles = useMemo(() => {
    const marked = vehicles.filter((v) => v.is_featured);
    return (marked.length > 0 ? marked : vehicles).slice(0, 4);
  }, [vehicles]);

  const filteredVehicles = useMemo(() => {
    const maxPriceStr = filters.maxPrice.trim();
    const maxPriceVal = maxPriceStr !== "" ? Number(maxPriceStr) : NaN;
    const query = filters.makeModel.trim().toLowerCase();
    const yearStr = filters.year.trim();

    return vehicles.filter((v) => {
      if (Number.isFinite(maxPriceVal) && maxPriceVal >= 0) {
        if (v.price > maxPriceVal) return false;
      }

      if (query) {
        const haystack =
          `${v.title} ${v.make} ${v.model} ${v.body_style}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      if (yearStr) {
        if (yearStr.length === 4) {
          if (v.year !== Number(yearStr)) return false;
        } else if (!String(v.year).includes(yearStr)) {
          return false;
        }
      }

      return true;
    });
  }, [vehicles, filters]);

  const hasActiveFilters = Boolean(
    filters.maxPrice.trim() || filters.makeModel.trim() || filters.year.trim()
  );

  const handleSearch = () => {
    const target = document.getElementById("inventory");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="min-h-screen bg-[#09111E] text-slate-100">
      <Header settings={settings} onOpenCallOrText={() => openCallOrText(null)} />

      <main>
        <HeroSection
          settings={settings}
          onOpenCallOrText={() => openCallOrText(null)}
        />

        <SearchBar
          filters={filters}
          onChange={setFilters}
          onSearch={handleSearch}
        />

        {/* SPECIAL DEALS / FEATURED DEALS SECTION */}
        <section
          id="special-deals"
          className="scroll-mt-24 bg-[#09111E] pb-14 pt-14 sm:pb-16 sm:pt-16"
        >
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="text-2xl font-black uppercase tracking-tight text-white sm:text-3xl lg:text-[34px]">
                FEATURED DEALS — AFFORDABLE CARS &amp; TRUCKS
              </h2>
              <p className="mt-1.5 text-lg font-extrabold uppercase tracking-[0.14em] text-blue-500 sm:text-xl">
                EASY FINANCING
              </p>
              <p className="mt-2.5 text-xs text-slate-400 sm:text-sm">
                Handpicked, fully inspected vehicles ready for immediate pickup or delivery
              </p>
            </div>

            <div className="mt-9 grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {featuredVehicles.map((vehicle) => (
                <VehicleCard
                  key={vehicle.id}
                  vehicle={vehicle}
                  whatsappDigits={settings.whatsapp_digits}
                  contactEmail={settings.contact_email}
                  onSelect={setSelectedVehicle}
                  onCallOrText={(v) => openCallOrText(v)}
                />
              ))}
            </div>
          </div>
        </section>

        {/* FULL SEARCHABLE INVENTORY SECTION */}
        <section
          id="inventory"
          className="scroll-mt-24 border-t border-slate-800/80 bg-[#0A1220] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-blue-400">
                  COMPLETE SHOWROOM INVENTORY
                </p>
                <h2 className="mt-1.5 text-2xl font-black uppercase tracking-tight text-white sm:text-3xl">
                  All Available Vehicles
                </h2>
                <p className="mt-1.5 text-xs text-slate-400 sm:text-sm">
                  Click any vehicle card for full specifications, read-only financing terms, and fast pre-approval.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#121D32] px-3 py-2 text-xs font-semibold text-slate-300">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-blue-400" />
                  <span>
                    Showing {filteredVehicles.length} of {vehicles.length}{" "}
                    vehicles
                  </span>
                </span>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => setFilters(EMPTY_FILTERS)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-600/15 px-3 py-2 text-xs font-semibold text-blue-300 transition hover:bg-blue-600/25 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Filters</span>
                  </button>
                )}
              </div>
            </div>

            {filteredVehicles.length > 0 ? (
              <div className="mt-8 grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {filteredVehicles.map((vehicle) => (
                  <VehicleCard
                    key={vehicle.id}
                    vehicle={vehicle}
                    whatsappDigits={settings.whatsapp_digits}
                    contactEmail={settings.contact_email}
                    onSelect={setSelectedVehicle}
                    onCallOrText={(v) => openCallOrText(v)}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-8 rounded-2xl border border-slate-700/70 bg-[#121D32] p-10 text-center">
                <h3 className="text-lg font-bold text-white">
                  No vehicles match those exact search terms
                </h3>
                <p className="mt-2 text-sm text-slate-400">
                  Reset your search filters or message us directly on WhatsApp — we receive fresh repossessed and inspected vehicles weekly.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setFilters(EMPTY_FILTERS)}
                    className="rounded-xl border border-slate-600 bg-[#0B1322] px-5 py-2.5 text-xs font-bold text-white transition hover:border-blue-400"
                  >
                    Show All Vehicles
                  </button>
                  <a
                    href={buildWhatsAppUrl(settings.whatsapp_digits)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glow-btn-blue rounded-xl px-5 py-2.5 text-xs font-bold text-white"
                  >
                    Request a Vehicle on WhatsApp
                  </a>
                </div>
              </div>
            )}
          </div>
        </section>

        <DealershipSections
          settings={settings}
          vehicles={vehicles}
          onOpenCallOrText={() => openCallOrText(null)}
        />
      </main>

      <VehicleDetailModal
        vehicle={selectedVehicle}
        settings={settings}
        onClose={() => setSelectedVehicle(null)}
        onOpenCallOrText={(v) => openCallOrText(v)}
      />

      <CallOrTextModal
        open={callOrTextModal.open}
        vehicle={callOrTextModal.vehicle}
        onClose={() => setCallOrTextModal({ open: false, vehicle: null })}
      />
    </div>
  );
}
