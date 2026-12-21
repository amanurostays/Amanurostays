"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  User,
  Camera,
  ArrowRight,
  ShieldCheck,
  MessageCircle,
  AlertCircle,
} from "lucide-react";
import {
  OperationsStore,
  PGBranch,
  DEFAULT_HOUSE_RULES,
} from "@/lib/operations-store";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { objToCamel, objToSnake } from "@/lib/supabase-sync";

function compressImageToDataUrl(file: File, maxWidth = 1200, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => resolve(String(reader.result || ""));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function JoinPageContent() {
  const searchParams = useSearchParams();
  const preselectedBranch = searchParams?.get("branch") || "";

  const [branches, setBranches] = useState<PGBranch[]>([]);
  const [submittedAppId, setSubmittedAppId] = useState<string | null>(null);
  const [idPreview, setIdPreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>("");
  const [photoProcessing, setPhotoProcessing] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    whatsapp: "",
    branchId: "",
    permanentAddress: "",
    workplaceOrCollege: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    bloodGroup: "O+",
    idType: "Aadhaar Card" as "Aadhaar Card" | "Driving License" | "Passport" | "Voter ID",
    idNumber: "",
    idPhotoUrl: "",
    plannedMoveInDate: "",
    notes: "",
    rulesAccepted: false,
    signatureName: "",
  });

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    setFormData((prev) => ({
      ...prev,
      plannedMoveInDate: prev.plannedMoveInDate || today,
    }));

    let active = true;
    async function loadBranches() {
      let list: PGBranch[] = OperationsStore.getBranches();
      if (isSupabaseConfigured()) {
        const sb = getSupabaseClient();
        if (sb) {
          const { data, error } = await sb.from("pg_branches").select("*");
          if (!error && Array.isArray(data) && data.length > 0) {
            list = data.map((row) => objToCamel<PGBranch>(row as Record<string, unknown>));
          }
        }
      }
      if (!active) return;
      setBranches(list);
      const matched =
        preselectedBranch && list.some((b) => b.id === preselectedBranch)
          ? preselectedBranch
          : list[0]?.id || "palayam-hub";
      setFormData((prev) => ({ ...prev, branchId: prev.branchId || matched }));
    }
    void loadBranches();
    return () => {
      active = false;
    };
  }, [preselectedBranch]);

  const handleImageCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubmitError("");
    setPhotoProcessing(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setIdPreview(compressed);
      setFormData((prev) => ({ ...prev, idPhotoUrl: compressed }));
    } catch {
      setSubmitError("Could not process the selected image. Please try another photo.");
    } finally {
      setPhotoProcessing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError("");

    if (!formData.branchId) {
      setSubmitError("Please select your PG branch.");
      return;
    }
    if (!formData.name.trim() || !formData.phone.trim() || !formData.idNumber.trim()) {
      setSubmitError("Please enter your Full Name, Phone Number, and ID Number.");
      return;
    }
    if (!formData.rulesAccepted || !formData.signatureName.trim()) {
      setSubmitError("Please tick the house rules checkbox and type your full name as your digital signature.");
      return;
    }

    setIsSubmitting(true);
    const appId = `APP-${Math.floor(1000 + Math.random() * 9000)}`;
    const submittedAt = new Date().toISOString().slice(0, 19).replace("T", " ");
    const cleanPhone = formData.phone.trim();
    const cleanWa = (formData.whatsapp.trim() || cleanPhone).replace(/\D/g, "");

    const payload = {
      id: appId,
      branchId: formData.branchId,
      name: formData.name.trim(),
      phone: cleanPhone,
      whatsapp: cleanWa,
      permanentAddress: formData.permanentAddress.trim(),
      workplaceOrCollege: formData.workplaceOrCollege.trim(),
      emergencyContactName: formData.emergencyContactName.trim(),
      emergencyContactPhone: formData.emergencyContactPhone.trim(),
      bloodGroup: formData.bloodGroup,
      idType: formData.idType,
      idNumber: formData.idNumber.trim().toUpperCase(),
      idPhotoUrl: formData.idPhotoUrl,
      roomPreference: "Assigned at office",
      plannedMoveInDate: formData.plannedMoveInDate || new Date().toISOString().slice(0, 10),
      status: "Pending Review" as const,
      submittedAt,
      rulesAccepted: true,
      rulesAcceptedAt: new Date().toISOString(),
      signatureName: formData.signatureName.trim(),
      notes: formData.notes.trim(),
    };

    try {
      // Save directly to Supabase and WAIT for confirmation
      if (isSupabaseConfigured()) {
        const sb = getSupabaseClient();
        if (sb) {
          const { error } = await sb
            .from("onboarding_applications")
            .upsert(objToSnake(payload), { onConflict: "id" });
          if (error) {
            setSubmitError(`Could not submit your form: ${error.message}. Please try again or contact management.`);
            setIsSubmitting(false);
            return;
          }
        }
      }

      // Mirror in localStorage so same-device admins see it immediately too
      try {
        const existing = JSON.parse(localStorage.getItem("amanuro_onboarding") || "[]");
        const next = [payload, ...(Array.isArray(existing) ? existing : [])];
        localStorage.setItem("amanuro_onboarding", JSON.stringify(next));
      } catch {
        // ignore storage quota errors on mobile
      }

      setSubmittedAppId(appId);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? `Submission failed: ${err.message}`
          : "Network error while submitting. Please check your connection and try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedBranchObj = branches.find((b) => b.id === formData.branchId);
  const selectedBranchName = selectedBranchObj?.name || "Amanuro Stays";
  const branchPhone = selectedBranchObj?.phone || "+91 6282830532";
  const houseRuleLines = (selectedBranchObj?.houseRules?.trim() || DEFAULT_HOUSE_RULES)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const getWhatsAppMessageUrl = () => {
    const msg = encodeURIComponent(
      `Hi Amanuro Stays, I have submitted my admission details for ${selectedBranchName}!\n\nReference ID: ${submittedAppId}\nName: ${formData.name}\nPhone: ${formData.phone}\n\nPlease verify my details and complete room allocation.`
    );
    const cleanPhone = branchPhone.replace(/\D/g, "");
    return `https://wa.me/${cleanPhone}?text=${msg}`;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4 sm:px-6 antialiased selection:bg-amber-500/20 selection:text-amber-300">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Amanuro Stays • Tenant Check-In Form</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            Submit Your Personal Details
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto">
            Please fill in your personal, emergency contact, and ID verification details below. Room number, rent, and bed allocation will be completed by our office at check-in.
          </p>
        </div>

        {submittedAppId ? (
          /* Success Screen */
          <div className="bg-slate-900 border border-emerald-500/30 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-5">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                Details Submitted Successfully!
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Thank you, <strong className="text-white">{formData.name}</strong>. Our office will verify your ID and assign your room &amp; bed during check-in.
              </p>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 text-left space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Reference ID</span>
                <span className="font-mono font-bold text-amber-400">{submittedAppId}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">PG Branch</span>
                <span className="font-medium text-slate-200">{selectedBranchName}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Signed By</span>
                <span className="font-medium text-emerald-400">
                  ✓ {formData.signatureName}
                </span>
              </div>
            </div>

            <div className="pt-2 space-y-3">
              <a
                href={getWhatsAppMessageUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3.5 px-6 rounded-2xl text-sm shadow-xl shadow-emerald-600/20 transition"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Notify Caretaker on WhatsApp</span>
              </a>

              <Link
                href="/"
                className="block text-xs text-slate-400 hover:text-white transition font-medium"
              >
                ← Return to Amanuro Stays Homepage
              </Link>
            </div>
          </div>
        ) : (
          /* Tenant-Only Form */
          <form
            onSubmit={handleSubmit}
            className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-7 shadow-2xl space-y-6"
          >
            {/* Step 1: Personal Details */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider pb-1 border-b border-slate-800">
                <User className="w-4 h-4" />
                <span>1. Your Personal Details</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Full Legal Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="As shown on your ID card"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Phone / Calling Number *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. 9876543210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    WhatsApp Number (for receipts)
                  </label>
                  <input
                    type="tel"
                    placeholder="Leave blank if same as phone"
                    value={formData.whatsapp}
                    onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Company / College Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UST, Infosys, Govt College"
                    value={formData.workplaceOrCollege}
                    onChange={(e) => setFormData({ ...formData, workplaceOrCollege: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Blood Group
                  </label>
                  <select
                    value={formData.bloodGroup}
                    onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="A+">A+</option>
                    <option value="A-">A-</option>
                    <option value="B+">B+</option>
                    <option value="B-">B-</option>
                    <option value="O+">O+</option>
                    <option value="O-">O-</option>
                    <option value="AB+">AB+</option>
                    <option value="AB-">AB-</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Permanent Home Address *
                  </label>
                  <textarea
                    rows={2}
                    required
                    placeholder="House name, street, district, state & PIN code"
                    value={formData.permanentAddress}
                    onChange={(e) => setFormData({ ...formData, permanentAddress: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Parent / Emergency Contact Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Father, mother, or guardian name"
                    value={formData.emergencyContactName}
                    onChange={(e) => setFormData({ ...formData, emergencyContactName: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Emergency Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="Parent / Guardian mobile"
                    value={formData.emergencyContactPhone}
                    onChange={(e) => setFormData({ ...formData, emergencyContactPhone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    PG Branch Joining *
                  </label>
                  <div className="relative flex items-center">
                    <Building2 className="w-4 h-4 text-amber-400 absolute left-3.5 pointer-events-none" />
                    <select
                      value={formData.branchId}
                      onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.locality})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 2: Government ID Verification */}
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-amber-400 uppercase tracking-wider pb-1 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>2. Government ID Verification</span>
                </div>
                <span className="text-[10px] text-slate-500 font-normal lowercase">
                  Required by Kerala Police
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    ID Document Type *
                  </label>
                  <select
                    value={formData.idType}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        idType: e.target.value as typeof formData.idType,
                      })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="Aadhaar Card">Aadhaar Card</option>
                    <option value="Driving License">Driving License</option>
                    <option value="Passport">Passport</option>
                    <option value="Voter ID">Voter ID Card</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    ID Card Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 12-digit Aadhaar / DL No"
                    value={formData.idNumber}
                    onChange={(e) => setFormData({ ...formData, idNumber: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400 uppercase tracking-wider"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Snap or Upload Photo of ID Card (Front)
                  </label>

                  <div className="border-2 border-dashed border-slate-800 hover:border-amber-500/50 rounded-2xl p-4 text-center transition bg-slate-950/50">
                    {photoProcessing ? (
                      <p className="text-xs text-amber-300 py-4">Optimizing photo for upload...</p>
                    ) : idPreview ? (
                      <div className="space-y-3">
                        <div className="relative w-full max-w-xs h-40 mx-auto rounded-xl overflow-hidden border border-slate-700 shadow-md">
                          <img src={idPreview} alt="ID Card Preview" className="w-full h-full object-cover" />
                        </div>
                        <label className="inline-block cursor-pointer bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium transition">
                          <span>Retake / Change Photo</span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={handleImageCapture}
                            className="hidden"
                          />
                        </label>
                      </div>
                    ) : (
                      <div className="space-y-2 py-2">
                        <div className="w-12 h-12 rounded-xl bg-slate-800 text-amber-400 flex items-center justify-center mx-auto">
                          <Camera className="w-6 h-6" />
                        </div>
                        <p className="text-xs text-slate-300 font-semibold">
                          Take a photo with your mobile camera or upload from gallery
                        </p>
                        <label className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer shadow-md transition">
                          <Camera className="w-4 h-4" />
                          <span>Snap / Upload ID Card</span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={handleImageCapture}
                            className="hidden"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Step 3: House Rules & Digital Signature */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                3. House Rules &amp; Digital Signature
              </div>
              <ol className="text-[11px] text-slate-400 list-decimal list-inside space-y-1 leading-relaxed">
                {houseRuleLines.map((rule, idx) => (
                  <li key={idx}>{rule}</li>
                ))}
              </ol>
              <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={formData.rulesAccepted}
                  onChange={(e) => setFormData({ ...formData, rulesAccepted: e.target.checked })}
                  className="mt-0.5 accent-amber-500"
                />
                <span>
                  I have read and agree to the house rules of{" "}
                  <strong>{selectedBranchName}</strong>.
                </span>
              </label>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Digital Signature (Type Full Name) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Type your full name to sign"
                  value={formData.signatureName}
                  onChange={(e) => setFormData({ ...formData, signatureName: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            {/* Error Banner */}
            {submitError && (
              <div className="bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl p-3 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Submit Button */}
            <div className="pt-1">
              <button
                type="submit"
                disabled={isSubmitting || photoProcessing}
                className="w-full bg-gradient-to-r from-amber-500 via-amber-600 to-yellow-500 hover:from-amber-400 hover:to-amber-500 disabled:opacity-60 text-slate-950 font-extrabold py-3.5 px-6 rounded-2xl text-sm sm:text-base shadow-xl shadow-amber-500/20 transition cursor-pointer flex items-center justify-center gap-2"
              >
                <span>{isSubmitting ? "Submitting..." : "Submit My Details"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-[11px] text-center text-slate-500 mt-2">
                Room number, bed allocation, and rent details will be completed by the office upon admission.
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function JoinPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center text-xs">
          Loading admission form...
        </div>
      }
    >
      <JoinPageContent />
    </Suspense>
  );
}
