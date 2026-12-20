"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Printer, ShieldCheck, AlertCircle } from "lucide-react";
import {
  DEFAULT_HOUSE_RULES,
  OperationsStore,
  PGBranch,
  Resident,
} from "@/lib/operations-store";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { objToCamel } from "@/lib/supabase-sync";

function AgreementSigningContent() {
  const params = useParams<{ residentId: string }>();
  const residentId = params?.residentId || "";

  const [loading, setLoading] = useState(true);
  const [resident, setResident] = useState<Resident | null>(null);
  const [branch, setBranch] = useState<PGBranch | null>(null);
  const [error, setError] = useState<string>("");
  const [acceptedCheckbox, setAcceptedCheckbox] = useState(false);
  const [signature, setSignature] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");

      // 1. Try Supabase first for live tenant links across devices
      if (isSupabaseConfigured()) {
        const sb = getSupabaseClient();
        if (sb && residentId) {
          const { data: resRow, error: resErr } = await sb
            .from("residents")
            .select("*")
            .eq("id", residentId)
            .maybeSingle();

          if (!resErr && resRow && active) {
            const mappedRes = objToCamel<Resident>(resRow as Record<string, unknown>);
            setResident(mappedRes);
            setSignature(mappedRes.agreementSignature || "");

            const { data: brRow } = await sb
              .from("pg_branches")
              .select("*")
              .eq("id", mappedRes.branchId)
              .maybeSingle();

            if (brRow && active) {
              setBranch(objToCamel<PGBranch>(brRow as Record<string, unknown>));
            }
            setLoading(false);
            return;
          }
        }
      }

      // 2. Fallback to local store (same device testing)
      const localRes = OperationsStore.getResidents().find((r) => r.id === residentId) || null;
      if (localRes && active) {
        setResident(localRes);
        setSignature(localRes.agreementSignature || "");
        const localBranch =
          OperationsStore.getBranches().find((b) => b.id === localRes.branchId) || null;
        setBranch(localBranch);
      } else if (active) {
        setError("Agreement link not found or expired. Please contact Amanuro Stays management.");
      }
      if (active) setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [residentId]);

  const handleSign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resident || submitting) return;
    if (!acceptedCheckbox || !signature.trim()) {
      alert("Please tick the agreement checkbox and type your full name to sign.");
      return;
    }

    setSubmitting(true);
    const nowIso = new Date().toISOString();
    const cleanSig = signature.trim();

    if (isSupabaseConfigured()) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error: updErr } = await sb
          .from("residents")
          .update({
            agreement_accepted: true,
            agreement_accepted_at: nowIso,
            agreement_signature: cleanSig,
          })
          .eq("id", resident.id);
        if (updErr) {
          alert(`Could not save signature: ${updErr.message}`);
          setSubmitting(false);
          return;
        }
      }
    }

    // Keep local store in sync if on the same device
    OperationsStore.updateResident(resident.id, {
      agreementAccepted: true,
      agreementAcceptedAt: nowIso,
      agreementSignature: cleanSig,
    });

    setResident({
      ...resident,
      agreementAccepted: true,
      agreementAcceptedAt: nowIso,
      agreementSignature: cleanSig,
    });
    setSubmitting(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-6 text-sm">
        Loading rental agreement...
      </div>
    );
  }

  if (error || !resident) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
          <h1 className="text-lg font-bold">Agreement Not Found</h1>
          <p className="text-xs text-slate-400">{error}</p>
        </div>
      </div>
    );
  }

  const ruleLines = (branch?.houseRules?.trim() || DEFAULT_HOUSE_RULES)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-slate-950 py-8 px-4 print:bg-white print:p-0">
      <div className="printable-modal-card max-w-2xl mx-auto bg-white text-slate-900 rounded-3xl shadow-2xl p-6 sm:p-8 space-y-5">
        {/* Header */}
        <div className="border-b border-slate-200 pb-4 flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full mb-2">
              <ShieldCheck className="w-3.5 h-3.5" /> Official Digital Agreement
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              Amanuro Stays — Rental Agreement &amp; House Rules
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {branch?.name || "Amanuro Stays"} • {branch?.address || "Thiruvananthapuram, Kerala"} • Phone: {branch?.phone || "+91 6282830532"}
            </p>
          </div>
          {resident.agreementAccepted && (
            <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-300 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold shrink-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Verified</span>
            </div>
          )}
        </div>

        {/* Resident Summary */}
        <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-2xl p-4">
          <div><strong>Resident:</strong> {resident.name}</div>
          <div><strong>Phone:</strong> {resident.phone}</div>
          <div><strong>Room / Bed:</strong> {resident.roomNo} / {resident.bedNo}</div>
          <div><strong>Admission Date:</strong> {resident.admissionDate}</div>
          <div><strong>Monthly Rent:</strong> ₹{Number(resident.monthlyRent).toLocaleString("en-IN")}</div>
          <div><strong>Security Deposit:</strong> ₹{Number(resident.securityDeposit).toLocaleString("en-IN")}</div>
        </div>

        {/* Branch-Specific House Rules */}
        <div className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
            Key Terms &amp; House Rules ({branch?.locality || "Amanuro Stays"})
          </h2>
          <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
            {ruleLines.map((rule, idx) => (
              <li key={idx}>{rule}</li>
            ))}
          </ol>
        </div>

        {/* Signed Verified Banner OR Tenant Signing Form */}
        {resident.agreementAccepted ? (
          <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 text-xs sm:text-sm text-emerald-900 flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <div className="font-black text-emerald-800 text-sm sm:text-base">
                ✓ Digitally Signed &amp; Verified
              </div>
              <div className="mt-1">
                Signed by:{" "}
                <strong className="italic font-serif text-base">
                  {resident.agreementSignature || resident.name}
                </strong>
              </div>
              {resident.agreementAcceptedAt && (
                <div className="text-[11px] text-emerald-700 mt-0.5">
                  Verified Timestamp: {resident.agreementAcceptedAt.slice(0, 19).replace("T", " ")} UTC
                </div>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSign} className="print:hidden bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
            <label className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedCheckbox}
                onChange={(e) => setAcceptedCheckbox(e.target.checked)}
                className="mt-1 accent-emerald-600"
              />
              <span>
                I, <strong>{resident.name}</strong>, have read and agree to abide by the Rental Agreement and House Rules of{" "}
                <strong>{branch?.name || "Amanuro Stays"}</strong>.
              </span>
            </label>
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Digital Signature (Type Your Full Name) *
              </label>
              <input
                type="text"
                required
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                placeholder={`Type "${resident.name}"`}
                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? "Verifying & Saving..." : "Sign & Accept Agreement"}</span>
            </button>
          </form>
        )}

        {/* Print Footer */}
        <div className="print:hidden flex justify-end pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={() => window.print()}
            className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Download / Print PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TenantAgreementPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-6 text-sm">
          Loading rental agreement...
        </div>
      }
    >
      <AgreementSigningContent />
    </Suspense>
  );
}
