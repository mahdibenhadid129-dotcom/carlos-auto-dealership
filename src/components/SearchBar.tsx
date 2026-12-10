"use client";

import React from "react";
import { Calendar, Car, DollarSign, Search } from "lucide-react";
import type { VehicleFilters } from "@/types/dealership";

interface SearchBarProps {
  filters: VehicleFilters;
  onChange: (next: VehicleFilters) => void;
  onSearch: () => void;
}

export function SearchBar({ filters, onChange, onSearch }: SearchBarProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch();
  };

  return (
    <div className="relative z-20 mx-auto -mt-10 max-w-[1160px] px-4 sm:-mt-12 sm:px-6 lg:px-8">
      <form
        onSubmit={handleSubmit}
        aria-label="Search vehicle inventory"
        className="relative overflow-hidden rounded-2xl border border-blue-500/25 bg-[#0F172A]/95 p-4 shadow-[0_24px_60px_rgba(2,6,23,0.88)] backdrop-blur-md sm:p-5"
      >
        <div className="grid grid-cols-1 items-end gap-3.5 sm:grid-cols-2 lg:grid-cols-12">
          {/* Input 1: Max Price ($) */}
          <div className="lg:col-span-3">
            <label
              htmlFor="search-max-price"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-300"
            >
              Max Price ($)
            </label>
            <div className="flex items-center rounded-xl border border-blue-500/25 bg-[#09111E] px-3.5 py-2.5 transition focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500/40">
              <DollarSign className="mr-2 h-4 w-4 shrink-0 text-blue-400" />
              <input
                id="search-max-price"
                type="number"
                min={0}
                step={100}
                inputMode="numeric"
                value={filters.maxPrice}
                onChange={(e) =>
                  onChange({ ...filters, maxPrice: e.target.value })
                }
                placeholder="Enter Max Price"
                className="w-full bg-transparent text-sm font-medium text-white placeholder:text-slate-500 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
            </div>
          </div>

          {/* Input 2: Car Make / Model */}
          <div className="lg:col-span-4">
            <label
              htmlFor="search-make-model"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-300"
            >
              Car Make / Model
            </label>
            <div className="flex items-center rounded-xl border border-blue-500/25 bg-[#09111E] px-3.5 py-2.5 transition focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500/40">
              <Car className="mr-2 h-4 w-4 shrink-0 text-blue-400" />
              <input
                id="search-make-model"
                type="text"
                maxLength={80}
                value={filters.makeModel}
                onChange={(e) =>
                  onChange({ ...filters, makeModel: e.target.value })
                }
                placeholder="Kia, Infiniti, Ford..."
                className="w-full bg-transparent text-sm font-medium text-white placeholder:text-slate-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Input 3: Year */}
          <div className="lg:col-span-2">
            <label
              htmlFor="search-year"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-300"
            >
              Year
            </label>
            <div className="flex items-center rounded-xl border border-blue-500/25 bg-[#09111E] px-3.5 py-2.5 transition focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500/40">
              <Calendar className="mr-2 h-4 w-4 shrink-0 text-blue-400" />
              <input
                id="search-year"
                type="number"
                min={1990}
                max={2030}
                inputMode="numeric"
                value={filters.year}
                onChange={(e) => onChange({ ...filters, year: e.target.value })}
                placeholder="2021"
                className="w-full bg-transparent text-sm font-medium text-white placeholder:text-slate-500 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
            </div>
          </div>

          {/* Submit Button: Search Cars */}
          <div className="sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              className="glow-btn-blue flex h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold text-white transition active:scale-[0.98]"
            >
              <Search className="h-4 w-4" />
              <span>Search Cars</span>
            </button>
          </div>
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
