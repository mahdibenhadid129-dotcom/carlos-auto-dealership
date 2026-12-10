import React from "react";

interface BrandLogoProps {
  dealershipName: string;
  tagline?: string;
  logoUrl?: string | null;
  size?: "md" | "sm";
  asLink?: boolean;
}

export function BrandLogo({
  dealershipName,
  tagline,
  logoUrl,
  size = "md",
  asLink = true,
}: BrandLogoProps) {
  const words = dealershipName.trim().split(/\s+/);
  const primaryWord = words[0] || "CARLOS";
  const secondaryWords = words.slice(1).join(" ") || "AUTO DEALERSHIP";
  const resolvedLogoSrc = logoUrl || "/images/carlos-logo.png";

  const content = (
    <>
      <span
        className={`relative shrink-0 overflow-hidden rounded-full border border-blue-400/50 bg-[#09111E] shadow-[0_0_16px_rgba(37,99,235,0.45)] transition-transform duration-200 group-hover:scale-105 ${
          size === "sm" ? "h-10 w-10" : "h-11 w-11 sm:h-12 sm:w-12"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolvedLogoSrc}
          alt={dealershipName}
          className="h-full w-full rounded-full object-cover"
        />
      </span>

      <div className="flex flex-col leading-none text-left">
        <span
          className={`font-black tracking-[0.09em] text-white ${
            size === "sm" ? "text-base sm:text-lg" : "text-[18px] sm:text-[20px]"
          }`}
        >
          {primaryWord}
        </span>
        <span
          className={`mt-0.5 font-bold tracking-[0.16em] text-blue-400 ${
            size === "sm" ? "text-[9.5px]" : "text-[10px] sm:text-[11px]"
          }`}
        >
          {secondaryWords}
        </span>
        {tagline && (
          <span className="mt-0.5 hidden text-[7.5px] font-medium tracking-[0.14em] text-slate-400 sm:block">
            {tagline}
          </span>
        )}
      </div>
    </>
  );

  if (!asLink) {
    return <div className="group inline-flex items-center gap-3">{content}</div>;
  }

  return (
    <a
      href="#top"
      className="group inline-flex items-center gap-3 focus:outline-none"
      aria-label={dealershipName}
    >
      {content}
    </a>
  );
}
