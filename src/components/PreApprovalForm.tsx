"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import type { LeadType, Vehicle } from "@/types/dealership";

interface PreApprovalFormProps {
  leadType?: LeadType;
  fixedVehicle?: Vehicle | null;
  vehicles?: Vehicle[];
  submitLabel?: string;
  compact?: boolean;
}

export function PreApprovalForm({
  leadType = "pre_approval",
  fixedVehicle = null,
  vehicles = [],
  submitLabel = "Submit Pre-Approval Request",
  compact = false,
}: PreApprovalFormProps) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [selectedVehicleId, setSelectedVehicleId] = useState(
    fixedVehicle?.id || ""
  );
  const [message, setMessage] = useState("");
  // Silent honeypot (visually off-screen; never triggers on fast mobile autofill)
  const [honeypot, setHoneypot] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const chosenVehicle = fixedVehicle
      ? fixedVehicle
      : vehicles.find((v) => v.id === selectedVehicleId) || null;

    // Only send UUID vehicle_id if it looks like a real UUID (not local fallback id)
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const validVehicleId =
      chosenVehicle && uuidPattern.test(chosenVehicle.id)
        ? chosenVehicle.id
        : null;

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          phone,
          email,
          vehicle_id: validVehicleId,
          vehicle_title: chosenVehicle?.title || null,
          message,
          lead_type: leadType,
          website_url: honeypot,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof data.error === "string"
            ? data.error
            : "Unable to submit your request. Please check your details and try again."
        );
      } else {
        setSuccess(true);
        setFullName("");
        setPhone("");
        setEmail("");
        setMessage("");
      }
    } catch {
      setError("Network error while submitting. Please try again or reach us on WhatsApp.");
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
        <h4 className="mt-3 text-base font-bold text-white">
          Request Received!
        </h4>
        <p className="mt-1.5 text-sm text-slate-300">
          Thank you for reaching out to Carlos Auto Dealership. Our team will
          contact you shortly to confirm availability and next steps.
        </p>
        <button
          type="button"
          onClick={() => setSuccess(false)}
          className="mt-4 rounded-lg border border-slate-600 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-blue-400 hover:text-white"
        >
          Send Another Inquiry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
      {/* Silent honeypot anti-spam trap */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
      >
        <label>
          Website
          <input
            type="text"
            name="website_url"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </label>
      </div>

      <div
        className={
          compact
            ? "grid grid-cols-1 gap-3 sm:grid-cols-2"
            : "grid grid-cols-1 gap-3.5 sm:grid-cols-2"
        }
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Full Name <span className="text-blue-400">*</span>
          </label>
          <input
            type="text"
            required
            autoComplete="name"
            maxLength={120}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="John Carter"
            className="w-full rounded-xl border border-slate-700/80 bg-[#0B1322] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Phone Number <span className="text-blue-400">*</span>
          </label>
          <input
            type="tel"
            required
            autoComplete="tel"
            maxLength={30}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 (555) 234-5678"
            className="w-full rounded-xl border border-slate-700/80 bg-[#0B1322] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      <div
        className={
          !fixedVehicle && vehicles.length > 0
            ? "grid grid-cols-1 gap-3.5 sm:grid-cols-2"
            : "grid grid-cols-1"
        }
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Email Address <span className="text-blue-400">*</span>
          </label>
          <input
            type="email"
            required
            autoComplete="email"
            maxLength={160}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-slate-700/80 bg-[#0B1322] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        {!fixedVehicle && vehicles.length > 0 && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Preferred Vehicle (Optional)
            </label>
            <select
              value={selectedVehicleId}
              onChange={(e) => setSelectedVehicleId(e.target.value)}
              className="w-full rounded-xl border border-slate-700/80 bg-[#0B1322] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none [&>option]:bg-[#0F172A]"
            >
              <option value="">Not sure yet / General Inquiry</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.year} {v.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
          Delivery City / Message
        </label>
        <textarea
          rows={compact ? 3 : 4}
          maxLength={1500}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us your delivery city, preferred pickup date, or any questions..."
          className="w-full resize-none rounded-xl border border-slate-700/80 bg-[#0B1322] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
        />
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="glow-btn-blue flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Submitting...</span>
          </>
        ) : (
          <span>{submitLabel}</span>
        )}
      </button>

      <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
        <span>No credit score impact · Fast response directly from our team</span>
      </p>
    </form>
  );
}
