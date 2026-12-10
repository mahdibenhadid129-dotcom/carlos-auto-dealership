"use client";

import React from "react";
import { Car, ChevronDown, DollarSign, LayoutGrid, Search, Tag } from "lucide-react";
import type { Vehicle, VehicleFilters } from "@/types/dealership";

interface SearchBarProps {
  vehicles: Vehicle[];
  filters: VehicleFilters;
  onChange: (next: VehicleFilters) => void;
  onSearch: () => void;
}

export function SearchBar({
  vehicles,
  filters,
  onChange,
  onSearch,
}: SearchBarProps) {
  const uniqueMakeModels = Array.from(
    new Set(vehicles.map((v) => `${v.make} ${v.model}`))
  ).sort();

  const uniqueBodyStyles = Array.from(
    new Set(vehicles.map((v) => v.body_style))
  ).sort();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch();
  };

  return (
    <div className="relative z-20 mx-auto -mt-10 max-w-[1200px] px-4 sm:-mt-12 sm:px-6 lg:px-8">
      <form
        onSubmit={handleSubmit}
        aria-label="Search vehicle inventory"
        className="relative overflow-hidden rounded-2xl border border-slate-700/70 bg-[#10192B]/95 p-3.5 shadow-[0_24px_60px_rgba(2,6,23,0.85)] backdrop-blur-md sm:p-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {/* Price Range */}
          <label className="relative flex items-center rounded-xl border border-slate-700/75 bg-[#152036] px-3.5 py-3 transition focus-within:border-blue-500/80">
            <Tag className="mr-2.5 h-4 w-4 shrink-0 text-slate-400" />
            <span className="sr-only">Price Range</span>
            <select
              value={filters.priceRange}
              onChange={(e) =>
                onChange({ ...filters, priceRange: e.target.value })
              }
              className="w-full appearance-none bg-transparent pr-6 text-sm font-medium text-slate-100 focus:outline-none [&>option]:bg-[#0F172A] [&>option]:text-slate-100"
            >
              <option value="">Price Range</option>
              <option value="under-5000">Under $5,000</option>
              <option value="5000-10000">$5,000 – $10,000</option>
              <option value="10000-plus">$10,000+</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-slate-400" />
          </label>

          {/* Down Payment */}
          <label className="relative flex items-center rounded-xl border border-slate-700/75 bg-[#152036] px-3.5 py-3 transition focus-within:border-blue-500/80">
            <DollarSign className="mr-2.5 h-4 w-4 shrink-0 text-slate-400" />
            <span className="sr-only">Down Payment</span>
            <select
              value={filters.downPayment}
              onChange={(e) =>
                onChange({ ...filters, downPayment: e.target.value })
              }
              className="w-full appearance-none bg-transparent pr-6 text-sm font-medium text-slate-100 focus:outline-none [&>option]:bg-[#0F172A] [&>option]:text-slate-100"
            >
              <option value="">Down Payment</option>
              <option value="500">$500 or Less</option>
              <option value="1000">Up to $1,000</option>
              <option value="2000">Up to $2,000</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-slate-400" />
          </label>

          {/* Make / Model */}
          <label className="relative flex items-center rounded-xl border border-slate-700/75 bg-[#152036] px-3.5 py-3 transition focus-within:border-blue-500/80">
            <LayoutGrid className="mr-2.5 h-4 w-4 shrink-0 text-slate-400" />
            <span className="sr-only">Make / Model</span>
            <select
              value={filters.makeModel}
              onChange={(e) =>
                onChange({ ...filters, makeModel: e.target.value })
              }
              className="w-full appearance-none bg-transparent pr-6 text-sm font-medium text-slate-100 focus:outline-none [&>option]:bg-[#0F172A] [&>option]:text-slate-100"
            >
              <option value="">Make / Model</option>
              {uniqueMakeModels.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-slate-400" />
          </label>

          {/* Body Style */}
          <label className="relative flex items-center rounded-xl border border-slate-700/75 bg-[#152036] px-3.5 py-3 transition focus-within:border-blue-500/80">
            <Car className="mr-2.5 h-4 w-4 shrink-0 text-slate-400" />
            <span className="sr-only">Body Style</span>
            <select
              value={filters.bodyStyle}
              onChange={(e) =>
                onChange({ ...filters, bodyStyle: e.target.value })
              }
              className="w-full appearance-none bg-transparent pr-6 text-sm font-medium text-slate-100 focus:outline-none [&>option]:bg-[#0F172A] [&>option]:text-slate-100"
            >
              <option value="">Body Style</option>
              {uniqueBodyStyles.map((style) => (
                <option key={style} value={style}>
                  {style}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-slate-400" />
          </label>

          {/* Search Button */}
          <button
            type="submit"
            className="glow-btn-blue inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white transition active:scale-[0.98] sm:col-span-2 lg:col-span-1"
          >
            <Search className="h-4 w-4" />
            <span>Search Inventory</span>
          </button>
        </div>

        {/* Signature bottom blue glow line under floating search bar */}
        <div
          aria-hidden="true"
          className="glow-line-blue pointer-events-none absolute bottom-0 left-1/2 h-[2px] w-2/3 -translate-x-1/2"
        />
      </form>
    </div>
  );
}
