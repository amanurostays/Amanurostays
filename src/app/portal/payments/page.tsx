"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  CreditCard,
  Plus,
  Search,
  MessageCircle,
  Wallet,
  X,
  FileText,
  Send,
  Pencil,
  Trash2,
  Printer,
  CheckCircle2,
} from "lucide-react";
import PortalNav from "@/components/portal/PortalNav";
import {
  OperationsStore,
  PGBranch,
  RentPayment,
  Resident,
  PortalUser,
} from "@/lib/operations-store";
import { SYNC_EVENT } from "@/lib/supabase-sync";

function PaymentsContent() {
  const searchParams = useSearchParams();
  const preselectedResidentId = searchParams?.get("resident") || "";

  const [currentUser, setCurrentUser] = useState<PortalUser>(() =>
    OperationsStore.getCurrentUser()
  );
  const [selectedBranch, setSelectedBranch] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [branches, setBranches] = useState<PGBranch[]>([]);
  const [payments, setPayments] = useState<RentPayment[]>(() =>
    OperationsStore.getPayments("all")
  );
  const [residents, setResidents] = useState<Resident[]>(() =>
    OperationsStore.getResidents("all")
  );

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [receiptPayment, setReceiptPayment] = useState<RentPayment | null>(null);
  const [editingPayment, setEditingPayment] = useState<RentPayment | null>(null);

  // Submit lock to prevent duplicate rent collection entries
  const submittingRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reminder state
  const [upiId, setUpiId] = useState("");
  const [reminderResidentId, setReminderResidentId] = useState("");
  const [reminderTarget, setReminderTarget] = useState<"resident" | "guardian">("resident");
  const [reminderAmount, setReminderAmount] = useState(0);
  const [reminderMonth, setReminderMonth] = useState("December 2026");

  // New Payment Form
  const [formData, setFormData] = useState({
    residentId: preselectedResidentId,
    amount: 4500,
    paymentDate: "",
    monthFor: "December 2026",
    paymentMode: "UPI" as RentPayment["paymentMode"],
    transactionRef: "",
    notes: "",
  });

  // Optional simple pro-rata calculator state
  const [billingBasis, setBillingBasis] = useState<"full" | "prorata">("full");
  const [proRataDays, setProRataDays] = useState<number>(15);
  const [proRataBaseDays, setProRataBaseDays] = useState<number>(30);

  // Edit Payment Form
  const [editForm, setEditForm] = useState({
    amount: 0,
    paymentDate: "",
    monthFor: "",
    paymentMode: "UPI" as RentPayment["paymentMode"],
    transactionRef: "",
    notes: "",
  });

  useEffect(() => {
    const now = new Date();
    const label = now.toLocaleString("en-IN", { month: "long", year: "numeric" });
    setFormData((prev) => ({
      ...prev,
      paymentDate: prev.paymentDate || now.toISOString().slice(0, 10),
      monthFor: label,
    }));
    setReminderMonth(label);
    const savedUpi = localStorage.getItem("amanuro_upi_id");
    if (savedUpi) setUpiId(savedUpi);
  }, []);

  useEffect(() => {
    if (currentUser.role === "STAFF_CARETAKER" && currentUser.assignedBranchId) {
      setSelectedBranch(currentUser.assignedBranchId);
      loadData(currentUser.assignedBranchId);
    } else {
      loadData(selectedBranch);
    }
    const onSync = () => loadData(selectedBranch);
    window.addEventListener(SYNC_EVENT, onSync);
    return () => window.removeEventListener(SYNC_EVENT, onSync);
  }, [selectedBranch, currentUser]);

  const preselectHandledRef = useRef(false);
  useEffect(() => {
    if (preselectedResidentId && !preselectHandledRef.current && residents.length > 0) {
      const found = residents.find((r) => r.id === preselectedResidentId);
      if (found) {
        preselectHandledRef.current = true;
        setFormData((prev) => ({
          ...prev,
          residentId: found.id,
          amount: found.monthlyRent,
        }));
        setShowAddModal(true);
      }
    }
  }, [preselectedResidentId, residents]);

  const loadData = (branch: string) => {
    setBranches(OperationsStore.getBranches());
    setPayments(OperationsStore.getPayments(branch));
    setResidents(OperationsStore.getResidents(branch));
  };

  const handleBranchChange = (branchId: string) => {
    setSelectedBranch(branchId);
    loadData(branchId);
  };

  const handleUserChange = (user: PortalUser) => {
    setCurrentUser(user);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    const resident = residents.find((r) => r.id === formData.residentId);
    if (!resident) {
      alert("Please select a resident");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const created = OperationsStore.recordPayment({
        residentId: resident.id,
        residentName: resident.name,
        branchId: resident.branchId,
        amount: Number(formData.amount),
        paymentDate: formData.paymentDate || new Date().toISOString().slice(0, 10),
        monthFor: formData.monthFor,
        paymentMode: formData.paymentMode,
        transactionRef: formData.transactionRef.trim(),
        notes: formData.notes.trim(),
        recordedBy: currentUser.name,
      });

      setShowAddModal(false);
      setFormData((prev) => ({
        ...prev,
        transactionRef: "",
        notes: "",
      }));
      loadData(selectedBranch);
      setReceiptPayment(created);
    } finally {
      setTimeout(() => {
        submittingRef.current = false;
        setIsSubmitting(false);
      }, 400);
    }
  };

  const openEditPayment = (p: RentPayment) => {
    setEditingPayment(p);
    setEditForm({
      amount: Number(p.amount),
      paymentDate: p.paymentDate,
      monthFor: p.monthFor,
      paymentMode: p.paymentMode,
      transactionRef: p.transactionRef || "",
      notes: p.notes || "",
    });
  };

  const handleSaveEditPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayment) return;
    const updated = OperationsStore.updatePayment(editingPayment.id, {
      amount: Number(editForm.amount),
      paymentDate: editForm.paymentDate,
      monthFor: editForm.monthFor,
      paymentMode: editForm.paymentMode,
      transactionRef: editForm.transactionRef.trim(),
      notes: editForm.notes.trim(),
    });
    setEditingPayment(null);
    loadData(selectedBranch);
    if (receiptPayment && updated && receiptPayment.id === updated.id) {
      setReceiptPayment(updated);
    }
  };

  const handleDeletePayment = (p: RentPayment) => {
    if (!confirm(`Delete payment entry of ₹${p.amount.toLocaleString("en-IN")} for ${p.residentName} (${p.monthFor})?`)) {
      return;
    }
    OperationsStore.deletePayment(p.id);
    loadData(selectedBranch);
    if (receiptPayment?.id === p.id) setReceiptPayment(null);
  };

  const filteredPayments = payments.filter((p) => {
    const q = searchQuery.toLowerCase();
    return (
      p.residentName.toLowerCase().includes(q) ||
      p.monthFor.toLowerCase().includes(q) ||
      (p.transactionRef && p.transactionRef.toLowerCase().includes(q)) ||
      (p.notes && p.notes.toLowerCase().includes(q))
    );
  });

  const totalCollectedFiltered = filteredPayments.reduce(
    (sum, p) => sum + Number(p.amount),
    0
  );

  const getWhatsAppReceiptUrl = (payment: RentPayment) => {
    const resident = residents.find((r) => r.id === payment.residentId);
    const branchName =
      branches
        .find((b) => b.id === payment.branchId)
        ?.name.replace("Amanuro Stays - ", "") || payment.branchId;
    const phone = resident?.whatsapp || resident?.phone.replace(/\D/g, "") || "";
    const cleanPhone = phone.startsWith("91") ? phone : "91" + phone;

    const notesLine = payment.notes ? `\n• Notes: ${payment.notes}` : "";
    const msg = `*Amanuro Stays Rent Receipt*\n\nDear ${payment.residentName},\nWe have successfully received your payment of *₹${Number(payment.amount).toLocaleString("en-IN")}* for *${payment.monthFor}*.\n\n• Receipt No: ${payment.id}\n• PG Branch: ${branchName}\n• Date: ${payment.paymentDate}\n• Mode: ${payment.paymentMode}\n• Ref ID: ${payment.transactionRef || "N/A"}${notesLine}\n\nThank you for choosing Amanuro Stays!`;

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  };

  const getPaymentReminderUrl = () => {
    const r = residents.find((res) => res.id === reminderResidentId);
    if (!r) return "#";
    const targetPhone =
      reminderTarget === "guardian" && r.emergencyContactPhone
        ? r.emergencyContactPhone
        : r.whatsapp || r.phone;
    const digits = targetPhone.replace(/\D/g, "");
    const cleanPhone = digits.startsWith("91") ? digits : `91${digits}`;
    const branchName =
      branches
        .find((b) => b.id === r.branchId)
        ?.name.replace("Amanuro Stays - ", "") || r.branchId;
    const greeting =
      reminderTarget === "guardian"
        ? `Dear ${r.emergencyContactName || "Parent/Guardian"}`
        : `Dear ${r.name}`;
    const upiLine = upiId.trim() ? `\n\nUPI ID: *${upiId.trim()}*` : "";
    const msg = `*Amanuro Stays — Rent Payment Reminder*\n\n${greeting},\nThis is a friendly reminder that rent for *${r.name}* (${branchName}, Room ${r.roomNo}) for *${reminderMonth}* has a pending balance of *₹${reminderAmount.toLocaleString("en-IN")}*.${upiLine}\n\nPlease share the screenshot after payment. Thank you!`;
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col print:bg-white print:text-slate-900 print:min-h-0">
      <div className={receiptPayment ? "print:hidden" : ""}>
        <PortalNav
          selectedBranch={selectedBranch}
          onBranchChange={handleBranchChange}
          currentUser={currentUser}
          onUserChange={handleUserChange}
        />

        <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
                <CreditCard className="w-6 h-6 text-emerald-400" />
                <span>Rent &amp; Collection Ledger</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Live record of all collected rents, printable PDF receipts, edits, and payment reminders.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowReminderModal(true)}
                className="bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/30 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Share Dues Reminder</span>
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Record Rent Payment</span>
              </button>
            </div>
          </div>

          {/* Collection Summary & Filter */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-400 uppercase font-semibold">
                  Total Filtered
                </span>
                <div className="text-2xl font-extrabold text-white mt-1">
                  ₹{totalCollectedFiltered.toLocaleString("en-IN")}
                </div>
                <span className="text-[11px] text-emerald-400">
                  {filteredPayments.length} transactions in list
                </span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
            </div>

            <div className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center">
              <div className="relative w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Search payments by resident name, month, notes, or transaction ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          </div>

          {/* Payments Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[11px]">
                    <th className="py-3.5 px-4 font-semibold">Resident</th>
                    <th className="py-3.5 px-4 font-semibold">PG Location</th>
                    <th className="py-3.5 px-4 font-semibold">Cycle / Month</th>
                    <th className="py-3.5 px-4 font-semibold">Amount</th>
                    <th className="py-3.5 px-4 font-semibold">Mode &amp; Ref</th>
                    <th className="py-3.5 px-4 font-semibold">Date</th>
                    <th className="py-3.5 px-4 font-semibold text-right">
                      Receipt &amp; Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredPayments.map((p) => {
                    const branchObj = branches.find((b) => b.id === p.branchId);
                    const branchLabel =
                      branchObj?.name.replace("Amanuro Stays - ", "") || p.branchId;

                    return (
                      <tr key={p.id} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-white">{p.residentName}</div>
                          {p.notes && (
                            <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
                              {p.notes}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-300">{branchLabel}</td>
                        <td className="py-3 px-4 font-medium text-amber-300">
                          {p.monthFor}
                        </td>
                        <td className="py-3 px-4 font-bold text-emerald-400 text-sm">
                          <div>₹{Number(p.amount).toLocaleString("en-IN")}</div>
                          {p.isPartial && Number(p.balanceRemaining || 0) > 0 && (
                            <span className="text-[10px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.5 rounded-full inline-block mt-0.5">
                              Partial • ₹{Number(p.balanceRemaining).toLocaleString("en-IN")} due
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-300">
                          <span className="font-medium bg-slate-800 px-2 py-0.5 rounded text-[11px] mr-1.5">
                            {p.paymentMode}
                          </span>
                          {p.transactionRef && (
                            <span className="text-[11px] font-medium tracking-wide text-slate-400">
                              {p.transactionRef}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-300 font-medium tabular-nums">
                          {p.paymentDate}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setReceiptPayment(p)}
                              className="inline-flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer"
                              title="View / Download PDF Receipt"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </button>
                            <button
                              onClick={() => openEditPayment(p)}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition cursor-pointer"
                              title="Edit receipt / notes"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <a
                              href={getWhatsAppReceiptUrl(p)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-500/20 transition"
                              title="Send receipt message on WhatsApp"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                            <button
                              onClick={() => handleDeletePayment(p)}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/70 text-slate-400 hover:text-rose-400 border border-slate-700 transition cursor-pointer"
                              title="Delete duplicate / wrong payment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredPayments.length === 0 && (
              <div className="p-12 text-center text-slate-500 text-xs">
                {payments.length === 0
                  ? "No rent payments recorded yet. Click 'Record Rent Payment' above to record rent collections."
                  : "No payments found matching the current search."}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Record Payment Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setShowAddModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-400" />
              <span>Record Rent Collection</span>
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Enter payment received from resident. Opens the printable PDF receipt right after saving.
            </p>

            <form onSubmit={handleRecordPayment} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Select Resident *
                </label>
                <select
                  required
                  value={formData.residentId}
                  onChange={(e) => {
                    const r = residents.find((res) => res.id === e.target.value);
                    setFormData({
                      ...formData,
                      residentId: e.target.value,
                      amount: r ? r.monthlyRent : formData.amount,
                    });
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="">-- Choose Resident --</option>
                  {residents.map((r) => {
                    const branchShort = branches
                      .find((b) => b.id === r.branchId)
                      ?.name.replace("Amanuro Stays - ", "");
                    return (
                      <option key={r.id} value={r.id}>
                        {r.name} (Room {r.roomNo} • {branchShort}) - ₹{r.monthlyRent}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Amount Paid (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={formData.amount}
                    onChange={(e) =>
                      setFormData({ ...formData, amount: Number(e.target.value) })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.paymentDate}
                    onChange={(e) =>
                      setFormData({ ...formData, paymentDate: e.target.value })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    For Month Cycle *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.monthFor}
                    onChange={(e) =>
                      setFormData({ ...formData, monthFor: e.target.value })
                    }
                    placeholder="December 2026"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Payment Mode *
                  </label>
                  <select
                    value={formData.paymentMode}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        paymentMode: e.target.value as RentPayment["paymentMode"],
                      })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                    <option value="Cash">Cash (Received at Office)</option>
                    <option value="Bank Transfer">Bank Transfer / NEFT</option>
                  </select>
                </div>
              </div>

              {/* Duplicate Collection Warning / Balance Banner */}
              {formData.residentId && formData.monthFor.trim() && (() => {
                const status = OperationsStore.getPendingBalanceForMonth(
                  formData.residentId,
                  formData.monthFor.trim()
                );
                if (status.paidAmount <= 0) return null;
                const isFullyPaid = status.balanceRemaining <= 0;
                return (
                  <div
                    className={`rounded-xl p-3 border text-xs leading-relaxed ${
                      isFullyPaid
                        ? "bg-rose-500/15 border-rose-500/40 text-rose-200"
                        : "bg-amber-500/15 border-amber-500/40 text-amber-200"
                    }`}
                  >
                    {isFullyPaid ? (
                      <>
                        <strong className="text-rose-300 block">
                          ⚠ Already Recorded for {formData.monthFor}
                        </strong>
                        <span>
                          ₹{status.paidAmount.toLocaleString("en-IN")} of ₹
                          {status.monthlyRent.toLocaleString("en-IN")} is already recorded for this month. Please verify before saving to avoid a duplicate entry.
                        </span>
                      </>
                    ) : (
                      <>
                        <strong className="text-amber-300 block">
                          ℹ Partial Payment Already Recorded
                        </strong>
                        <span>
                          ₹{status.paidAmount.toLocaleString("en-IN")} paid so far •{" "}
                          <strong>₹{status.balanceRemaining.toLocaleString("en-IN")}</strong> balance remaining for {formData.monthFor}.
                        </span>
                      </>
                    )}
                  </div>
                );
              })()}

              {/* Simple Optional Pro-Rata / Short-Stay Calculator */}
              {formData.residentId && (() => {
                const r = residents.find((res) => res.id === formData.residentId);
                if (!r) return null;
                const applyProRata = (days: number, baseDays: number) => {
                  const safeBase = Math.max(1, baseDays || 30);
                  const safeDays = Math.max(1, days || 1);
                  const calc = Math.round((Number(r.monthlyRent) / safeBase) * safeDays);
                  setFormData((prev) => ({
                    ...prev,
                    amount: calc,
                    notes: `Pro-rated rent for ${safeDays}/${safeBase} days (Monthly rent ₹${Number(r.monthlyRent).toLocaleString("en-IN")})`,
                  }));
                };
                return (
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-300">Stay Duration</span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setBillingBasis("full");
                            setFormData((prev) => ({
                              ...prev,
                              amount: r.monthlyRent,
                              notes: "",
                            }));
                          }}
                          className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                            billingBasis === "full"
                              ? "bg-emerald-500 text-slate-950"
                              : "bg-slate-900 text-slate-400 border border-slate-800"
                          }`}
                        >
                          Full Month
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBillingBasis("prorata");
                            applyProRata(proRataDays, proRataBaseDays);
                          }}
                          className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                            billingBasis === "prorata"
                              ? "bg-amber-500 text-slate-950"
                              : "bg-slate-900 text-slate-400 border border-slate-800"
                          }`}
                        >
                          Partial / Days
                        </button>
                      </div>
                    </div>
                    {billingBasis === "prorata" && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">
                            Days Stayed
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={31}
                            value={proRataDays}
                            onChange={(e) => {
                              const d = Number(e.target.value);
                              setProRataDays(d);
                              applyProRata(d, proRataBaseDays);
                            }}
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">
                            Out of (Days)
                          </label>
                          <input
                            type="number"
                            min={28}
                            max={31}
                            value={proRataBaseDays}
                            onChange={(e) => {
                              const b = Number(e.target.value);
                              setProRataBaseDays(b);
                              applyProRata(proRataDays, b);
                            }}
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  UPI / Bank Reference Number
                </label>
                <input
                  type="text"
                  value={formData.transactionRef}
                  onChange={(e) =>
                    setFormData({ ...formData, transactionRef: e.target.value })
                  }
                  placeholder="e.g. UPI-982341908 or GPay Txn ID"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Additional Notes (Shown on PDF Receipt)
                </label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="e.g. Includes electricity charge / partial payment..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-xs sm:text-sm shadow-lg shadow-emerald-500/20 transition cursor-pointer"
                >
                  {isSubmitting ? "Saving..." : "Confirm & Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Receipt Modal */}
      {editingPayment && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative space-y-4">
            <button
              onClick={() => setEditingPayment(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Pencil className="w-4 h-4 text-amber-400" />
                <span>Edit Rent Receipt</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {editingPayment.residentName} • Receipt #{editingPayment.id}
              </p>
            </div>
            <form onSubmit={handleSaveEditPayment} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 font-semibold block mb-1">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editForm.amount}
                    onChange={(e) =>
                      setEditForm({ ...editForm, amount: Number(e.target.value) })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 font-semibold block mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={editForm.paymentDate}
                    onChange={(e) =>
                      setEditForm({ ...editForm, paymentDate: e.target.value })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 font-semibold block mb-1">
                    For Month
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.monthFor}
                    onChange={(e) =>
                      setEditForm({ ...editForm, monthFor: e.target.value })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 font-semibold block mb-1">
                    Mode
                  </label>
                  <select
                    value={editForm.paymentMode}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        paymentMode: e.target.value as RentPayment["paymentMode"],
                      })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-300 font-semibold block mb-1">
                  Reference ID
                </label>
                <input
                  type="text"
                  value={editForm.transactionRef}
                  onChange={(e) =>
                    setEditForm({ ...editForm, transactionRef: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-300 font-semibold block mb-1">
                  Additional Notes / Remarks
                </label>
                <textarea
                  rows={3}
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  placeholder="Any remarks shown on the PDF receipt..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPayment(null)}
                  className="px-4 py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-5 py-2 rounded-xl text-xs sm:text-sm cursor-pointer"
                >
                  Save Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Common-Template PDF Rent Receipt Modal */}
      {receiptPayment && (() => {
        const res = residents.find((r) => r.id === receiptPayment.residentId);
        const branch = branches.find((b) => b.id === receiptPayment.branchId);
        return (
          <div className="printable-modal-backdrop fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="printable-modal-card bg-white text-slate-900 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl relative space-y-5">
              <button
                onClick={() => setReceiptPayment(null)}
                className="print:hidden absolute top-5 right-5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Header */}
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4 gap-3">
                <div>
                  <h2 className="text-2xl font-black tracking-tight text-slate-900">
                    AMANURO STAYS
                  </h2>
                  <p className="text-xs text-slate-600 font-medium mt-0.5">
                    {branch?.name || "Amanuro Stays PG"}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {branch?.address || "Thiruvananthapuram, Kerala"} • Phone:{" "}
                    {branch?.phone || "+91 6282830532"}
                  </p>
                </div>
                <div className="text-right">
                  <div className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-300 text-emerald-700 px-3 py-1 rounded-full text-[11px] font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> PAID RECEIPT
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1.5 font-mono">
                    No: {receiptPayment.id}
                  </div>
                  <div className="text-[11px] text-slate-600 font-semibold">
                    Date: {receiptPayment.paymentDate}
                  </div>
                </div>
              </div>

              {/* Resident & Stay Info */}
              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-2xl p-4">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold block">
                    Received From
                  </span>
                  <span className="font-bold text-slate-900 text-sm">
                    {receiptPayment.residentName}
                  </span>
                  {res?.phone && (
                    <span className="block text-[11px] text-slate-600">{res.phone}</span>
                  )}
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold block">
                    Room &amp; Bed
                  </span>
                  <span className="font-bold text-slate-900 text-sm">
                    {res ? `Room ${res.roomNo} • ${res.bedNo}` : "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold block">
                    Payment Cycle / Month
                  </span>
                  <span className="font-bold text-slate-900">
                    {receiptPayment.monthFor}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold block">
                    Payment Mode &amp; Ref
                  </span>
                  <span className="font-bold text-slate-900">
                    {receiptPayment.paymentMode}
                    {receiptPayment.transactionRef ? ` • ${receiptPayment.transactionRef}` : ""}
                  </span>
                </div>
              </div>

              {/* Amount Breakdown Table */}
              <table className="w-full text-xs border border-slate-200 rounded-xl overflow-hidden">
                <thead>
                  <tr className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 px-4 text-left">Description</th>
                    <th className="py-2.5 px-4 text-right">Amount (INR)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="py-3 px-4 font-semibold text-slate-800">
                      Monthly Accommodation Rent — {receiptPayment.monthFor}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900">
                      ₹{Number(receiptPayment.amount).toLocaleString("en-IN")}.00
                    </td>
                  </tr>
                  {receiptPayment.isPartial && Number(receiptPayment.balanceRemaining || 0) > 0 && (
                    <tr className="bg-amber-50">
                      <td className="py-2.5 px-4 text-amber-800 font-semibold">
                        Remaining Balance Due for {receiptPayment.monthFor}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-amber-800">
                        ₹{Number(receiptPayment.balanceRemaining).toLocaleString("en-IN")}.00
                      </td>
                    </tr>
                  )}
                  <tr className="bg-slate-100">
                    <td className="py-3 px-4 font-black text-slate-900 text-sm">
                      Total Amount Received
                    </td>
                    <td className="py-3 px-4 text-right font-black text-emerald-700 text-base">
                      ₹{Number(receiptPayment.amount).toLocaleString("en-IN")}.00
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Optional Notes */}
              {receiptPayment.notes && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700">
                  <strong className="text-slate-900">Notes / Remarks:</strong>{" "}
                  {receiptPayment.notes}
                </div>
              )}

              {/* Footer Sign-off */}
              <div className="flex items-end justify-between pt-6 border-t border-slate-200 text-[11px] text-slate-500">
                <div>
                  <p>This is a computer-generated rent receipt from Amanuro Stays.</p>
                  <p className="mt-0.5">
                    Recorded by: <strong>{receiptPayment.recordedBy || "Management"}</strong>
                  </p>
                </div>
                <div className="text-right">
                  <div className="border-t border-slate-400 w-36 mb-1" />
                  <p className="font-bold text-slate-800">Authorized Signatory</p>
                  <p>Amanuro Stays</p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="print:hidden flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => openEditPayment(receiptPayment)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold px-3.5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit / Add Notes
                </button>
                <a
                  href={getWhatsAppReceiptUrl(receiptPayment)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-3.5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Send WhatsApp Text
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Download / Print PDF
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Share Payment Reminder Modal */}
      {showReminderModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative space-y-4">
            <button
              onClick={() => setShowReminderModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Send className="w-5 h-5 text-amber-400" />
                <span>Share Payment Reminder</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Sends a clean WhatsApp reminder with the pending balance and your real UPI ID.
              </p>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-300 font-semibold block mb-1">
                  Select Resident
                </label>
                <select
                  value={reminderResidentId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setReminderResidentId(id);
                    const bal = OperationsStore.getPendingBalanceForMonth(
                      id,
                      reminderMonth
                    );
                    setReminderAmount(bal.balanceRemaining);
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="">-- Choose Resident --</option>
                  {residents
                    .filter((r) => r.status !== "Checked Out")
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} (Room {r.roomNo} • Rent ₹{r.monthlyRent})
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 font-semibold block mb-1">
                    For Month
                  </label>
                  <input
                    type="text"
                    value={reminderMonth}
                    onChange={(e) => setReminderMonth(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 font-semibold block mb-1">
                    Due Amount (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={reminderAmount}
                    onChange={(e) => setReminderAmount(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-300 font-semibold block mb-1">
                  Send To
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setReminderTarget("resident")}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      reminderTarget === "resident"
                        ? "bg-amber-500 text-slate-950 border-amber-400"
                        : "bg-slate-950 text-slate-400 border-slate-800"
                    }`}
                  >
                    Resident
                  </button>
                  <button
                    type="button"
                    onClick={() => setReminderTarget("guardian")}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      reminderTarget === "guardian"
                        ? "bg-amber-500 text-slate-950 border-amber-400"
                        : "bg-slate-950 text-slate-400 border-slate-800"
                    }`}
                  >
                    Guardian / Emergency
                  </button>
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-300 font-semibold block mb-1">
                  Your Real UPI ID (saved automatically)
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => {
                    setUpiId(e.target.value);
                    localStorage.setItem("amanuro_upi_id", e.target.value);
                  }}
                  placeholder="e.g. yourname@okaxis"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <a
                href={getPaymentReminderUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition ${
                  reminderResidentId && reminderAmount > 0
                    ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                    : "bg-slate-800 text-slate-500 pointer-events-none"
                }`}
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send WhatsApp Reminder</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PaymentsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-slate-500 text-sm">
          Loading payments...
        </div>
      }
    >
      <PaymentsContent />
    </Suspense>
  );
}
