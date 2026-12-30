"use client";

import React from "react";
import {
  Award,
  CarFront,
  CheckCircle2,
  ClipboardCheck,
  Mail,
  MapPin,
  MessageSquare,
  PhoneCall,
  ShieldCheck,
  Star,
  Truck,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { PreApprovalForm } from "@/components/PreApprovalForm";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import {
  buildMailtoUrl,
  buildWhatsAppUrl,
  CALL_TEXT_PHONE_DISPLAY,
} from "@/lib/validation";
import type { SiteSettings, Vehicle } from "@/types/dealership";

interface DealershipSectionsProps {
  settings: SiteSettings;
  vehicles: Vehicle[];
  onOpenCallOrText: () => void;
}

export function DealershipSections({
  settings,
  vehicles,
  onOpenCallOrText,
}: DealershipSectionsProps) {
  const whatsappHref = buildWhatsAppUrl(settings.whatsapp_digits);
  const emailHref = buildMailtoUrl(settings.contact_email);

  const steps = [
    {
      step: "01",
      icon: CarFront,
      title: "Pick Your Vehicle",
      desc: "Browse our fully inspected sedans, SUVs, and trucks with transparent full prices and low down payments starting at $500.",
    },
    {
      step: "02",
      icon: ClipboardCheck,
      title: "Fast Pre-Approval",
      desc: "Submit your contact details or message us directly on WhatsApp. Easy verification with no credit score hurdle.",
    },
    {
      step: "03",
      icon: Truck,
      title: "Drive Away or Deliver",
      desc: "Lock in your vehicle and pick it up immediately or schedule tracked nationwide doorstep delivery right to your city.",
    },
  ];

  const pillars = [
    {
      icon: ShieldCheck,
      title: "Multi-Point Inspected",
      desc: "Every vehicle undergoes a comprehensive mechanical, safety, and road-readiness inspection before listing.",
    },
    {
      icon: CheckCircle2,
      title: "Down Payments from $500",
      desc: "Straightforward, owner-set pricing and affordable down payments designed to get real people on the road.",
    },
    {
      icon: MessageSquare,
      title: "Direct WhatsApp Support",
      desc: "Talk directly with Carlos's team on WhatsApp for real-time photos, walkaround videos, and fast answers.",
    },
    {
      icon: Truck,
      title: "Nationwide Delivery",
      desc: "Serving buyers across all 50 states with insured carrier delivery right to your home or workplace.",
    },
  ];

  return (
    <>
      {/* FINANCING SECTION */}
      <section
        id="financing"
        className="scroll-mt-24 border-t border-slate-800/80 bg-[#0B1424] py-16 sm:py-20"
      >
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-blue-400">
              EASY FINANCING · NO CREDIT NEEDED
            </p>
            <h2 className="mt-2 text-2xl font-black uppercase tracking-tight text-white sm:text-3xl lg:text-4xl">
              Get Approved in 3 Simple Steps
            </h2>
            <p className="mt-3 text-sm text-slate-400 sm:text-base">
              Straightforward dealership financing with transparent terms set directly by our team.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            {steps.map(({ step, icon: Icon, title, desc }) => (
              <div
                key={step}
                className="card-luxury relative rounded-2xl p-6 transition-all duration-300"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-600/15 text-blue-400">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-2xl font-black text-slate-700">
                    {step}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {desc}
                </p>
              </div>
            ))}
          </div>

          {/* Pre-Approval Form Card */}
          <div className="mx-auto mt-12 max-w-3xl overflow-hidden rounded-2xl border border-blue-500/30 bg-[#121D32] p-6 shadow-2xl sm:p-8">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-800 pb-5 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-xl font-extrabold text-white">
                  Get Pre-Approved (No Credit Needed)
                </h3>
                <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                  Fill out the quick form below — our team will reach out with available options.
                </p>
              </div>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25 hover:text-white"
              >
                <WhatsAppIcon className="h-4 w-4 text-[#10B981]" />
                <span>Fast-Track on WhatsApp</span>
              </a>
            </div>

            <div className="mt-6">
              <PreApprovalForm
                leadType="pre_approval"
                vehicles={vehicles}
                submitLabel="Get Pre-Approved (No Credit Needed)"
              />
            </div>

            <p className="mt-5 border-t border-slate-800 pt-4 text-center text-[11px] leading-relaxed text-slate-400">
              {settings.legal_disclaimer}
            </p>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS SECTION */}
      <section
        id="testimonials"
        className="scroll-mt-24 border-t border-slate-800/80 bg-[#09111E] py-16 sm:py-20"
      >
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-blue-400">
              VERIFIED BUYERS NATIONWIDE
            </p>
            <h2 className="mt-2 text-2xl font-black uppercase tracking-tight text-white sm:text-3xl lg:text-4xl">
              Customer Testimonials
            </h2>
            <p className="mt-3 text-sm text-slate-400 sm:text-base">
              Real stories from drivers who purchased their car or truck with Carlos Auto Dealership.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            {settings.testimonials.map((review) => (
              <div
                key={review.id}
                className="card-luxury flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div
                    className="flex items-center gap-1"
                    aria-label={`${review.rating} out of 5 stars`}
                  >
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`h-4 w-4 ${
                          idx < review.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-700"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-slate-200">
                    &ldquo;{review.quote}&rdquo;
                  </p>
                </div>

                <div className="mt-6 border-t border-slate-800/90 pt-4">
                  <p className="text-sm font-bold text-white">{review.name}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {review.location} ·{" "}
                    <span className="text-blue-400">{review.vehicle}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ABOUT CARLOS SECTION */}
      <section
        id="about"
        className="scroll-mt-24 border-t border-slate-800/80 bg-[#0B1424] py-16 sm:py-20"
      >
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-blue-300">
                <Award className="h-3.5 w-3.5" />
                <span>Trusted Nationwide Dealership</span>
              </div>
              <h2 className="mt-4 text-2xl font-black uppercase tracking-tight text-white sm:text-3xl">
                {settings.about_title}
              </h2>
              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-300 sm:text-base">
                {settings.about_body}
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="#inventory"
                  className="glow-btn-blue inline-flex items-center justify-center rounded-xl px-5 py-3 text-sm font-bold text-white"
                >
                  Explore Available Cars
                </a>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#131F36] px-5 py-3 text-sm font-semibold text-white transition hover:border-emerald-500/50"
                >
                  <WhatsAppIcon className="h-4 w-4 text-[#10B981]" />
                  <span>Chat With Carlos</span>
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              {pillars.map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="card-luxury rounded-2xl p-5 transition-all"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-600/15 text-blue-400">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-white">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400 sm:text-sm">
                    {desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CONTACT US SECTION */}
      <section
        id="contact"
        className="scroll-mt-24 border-t border-slate-800/80 bg-[#09111E] py-16 sm:py-20"
      >
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-blue-400">
              DIRECT SUPPORT · FAST RESPONSE
            </p>
            <h2 className="mt-2 text-2xl font-black uppercase tracking-tight text-white sm:text-3xl lg:text-4xl">
              Contact Us
            </h2>
            <p className="mt-3 text-sm text-slate-400 sm:text-base">
              Have a question about a car, down payment, or delivery to your state? Message us directly on WhatsApp or send a quick note below.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Contact Channels */}
            <div className="space-y-4 lg:col-span-5">
              <div className="card-luxury rounded-2xl p-6">
                <div className="flex items-start gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-[#10B981]">
                    <WhatsAppIcon className="h-6 w-6" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      WhatsApp Only Direct Line
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-white">
                      {settings.phone_display}{" "}
                      <span className="ml-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-300">
                        WhatsApp Only
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Send Us a DM for Info — get instant availability, extra photos, and delivery quotes on WhatsApp.
                    </p>
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#10B981] px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_16px_rgba(16,185,129,0.3)] transition hover:bg-[#059669]"
                    >
                      <WhatsAppIcon className="h-4 w-4 text-white" />
                      <span>Message on WhatsApp</span>
                    </a>
                  </div>
                </div>
              </div>

              <div className="card-luxury rounded-2xl p-6">
                <div className="flex items-start gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
                    <PhoneCall className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                      Direct Call or Text Line
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-white">
                      {CALL_TEXT_PHONE_DISPLAY}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Speak with our team directly or send a quick SMS text message about any vehicle in stock.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenCallOrText}
                      className="glow-btn-gold mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black transition active:scale-[0.98]"
                    >
                      <PhoneCall className="h-4 w-4" />
                      <span>Call / Text: {CALL_TEXT_PHONE_DISPLAY}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="card-luxury rounded-2xl p-6">
                <div className="flex items-start gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
                    <Mail className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wider text-blue-400">
                      Email Us Directly
                    </p>
                    <a
                      href={emailHref}
                      className="mt-1 block break-all text-base font-extrabold text-white transition hover:text-blue-400 sm:text-lg"
                    >
                      {settings.contact_email}
                    </a>
                    <p className="mt-1 text-xs text-slate-400">
                      Email our dealership team anytime for vehicle details, pre-approval documents, or nationwide delivery quotes.
                    </p>
                    <a
                      href={emailHref}
                      className="glow-btn-blue mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white"
                    >
                      <Mail className="h-4 w-4" />
                      <span>Email Us</span>
                    </a>
                  </div>
                </div>
              </div>

              <div className="card-luxury rounded-2xl p-6">
                <div className="flex items-start gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
                    <MapPin className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-blue-400">
                      Nationwide Pickup &amp; Delivery
                    </p>
                    <p className="mt-1 text-sm font-bold text-white">
                      Immediate Pickup or Doorstep Delivery Across the USA
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Every vehicle is fully serviced, detailed, and ready for transport or in-person pickup.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Contact Form */}
            <div className="card-luxury rounded-2xl p-6 sm:p-8 lg:col-span-7">
              <h3 className="text-xl font-extrabold text-white">
                Send Us a Direct Message
              </h3>
              <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                Tell us what vehicle or payment range you are looking for and your delivery city.
              </p>
              <div className="mt-5">
                <PreApprovalForm
                  leadType="contact"
                  vehicles={vehicles}
                  submitLabel="Send Inquiry"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="relative bg-[#070E19] pb-10 pt-8">
        {/* Subtle glowing accent line above footer */}
        <div className="absolute inset-x-0 top-0 h-px bg-slate-800/80">
          <div className="glow-line-blue mx-auto h-[1.5px] w-2/3 max-w-3xl" />
        </div>

        <div className="mx-auto max-w-[1360px] px-4 text-center sm:px-6 lg:px-8">
          <div className="mb-4 flex justify-center">
            <BrandLogo
              dealershipName={settings.dealership_name}
              logoUrl={settings.logo_url}
              size="sm"
            />
          </div>
          <div className="mb-4 flex flex-wrap items-center justify-center gap-3 text-xs">
            <button
              type="button"
              onClick={onOpenCallOrText}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-3.5 py-1.5 font-bold text-amber-200 transition hover:bg-amber-400/20 hover:text-white"
            >
              <PhoneCall className="h-3.5 w-3.5 text-amber-300" />
              <span>Call / Text: {CALL_TEXT_PHONE_DISPLAY}</span>
            </button>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-1.5 font-semibold text-emerald-200 transition hover:bg-emerald-500/20 hover:text-white"
            >
              <WhatsAppIcon className="h-3.5 w-3.5 text-[#10B981]" />
              <span>WhatsApp Only: {settings.phone_display}</span>
            </a>
            <a
              href={emailHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/35 bg-blue-500/10 px-3.5 py-1.5 font-semibold text-blue-200 transition hover:bg-blue-500/20 hover:text-white"
            >
              <Mail className="h-3.5 w-3.5 text-blue-400" />
              <span>{settings.contact_email}</span>
            </a>
          </div>
          <p className="text-xs font-medium text-slate-300 sm:text-sm">
            {settings.footer_text}
          </p>
          <p className="mx-auto mt-3 max-w-3xl text-[11px] leading-relaxed text-slate-500">
            {settings.legal_disclaimer}
          </p>
        </div>
      </footer>
    </>
  );
}
