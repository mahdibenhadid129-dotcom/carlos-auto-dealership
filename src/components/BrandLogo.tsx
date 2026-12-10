import React from "react";

interface BrandLogoProps {
  dealershipName: string;
  tagline: string;
  logoUrl?: string | null;
}

export function BrandLogo({
  dealershipName,
  tagline,
  logoUrl,
}: BrandLogoProps) {
  const words = dealershipName.trim().split(/\s+/);
  const primaryWord = words[0] || "CARLOS";
  const secondaryWords = words.slice(1).join(" ") || "AUTO DEALERSHIP";

  return (
    <a
      href="#top"
      className="group flex items-center gap-2.5 focus:outline-none"
      aria-label={dealershipName}
    >
      {logoUrl ? (
        <div className="relative flex h-10 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-blue-500/25 bg-[#0F172A]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoUrl}
            alt={dealershipName}
            className="h-full w-full object-contain p-1"
          />
        </div>
      ) : (
        <svg
          viewBox="0 0 64 50"
          className="h-10 w-12 shrink-0 drop-shadow-[0_0_10px_rgba(37,99,235,0.45)] transition-transform duration-200 group-hover:scale-105"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="shieldMetal" x1="8" y1="4" x2="56" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="48%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
            <linearGradient id="shieldBlue" x1="12" y1="8" x2="52" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
          </defs>
          {/* Sleek winged shield */}
          <path
            d="M4 13 L18 10 L32 4 L46 10 L60 13 L53 20 L48 34 L32 46 L16 34 L11 20 Z"
            fill="#0F172A"
            stroke="url(#shieldMetal)"
            strokeWidth="2.2"
          />
          <path
            d="M15 15 L32 9 L49 15 L45 32 L32 42 L19 32 Z"
            fill="#09111E"
            stroke="url(#shieldBlue)"
            strokeWidth="1.4"
            strokeOpacity="0.85"
          />
          {/* Sleek luxury coupe silhouette */}
          <path
            d="M14 27 C17 24 22 19 32 19 C42 19 47 24 50 27 L48 30 H16 Z"
            fill="url(#shieldMetal)"
          />
          <path
            d="M21 25 C24 21.5 27.5 20.5 32 20.5 C36.5 20.5 40 21.5 43 25 Z"
            fill="#09111E"
          />
          {/* Blue headlight accent bar */}
          <path
            d="M18 28.5 H24 M40 28.5 H46"
            stroke="#60a5fa"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M23 34 H41"
            stroke="#3b82f6"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      )}

      <div className="flex flex-col leading-none">
        <span className="text-[19px] font-black tracking-[0.09em] text-white sm:text-[21px]">
          {primaryWord}
        </span>
        <span className="mt-0.5 text-[10px] font-bold tracking-[0.16em] text-blue-400 sm:text-[11px]">
          {secondaryWords}
        </span>
        <span className="mt-0.5 hidden text-[7.5px] font-medium tracking-[0.14em] text-slate-400 sm:block">
          {tagline}
        </span>
      </div>
    </a>
  );
}
