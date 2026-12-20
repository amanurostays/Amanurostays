"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Users,
  Search,
  Plus,
  Phone,
  MessageCircle,
  CreditCard,
  Building2,
  Calendar,
  X,
  CheckCircle,
  AlertCircle,
  Download,
  Trash2,
  ShieldCheck,
  Printer,
  Camera,
  LogOut,
  Calculator,
  ArrowRight,
  FileText,
  AlertTriangle,
  Clock,
  Upload,
  ArrowLeftRight,
  PauseCircle,
  PlayCircle,
  ScrollText,
  Pencil,
  Copy,
  CheckCircle2,
} from "lucide-react";
import PortalNav from "@/components/portal/PortalNav";
import {
  OperationsStore,
  PGBranch,
  Resident,
  PortalUser,
  DEFAULT_HOUSE_RULES,
} from "@/lib/operations-store";
import { SYNC_EVENT } from "@/lib/supabase-sync";

export default function ResidentsDirectoryPage() {
  const [currentUser, setCurrentUser] = useState<PortalUser>(() => OperationsStore.getCurrentUser());
  const [selectedBranch, setSelectedBranch] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [branches, setBranches] = useState<PGBranch[]>([]);
  const [residents, setResidents] = useState<Resident[]>(() => OperationsStore.getResidents("all"));
  const [showAddModal, setShowAddModal] = useState(false);

  // Feature Modals
  const [policeModalResident, setPoliceModalResident] = useState<Resident | null>(null);
  const [noticeModalResident, setNoticeModalResident] = useState<Resident | null>(null);
  const [settlementResident, setSettlementResident] = useState<Resident | null>(null);
  const [photoViewerUrl, setPhotoViewerUrl] = useState<string | null>(null);
  const [upcomingVacancies, setUpcomingVacancies] = useState<ReturnType<typeof OperationsStore.getUpcomingVacancies>>([]);

  // New Roomindo Feature Modals
  const [showImportModal, setShowImportModal] = useState(false);
  const [importCsvText, setImportCsvText] = useState("");
  const [importResult, setImportResult] = useState<{ imported: number; skipped: number; errors: string[] } | null>(null);

  const [transferResident, setTransferResident] = useState<Resident | null>(null);
  const [transferForm, setTransferForm] = useState({
    toBranchId: "palayam-hub",
    toRoom: "",
    toBed: "Bed A",
    notes: "",
  });

  const [agreementResident, setAgreementResident] = useState<Resident | null>(null);
  const [agreementSignature, setAgreementSignature] = useState("");
  const [editingAgreementRules, setEditingAgreementRules] = useState(false);
  const [agreementRulesDraft, setAgreementRulesDraft] = useState("");
  const [copiedSignLink, setCopiedSignLink] = useState(false);

  // Edit Resident Modal
  const [editingResident, setEditingResident] = useState<Resident | null>(null);
  const [currentMonthLabel, setCurrentMonthLabel] = useState("");
  const [editForm, setEditForm] = useState({
    name: "",
    phone: "",
    whatsapp: "",
    branchId: "palayam-hub",
    roomNo: "",
    bedNo: "Bed A",
    admissionDate: "",
    monthlyRent: 6500,
    securityDeposit: 5000,
    advancePaid: 0,
    idType: "Aadhaar Card",
    idNumber: "",
    idProofUrl: "",
    permanentAddress: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    workplaceOrCollege: "",
    bloodGroup: "O+",
    notes: "",
  });

  // Notice Form State
  const [noticeFormDate, setNoticeFormDate] = useState("");

  // Settlement Form State
  const [settlementForm, setSettlementForm] = useState({
    pendingRentDeduction: 0,
    maintenanceDeduction: 0,
    paymentMode: "UPI" as "UPI" | "Cash" | "Bank Transfer",
    notes: "Security deposit refunded via GPay after room inspection.",
  });

  // New Resident Form State
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    whatsapp: "",
    branchId: "palayam-hub",
    roomNo: "",
    bedNo: "Bed A",
    admissionDate: "",
    monthlyRent: 6500,
    securityDeposit: 5000,
    advancePaid: 5000,
    status: "Active" as const,
    idType: "Aadhaar Card",
    idNumber: "",
    idProofUrl: "",
    permanentAddress: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    workplaceOrCollege: "",
    bloodGroup: "O+",
    notes: "",
  });

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      admissionDate: prev.admissionDate || new Date().toISOString().slice(0, 10),
    }));
    const d = new Date();
    setCurrentMonthLabel(d.toLocaleString("en-IN", { month: "long", year: "numeric" }));
    d.setDate(d.getDate() + 30);
    setNoticeFormDate(d.toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    setBranches(OperationsStore.getBranches());
    if (currentUser.role === "STAFF_CARETAKER" && currentUser.assignedBranchId) {
      setSelectedBranch(currentUser.assignedBranchId);
      loadResidents(currentUser.assignedBranchId);
    } else {
      loadResidents(selectedBranch);
    }
    const onSync = () => loadResidents(selectedBranch);
    window.addEventListener(SYNC_EVENT, onSync);
    return () => window.removeEventListener(SYNC_EVENT, onSync);
  }, [selectedBranch, currentUser]);

  const loadResidents = (branch: string) => {
    setResidents(OperationsStore.getResidents(branch));
    setUpcomingVacancies(OperationsStore.getUpcomingVacancies());
  };

  const handleBranchChange = (branchId: string) => {
    setSelectedBranch(branchId);
    loadResidents(branchId);
  };

  const handleUserChange = (user: PortalUser) => {
    setCurrentUser(user);
  };

  // Image Upload or Camera Capture
  const handleImageCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setFormData((prev) => ({ ...prev, idProofUrl: base64 }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateResident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.phone || !formData.roomNo) {
      alert("Please fill in Name, Phone, and Room Number.");
      return;
    }

    const cleanWhatsapp = formData.whatsapp
      ? formData.whatsapp.replace(/\D/g, "")
      : formData.phone.replace(/\D/g, "");

    OperationsStore.addResident({
      name: formData.name,
      phone: formData.phone,
      whatsapp: cleanWhatsapp.startsWith("91") ? cleanWhatsapp : "91" + cleanWhatsapp,
      branchId: formData.branchId,
      roomNo: formData.roomNo,
      bedNo: formData.bedNo || "Bed A",
      admissionDate: formData.admissionDate || new Date().toISOString().slice(0, 10),
      monthlyRent: Number(formData.monthlyRent),
      securityDeposit: Number(formData.securityDeposit),
      advancePaid: Number(formData.advancePaid || 0),
      status: formData.status,
      idType: formData.idType,
      idNumber: formData.idNumber,
      idProofUrl: formData.idProofUrl,
      permanentAddress: formData.permanentAddress,
      emergencyContactName: formData.emergencyContactName,
      emergencyContactPhone: formData.emergencyContactPhone,
      workplaceOrCollege: formData.workplaceOrCollege,
      bloodGroup: formData.bloodGroup,
      notes: formData.notes,
      paymentStatus: Number(formData.advancePaid || 0) > 0 ? "Paid" : "Pending",
    });

    setShowAddModal(false);
    // Reset form
    setFormData({
      name: "",
      phone: "",
      whatsapp: "",
      branchId: selectedBranch !== "all" ? selectedBranch : "palayam-hub",
      roomNo: "",
      bedNo: "Bed A",
      admissionDate: new Date().toISOString().slice(0, 10),
      monthlyRent: 6500,
      securityDeposit: 5000,
      advancePaid: 5000,
      status: "Active",
      idType: "Aadhaar Card",
      idNumber: "",
      idProofUrl: "",
      permanentAddress: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
      workplaceOrCollege: "",
      bloodGroup: "O+",
      notes: "",
    });
    loadResidents(selectedBranch);
  };

  const handleDeleteResident = (id: string, name: string) => {
    if (confirm(`Are you sure you want to remove ${name} from active records?`)) {
      OperationsStore.deleteResident(id);
      loadResidents(selectedBranch);
    }
  };

  const handleSaveNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeModalResident) return;
    OperationsStore.markResidentNotice(noticeModalResident.id, noticeFormDate);
    setNoticeModalResident(null);
    loadResidents(selectedBranch);
    alert(`${noticeModalResident.name} marked on notice until ${noticeFormDate}.`);
  };

  const handleCancelNotice = (id: string) => {
    if (confirm("Cancel notice period and mark resident as Active again?")) {
      OperationsStore.cancelResidentNotice(id);
      loadResidents(selectedBranch);
    }
  };

  const handleExecuteSettlement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlementResident) return;

    const depositHeld = Number(settlementResident.advancePaid || settlementResident.securityDeposit || 0);
    const totalDeductions = Number(settlementForm.pendingRentDeduction) + Number(settlementForm.maintenanceDeduction);
    const netRefund = Math.max(0, depositHeld - totalDeductions);

    OperationsStore.settleResidentDeposit({
      residentId: settlementResident.id,
      refundAmount: netRefund,
      deductionAmount: totalDeductions,
      notes: `Rent Deduction: ₹${settlementForm.pendingRentDeduction}, Repairs/Cleaning: ₹${settlementForm.maintenanceDeduction}. ${settlementForm.notes}`,
      paymentMode: settlementForm.paymentMode,
      recordedBy: currentUser.name,
    });

    setSettlementResident(null);
    loadResidents(selectedBranch);
    alert(`Settlement complete! Refund of ₹${netRefund} logged and resident marked as Checked Out.`);
  };

  const handleBulkImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!importCsvText.trim()) return;
    const res = OperationsStore.bulkImportResidents(importCsvText, selectedBranch);
    setImportResult(res);
    if (res.imported > 0) {
      loadResidents(selectedBranch);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImportCsvText(String(reader.result || ""));
      setImportResult(null);
    };
    reader.readAsText(file);
  };

  const handleDownloadSampleCsv = () => {
    const sample = [
      "name,phone,branch,room,bed,admission_date,rent,deposit,advance_paid,id_type,id_number,address",
      '"Arjun Nair",9876543210,palayam-hub,101,Bed A,2026-12-01,6500,5000,5000,Aadhaar Card,"1234 5678 9012","Kochi, Kerala"',
    ].join("\n");
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "amanuro-residents-sample.csv";
    a.click();
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferResident || !transferForm.toRoom.trim()) return;
    OperationsStore.transferResident({
      residentId: transferResident.id,
      toBranchId: transferForm.toBranchId,
      toRoom: transferForm.toRoom,
      toBed: transferForm.toBed,
      notes: transferForm.notes,
    });
    setTransferResident(null);
    loadResidents(selectedBranch);
  };

  const handleToggleHold = (res: Resident) => {
    if (res.status === "On Hold") {
      OperationsStore.toggleResidentHold(res.id);
      loadResidents(selectedBranch);
    } else {
      const reason = prompt(`Put ${res.name} on hold (pause rent dues)? Optional reason:`, "Semester break / Travel");
      if (reason !== null) {
        OperationsStore.toggleResidentHold(res.id, reason);
        loadResidents(selectedBranch);
      }
    }
  };

  const handleAcceptAgreement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreementResident || !agreementSignature.trim()) return;
    const updated = OperationsStore.acceptResidentAgreement(agreementResident.id, agreementSignature);
    if (updated) {
      setAgreementResident(updated);
      setAgreementSignature("");
      loadResidents(selectedBranch);
    }
  };

  const openEditResident = (res: Resident) => {
    setEditingResident(res);
    setEditForm({
      name: res.name || "",
      phone: res.phone || "",
      whatsapp: res.whatsapp || "",
      branchId: res.branchId || "palayam-hub",
      roomNo: res.roomNo || "",
      bedNo: res.bedNo || "Bed A",
      admissionDate: res.admissionDate || "",
      monthlyRent: Number(res.monthlyRent || 0),
      securityDeposit: Number(res.securityDeposit || 0),
      advancePaid: Number(res.advancePaid || 0),
      idType: res.idType || "Aadhaar Card",
      idNumber: res.idNumber || "",
      idProofUrl: res.idProofUrl || "",
      permanentAddress: res.permanentAddress || "",
      emergencyContactName: res.emergencyContactName || "",
      emergencyContactPhone: res.emergencyContactPhone || "",
      workplaceOrCollege: res.workplaceOrCollege || "",
      bloodGroup: res.bloodGroup || "O+",
      notes: res.notes || "",
    });
  };

  const handleEditImageCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setEditForm((prev) => ({ ...prev, idProofUrl: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveEditResident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingResident) return;
    if (!editForm.name.trim() || !editForm.phone.trim() || !editForm.roomNo.trim()) {
      alert("Please fill in Name, Phone, and Room Number.");
      return;
    }

    const cleanWhatsapp = (editForm.whatsapp || editForm.phone).replace(/\D/g, "");
    const securityDeposit = Number(editForm.securityDeposit || 0);
    const advancePaid = Number(editForm.advancePaid || 0);
    let advanceStatus: Resident["advanceStatus"] = editingResident.advanceStatus;
    if (advancePaid >= securityDeposit && securityDeposit > 0) {
      advanceStatus = "Paid";
    } else if (advancePaid > 0) {
      advanceStatus = "Partial";
    } else {
      advanceStatus = "Pending";
    }

    OperationsStore.updateResident(editingResident.id, {
      name: editForm.name.trim(),
      phone: editForm.phone.trim(),
      whatsapp: cleanWhatsapp.startsWith("91") ? cleanWhatsapp : `91${cleanWhatsapp}`,
      branchId: editForm.branchId,
      roomNo: editForm.roomNo.trim(),
      bedNo: editForm.bedNo.trim() || "Bed A",
      admissionDate: editForm.admissionDate,
      monthlyRent: Number(editForm.monthlyRent || 0),
      securityDeposit,
      advancePaid,
      advanceStatus,
      idType: editForm.idType,
      idNumber: editForm.idNumber.trim(),
      idProofUrl: editForm.idProofUrl,
      permanentAddress: editForm.permanentAddress.trim(),
      emergencyContactName: editForm.emergencyContactName.trim(),
      emergencyContactPhone: editForm.emergencyContactPhone.trim(),
      workplaceOrCollege: editForm.workplaceOrCollege.trim(),
      bloodGroup: editForm.bloodGroup,
      notes: editForm.notes.trim(),
    });

    setEditingResident(null);
    loadResidents(selectedBranch);
  };

  const filteredResidents = residents.filter((r) => {
    const matchesSearch =
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.phone.includes(searchQuery) ||
      (r.idNumber && r.idNumber.toLowerCase().includes(searchQuery.toLowerCase())) ||
      r.roomNo.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "Notice" && r.onNotice) ||
      r.status === statusFilter ||
      r.paymentStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="portal-theme min-h-screen bg-slate-950 text-slate-100 antialiased print:bg-white print:text-slate-900 print:min-h-0">
      <div className={agreementResident || policeModalResident ? "print:hidden" : ""}>
      <PortalNav
        selectedBranch={selectedBranch}
        onBranchChange={handleBranchChange}
        currentUser={currentUser}
        onUserChange={handleUserChange}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Notice & Vacancy Warning Alert Banner (Feature B) */}
        {upcomingVacancies.length > 0 && (
          <div className="bg-gradient-to-r from-amber-950/60 via-slate-900 to-amber-950/40 border border-amber-500/30 rounded-2xl p-4 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>Upcoming Vacancies Alert ({upcomingVacancies.length} Beds)</span>
                  <span className="text-[10px] bg-amber-500 text-slate-950 font-black px-2 py-0.2 rounded-full uppercase">
                    Notice Tracker
                  </span>
                </h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 mt-1">
                  {upcomingVacancies.map((v) => (
                    <span key={v.resident.id}>
                      <strong>{v.resident.name}</strong> (Room {v.resident.roomNo}, {v.branch?.locality}) &mdash;{" "}
                      <span className="text-amber-400 font-bold">
                        {v.daysLeft > 0 ? `${v.daysLeft} days left` : "Vacating today"}
                      </span>{" "}
                      ({v.resident.expectedCheckoutDate})
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <Link
              href="/portal/onboarding"
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition shrink-0 self-end md:self-center"
            >
              <span>View Joinees &amp; Pre-Book Beds →</span>
            </Link>
          </div>
        )}

        {/* Title & Action Buttons */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-white">Resident Directory</h1>
              <span className="text-xs bg-slate-800 text-slate-300 px-2.5 py-0.5 rounded-full font-bold">
                {residents.length} Registered
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Complete resident database, ID card scanning, Kerala Police verification forms, and deposit settlement.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setImportResult(null);
                setShowImportModal(true);
              }}
              className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Bulk Import CSV</span>
            </button>

            <button
              onClick={() => {
                const csv = OperationsStore.exportResidentsCSV(selectedBranch);
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `amanuro-residents-${selectedBranch}.csv`;
                a.click();
              }}
              className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-amber-400" />
              <span>Export CSV</span>
            </button>

            <button
              onClick={() => setShowAddModal(true)}
              className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition shadow-lg shadow-amber-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Resident</span>
            </button>
          </div>
        </div>

        {/* Filter Strip */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search by Name, Room, Phone, Aadhaar..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="flex items-center gap-1.5 self-end sm:self-center overflow-x-auto">
            {["all", "Active", "Notice", "On Hold", "Checked Out"].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? "bg-slate-800 text-amber-400 border border-slate-700"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {st === "all" ? "All" : st}
              </button>
            ))}
          </div>
        </div>

        {/* Resident Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredResidents.map((res) => {
            const branchObj = branches.find((b) => b.id === res.branchId);
            const branchShort = branchObj?.name.replace("Amanuro Stays - ", "") || res.branchId;

            return (
              <div
                key={res.id}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 shadow-lg flex flex-col justify-between transition group space-y-4"
              >
                <div>
                  {/* Top info */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-base text-white">{res.name}</h3>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5">
                        <Building2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="font-medium text-slate-300">{branchShort}</span>
                      </div>
                    </div>

                    <div className="text-right space-y-1">
                      <span
                        className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border block ${
                          res.status === "Notice"
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                            : res.status === "On Hold"
                            ? "bg-sky-500/20 text-sky-300 border-sky-500/40"
                            : res.status === "Checked Out"
                            ? "bg-slate-800 text-slate-400 border-slate-700"
                            : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                        }`}
                      >
                        {res.status === "Notice"
                          ? "🚨 On Notice"
                          : res.status === "On Hold"
                          ? "⏸ On Hold"
                          : res.status}
                      </span>
                    </div>
                  </div>

                  {/* Room & Dates */}
                  <div className="grid grid-cols-2 gap-2 mt-3 p-3 bg-slate-950/60 rounded-xl border border-slate-800/80 text-xs">
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">
                        Room &amp; Bed
                      </span>
                      <span className="text-slate-200 font-semibold">
                        Room {res.roomNo} • {res.bedNo}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">
                        Admission Date
                      </span>
                      <span className="text-slate-200 font-medium">{res.admissionDate}</span>
                    </div>

                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">
                        Monthly Rent
                      </span>
                      <span className="text-amber-400 font-bold">
                        ₹{res.monthlyRent.toLocaleString("en-IN")}/mo
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-semibold">
                        Deposit Held
                      </span>
                      <span className="text-emerald-400 font-bold">
                        ₹{(res.advancePaid || 0).toLocaleString("en-IN")}{" "}
                        <span className="text-[10px] text-slate-400 font-normal">
                          / ₹{res.securityDeposit.toLocaleString("en-IN")}
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* ID Card & Verification Details */}
                  <div className="mt-2.5 p-2.5 bg-slate-950/80 rounded-xl border border-slate-800/80 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-slate-500 text-[10px] uppercase font-semibold block">
                        {res.idType || "Govt ID Proof"}
                      </span>
                      <span className="text-slate-200 font-bold">
                        {res.idNumber || "Not recorded"}
                      </span>
                    </div>

                    {res.idProofUrl ? (
                      <button
                        onClick={() => setPhotoViewerUrl(res.idProofUrl!)}
                        className="bg-slate-800 hover:bg-slate-700 text-emerald-400 px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition"
                      >
                        <Camera className="w-3 h-3" />
                        <span>View ID</span>
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-500 italic">No image</span>
                    )}
                  </div>

                  {/* Notice Vacating Alert */}
                  {res.onNotice && res.expectedCheckoutDate && (
                    <div className="mt-2 p-2 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-300 flex items-center justify-between">
                      <span>Vacating on: <strong>{res.expectedCheckoutDate}</strong></span>
                      <button
                        onClick={() => handleCancelNotice(res.id)}
                        className="text-[10px] text-slate-400 hover:text-white underline"
                      >
                        Cancel Notice
                      </button>
                    </div>
                  )}
                </div>

                {/* Bottom Actions */}
                <div className="space-y-2 pt-3 border-t border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {/* Edit Resident Button */}
                    <button
                      onClick={() => openEditResident(res)}
                      className="bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1 transition cursor-pointer"
                      title="Edit resident details"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    {/* Kerala Police Form Export Button (Feature A) */}
                    <button
                      onClick={() => setPoliceModalResident(res)}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-2 py-1.5 rounded-lg font-semibold flex items-center gap-1 transition cursor-pointer"
                      title="Generate Kerala Police Tenant Verification Form"
                    >
                      <FileText className="w-3.5 h-3.5 text-amber-400" />
                      <span>Police</span>
                    </button>

                    {/* Rent Agreement Button */}
                    <button
                      onClick={() => {
                        setAgreementResident(res);
                        setAgreementSignature(res.agreementSignature || "");
                      }}
                      className={`px-2 py-1.5 rounded-lg font-semibold flex items-center gap-1 border transition cursor-pointer ${
                        res.agreementAccepted
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                          : "bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700"
                      }`}
                      title="Rent Agreement & Rules"
                    >
                      <ScrollText className="w-3.5 h-3.5" />
                      <span>{res.agreementAccepted ? "Signed" : "Agreement"}</span>
                    </button>

                    {/* Transfer Room / Branch */}
                    {res.status !== "Checked Out" && (
                      <button
                        onClick={() => {
                          setTransferResident(res);
                          setTransferForm({
                            toBranchId: res.branchId,
                            toRoom: res.roomNo,
                            toBed: res.bedNo,
                            notes: "",
                          });
                        }}
                        className="bg-slate-800 hover:bg-sky-950/60 text-slate-300 hover:text-sky-300 border border-slate-700 px-2 py-1.5 rounded-lg font-semibold flex items-center gap-1 transition cursor-pointer"
                        title="Transfer room or PG branch"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400" />
                        <span>Move</span>
                      </button>
                    )}

                    {/* Hold / Resume Rent */}
                    {res.status !== "Checked Out" && (
                      <button
                        onClick={() => handleToggleHold(res)}
                        className={`px-2 py-1.5 rounded-lg font-semibold flex items-center gap-1 border transition cursor-pointer ${
                          res.status === "On Hold"
                            ? "bg-sky-500/20 text-sky-300 border-sky-500/40"
                            : "bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700"
                        }`}
                        title={res.status === "On Hold" ? "Resume resident & rent" : "Put resident on hold (pause rent)"}
                      >
                        {res.status === "On Hold" ? (
                          <PlayCircle className="w-3.5 h-3.5" />
                        ) : (
                          <PauseCircle className="w-3.5 h-3.5" />
                        )}
                        <span>{res.status === "On Hold" ? "Resume" : "Hold"}</span>
                      </button>
                    )}

                    {/* Notice Period Toggle (Feature B) */}
                    {res.status !== "Checked Out" && (
                      <button
                        onClick={() => setNoticeModalResident(res)}
                        className={`px-2 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                          res.onNotice
                            ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                            : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                        }`}
                      >
                        <span>{res.onNotice ? "Notice" : "Notice"}</span>
                      </button>
                    )}

                    {/* Deposit Settlement / Checkout (Feature C) */}
                    {res.status !== "Checked Out" && (
                      <button
                        onClick={() => {
                          setSettlementResident(res);
                          setSettlementForm({
                            pendingRentDeduction: 0,
                            maintenanceDeduction: 0,
                            paymentMode: "UPI",
                            notes: "Security deposit refunded via GPay after room handover.",
                          });
                        }}
                        className="bg-slate-800 hover:bg-rose-950/60 text-slate-300 hover:text-rose-300 px-2 py-1.5 rounded-lg font-semibold transition flex items-center gap-1 cursor-pointer"
                        title="Calculate deposit refund and check out"
                      >
                        <Calculator className="w-3.5 h-3.5 text-rose-400" />
                        <span>Settle</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1">
                      <a
                        href={`tel:${res.phone}`}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                        title={`Call ${res.phone}`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>

                      <a
                        href={`https://wa.me/${res.whatsapp}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-400 border border-emerald-500/20 transition"
                        title="Open WhatsApp chat"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </a>

                      {currentUser.role === "PARTNER_OWNER" && (
                        <button
                          onClick={() => handleDeleteResident(res.id, res.name)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-400 transition"
                          title="Delete Resident record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {(() => {
                      const alreadyPaidThisMonth =
                        Boolean(currentMonthLabel) &&
                        res.lastPaidMonth === currentMonthLabel &&
                        res.paymentStatus === "Paid";
                      const partialThisMonth =
                        Boolean(currentMonthLabel) &&
                        res.lastPaidMonth === currentMonthLabel &&
                        res.paymentStatus === "Partial";
                      return (
                        <Link
                          href={`/portal/payments?resident=${res.id}`}
                          className={`border px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                            alreadyPaidThisMonth
                              ? "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30"
                              : partialThisMonth
                              ? "bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/30"
                              : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
                          }`}
                          title={
                            alreadyPaidThisMonth
                              ? `Rent already recorded for ${currentMonthLabel}`
                              : partialThisMonth
                              ? `Partial rent recorded for ${currentMonthLabel}`
                              : "Collect rent payment"
                          }
                        >
                          {alreadyPaidThisMonth ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <CreditCard className="w-3.5 h-3.5 text-amber-400" />
                          )}
                          <span>
                            {alreadyPaidThisMonth
                              ? `Paid (${currentMonthLabel.split(" ")[0].slice(0, 3)})`
                              : partialThisMonth
                              ? "Partial Paid"
                              : "Collect Rent"}
                          </span>
                        </Link>
                      );
                    })()}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {filteredResidents.length === 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center">
            <Users className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <h3 className="text-base font-bold text-white">
              {residents.length === 0 ? "No residents registered yet" : "No residents match criteria"}
            </h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              {residents.length === 0
                ? "Click 'Add New Resident' above to register your first resident with bed allocation and deposit."
                : "Try adjusting your search query or branch filter."}
            </p>
          </div>
        )}
      </main>
      </div>

      {/* Feature A: Kerala Police Tenant Verification Form Modal (Printable) */}
      {policeModalResident && (
        <div className="printable-modal-backdrop fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="printable-modal-card bg-white text-slate-900 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl relative font-sans space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Government of Kerala • Police Department
                </span>
                <h2 className="text-lg font-black text-slate-900">
                  Tenant / Inmate Information Form
                </h2>
              </div>
              <button
                onClick={() => setPoliceModalResident(null)}
                className="text-slate-400 hover:text-slate-800 p-1"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4 text-xs leading-relaxed">
              <div className="flex justify-between items-start gap-4">
                <div className="space-y-2 flex-1">
                  <div>
                    <strong className="block text-slate-600">1. Name of Inmate:</strong>
                    <span className="text-sm font-bold text-slate-950 uppercase">{policeModalResident.name}</span>
                  </div>

                  <div>
                    <strong className="block text-slate-600">2. Contact Numbers:</strong>
                    <span>Phone: {policeModalResident.phone} | WhatsApp: {policeModalResident.whatsapp}</span>
                  </div>

                  <div>
                    <strong className="block text-slate-600">3. Identity Document:</strong>
                    <span className="font-bold">{policeModalResident.idType || "Aadhaar Card"}: {policeModalResident.idNumber || "Not Provided"}</span>
                  </div>

                  <div>
                    <strong className="block text-slate-600">4. Permanent Home Address:</strong>
                    <p className="italic text-slate-800">{policeModalResident.permanentAddress || "As per ID card address proof."}</p>
                  </div>
                </div>

                {/* ID Photo box */}
                <div className="w-28 h-32 border border-slate-300 rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center text-center p-1 shrink-0">
                  {policeModalResident.idProofUrl ? (
                    <img src={policeModalResident.idProofUrl} alt="Photo" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[10px] text-slate-400">Photo / ID Scan</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                <div>
                  <strong className="block text-slate-600">5. Workplace / Educational Institution:</strong>
                  <span>{policeModalResident.workplaceOrCollege || "Trivandrum"}</span>
                </div>
                <div>
                  <strong className="block text-slate-600">6. Emergency / Guardian Contact:</strong>
                  <span>{policeModalResident.emergencyContactName || "Parent"} ({policeModalResident.emergencyContactPhone || policeModalResident.phone})</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                <div>
                  <strong className="block text-slate-600">7. PG Accommodation Address:</strong>
                  <span className="font-semibold">{branches.find(b => b.id === policeModalResident.branchId)?.name || "Amanuro Stays"}</span>
                  <p className="text-[11px] text-slate-600">Room No: {policeModalResident.roomNo} ({policeModalResident.bedNo})</p>
                </div>
                <div>
                  <strong className="block text-slate-600">8. Admission Date:</strong>
                  <span>{policeModalResident.admissionDate}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 bg-slate-50 p-3 rounded-xl text-[11px] text-slate-600">
                <strong>Declaration by PG Owner / Caretaker:</strong><br />
                The information furnished above has been verified with government photo identity documents produced at admission.
              </div>
            </div>

            <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPoliceModalResident(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-lg"
              >
                <Printer className="w-4 h-4" />
                <span>Print Police Verification Form</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Feature B: Mark Notice Period Modal */}
      {noticeModalResident && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                <span>Notice Period: {noticeModalResident.name}</span>
              </h3>
              <button onClick={() => setNoticeModalResident(null)} className="text-slate-400 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Set the resident&apos;s planned departure date. This will alert your marketing &amp; admissions desk so the upcoming vacant bed can be pre-booked.
            </p>

            <form onSubmit={handleSaveNotice} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Expected Checkout Date *
                </label>
                <input
                  type="date"
                  required
                  value={noticeFormDate}
                  onChange={(e) => setNoticeFormDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-amber-300 font-bold focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 space-y-1">
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Security Deposit Held</span>
                <span className="text-emerald-400 font-bold text-sm">
                  ₹{(noticeModalResident.advancePaid || noticeModalResident.securityDeposit || 0).toLocaleString("en-IN")}
                </span>
                <p className="text-[11px] text-slate-400">
                  Deductions for pending rent or damages can be calculated on checkout day.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNoticeModalResident(null)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-xl shadow-lg"
                >
                  Confirm Notice Period
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Feature C: Deposit Refund & Settlement Calculator Modal */}
      {settlementResident && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <Calculator className="w-5 h-5 text-rose-400" />
                <span>Security Deposit Settlement</span>
              </h3>
              <button onClick={() => setSettlementResident(null)} className="text-slate-400 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Checkout settlement for <strong>{settlementResident.name}</strong> (Room {settlementResident.roomNo}). Calculate deductions and record net refund.
            </p>

            <form onSubmit={handleExecuteSettlement} className="space-y-3.5 text-xs">
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-2xl flex items-center justify-between">
                <span className="text-slate-400 font-medium">Initial Security Deposit Collected:</span>
                <span className="text-base font-black text-emerald-400">
                  ₹{(settlementResident.advancePaid || settlementResident.securityDeposit || 0).toLocaleString("en-IN")}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Deduct Pending Rent (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settlementForm.pendingRentDeduction}
                    onChange={(e) => setSettlementForm({ ...settlementForm, pendingRentDeduction: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-rose-400 font-bold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Deduct Repairs / Cleaning (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settlementForm.maintenanceDeduction}
                    onChange={(e) => setSettlementForm({ ...settlementForm, maintenanceDeduction: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-rose-400 font-bold focus:outline-none"
                  />
                </div>
              </div>

              {/* Net Refund Calculation */}
              <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-emerald-400 block">Net Refund Amount to Pay</span>
                  <span className="text-[11px] text-slate-400">
                    Deposit Held &minus; Total Deductions (₹{settlementForm.pendingRentDeduction + settlementForm.maintenanceDeduction})
                  </span>
                </div>
                <div className="text-xl font-black text-emerald-300">
                  ₹{Math.max(
                    0,
                    Number(settlementResident.advancePaid || settlementResident.securityDeposit || 0) -
                      (settlementForm.pendingRentDeduction + settlementForm.maintenanceDeduction)
                  ).toLocaleString("en-IN")}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Refund Payment Mode
                  </label>
                  <select
                    value={settlementForm.paymentMode}
                    onChange={(e) => setSettlementForm({ ...settlementForm, paymentMode: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white focus:outline-none"
                  >
                    <option value="UPI">UPI (GPay / PhonePe)</option>
                    <option value="Cash">Cash Handover</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Settlement Notes
                  </label>
                  <input
                    type="text"
                    value={settlementForm.notes}
                    onChange={(e) => setSettlementForm({ ...settlementForm, notes: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSettlementResident(null)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl shadow-lg cursor-pointer"
                >
                  Execute Refund &amp; Check Out
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Photo Viewer Modal */}
      {photoViewerUrl && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative max-w-lg w-full bg-slate-900 border border-slate-800 rounded-3xl p-4 shadow-2xl">
            <button
              onClick={() => setPhotoViewerUrl(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-sm font-bold text-white mb-3">Resident Scanned ID Proof</h3>
            <div className="relative w-full max-h-[75vh] overflow-hidden rounded-2xl">
              <img src={photoViewerUrl} alt="ID Proof" className="w-full h-auto object-contain rounded-2xl" />
            </div>
          </div>
        </div>
      )}

      {/* Add Resident Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative">
            <button
              onClick={() => setShowAddModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
              <Plus className="w-5 h-5 text-amber-400" />
              <span>Admit New Resident</span>
            </h2>
            <p className="text-xs text-slate-400 mb-5">
              Enter resident details, ID proof, room assignment, and rent structure.
            </p>

            <form onSubmit={handleCreateResident} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Rahul Nair"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98471 23456"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    WhatsApp Number
                  </label>
                  <input
                    type="tel"
                    value={formData.whatsapp}
                    onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                    placeholder="919847123456"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  PG Branch *
                </label>
                <select
                  value={formData.branchId}
                  onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.totalBeds} Beds)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Room Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.roomNo}
                    onChange={(e) => setFormData({ ...formData, roomNo: e.target.value })}
                    placeholder="e.g. 101 or P-202"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Bed Identifier
                  </label>
                  <input
                    type="text"
                    value={formData.bedNo}
                    onChange={(e) => setFormData({ ...formData, bedNo: e.target.value })}
                    placeholder="e.g. Bed A / Single"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {/* ID Scan & Type */}
              <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3">
                <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider block">
                  Government ID Card Verification
                </span>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-400 mb-1">ID Document</label>
                    <select
                      value={formData.idType}
                      onChange={(e) => setFormData({ ...formData, idType: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="Aadhaar Card">Aadhaar Card</option>
                      <option value="Driving License">Driving License</option>
                      <option value="Passport">Passport</option>
                      <option value="Voter ID">Voter ID</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">ID Number</label>
                    <input
                      type="text"
                      placeholder="e.g. Aadhaar 12-digit"
                      value={formData.idNumber}
                      onChange={(e) => setFormData({ ...formData, idNumber: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white uppercase"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Snap / Upload ID Photo</label>
                  <div className="flex items-center gap-2">
                    <label className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-amber-400" />
                      <span>{formData.idProofUrl ? "Photo Attached ✓" : "Snap / Upload ID"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleImageCapture}
                        className="hidden"
                      />
                    </label>
                    {formData.idProofUrl && (
                      <span className="text-[11px] text-emerald-400 font-semibold">Image loaded</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Monthly Rent (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.monthlyRent}
                    onChange={(e) => setFormData({ ...formData, monthlyRent: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Agreed Deposit (₹)
                  </label>
                  <input
                    type="number"
                    value={formData.securityDeposit}
                    onChange={(e) => setFormData({ ...formData, securityDeposit: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-emerald-400 mb-1">
                  Advance Collected at Admission (₹)
                </label>
                <input
                  type="number"
                  value={formData.advancePaid}
                  onChange={(e) => setFormData({ ...formData, advancePaid: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-emerald-500/40 rounded-xl px-3.5 py-2 text-sm text-emerald-300 font-bold focus:outline-none focus:border-emerald-400"
                  placeholder="e.g. 5000"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Date of Admission *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.admissionDate}
                    onChange={(e) => setFormData({ ...formData, admissionDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Workplace / College
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UST, Infosys"
                    value={formData.workplaceOrCollege}
                    onChange={(e) => setFormData({ ...formData, workplaceOrCollege: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Permanent Address
                </label>
                <input
                  type="text"
                  placeholder="House name, district, state & PIN"
                  value={formData.permanentAddress}
                  onChange={(e) => setFormData({ ...formData, permanentAddress: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-5 py-2 rounded-xl text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition cursor-pointer"
                >
                  Confirm &amp; Admit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Resident CSV Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 relative space-y-4">
            <button onClick={() => setShowImportModal(false)} className="absolute top-5 right-5 text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Download className="w-5 h-5 text-emerald-400" />
                <span>Bulk Import Residents (CSV)</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Upload a CSV exported from Excel/Google Sheets or paste CSV rows below. Required columns: <code>name</code>, <code>phone</code>.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="text-xs bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 px-3 py-1.5 rounded-lg font-semibold cursor-pointer"
              >
                Download Sample CSV
              </button>
              <label className="text-xs bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg font-semibold cursor-pointer">
                Choose CSV File
                <input type="file" accept=".csv,text/csv" onChange={handleImportFile} className="hidden" />
              </label>
            </div>
            <form onSubmit={handleBulkImportSubmit} className="space-y-3">
              <textarea
                rows={7}
                value={importCsvText}
                onChange={(e) => setImportCsvText(e.target.value)}
                placeholder="name,phone,branch,room,bed,admission_date,rent,deposit,advance_paid,id_type,id_number,address"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs font-mono text-slate-200 focus:outline-none focus:border-emerald-400"
              />
              {importResult && (
                <div className={`text-xs rounded-xl p-3 border ${importResult.imported > 0 ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-rose-500/10 border-rose-500/30 text-rose-300"}`}>
                  Imported: <strong>{importResult.imported}</strong> • Skipped: <strong>{importResult.skipped}</strong>
                  {importResult.errors.length > 0 && (
                    <ul className="mt-1 list-disc list-inside text-[11px] opacity-90">
                      {importResult.errors.slice(0, 5).map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowImportModal(false)} className="px-4 py-2 text-xs text-slate-400 hover:text-white">
                  Close
                </button>
                <button type="submit" className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-5 py-2 rounded-xl text-xs cursor-pointer">
                  Import Residents
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Room / Branch Transfer Modal */}
      {transferResident && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 relative space-y-4">
            <button onClick={() => setTransferResident(null)} className="absolute top-5 right-5 text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <ArrowLeftRight className="w-5 h-5 text-sky-400" />
                <span>Transfer Room / Branch</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Move <strong>{transferResident.name}</strong> from Room {transferResident.roomNo} ({transferResident.bedNo}) while keeping all payment &amp; deposit history intact.
              </p>
            </div>
            <form onSubmit={handleTransferSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">Target PG Branch</label>
                <select
                  value={transferForm.toBranchId}
                  onChange={(e) => setTransferForm({ ...transferForm, toBranchId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">New Room *</label>
                  <input
                    type="text"
                    required
                    value={transferForm.toRoom}
                    onChange={(e) => setTransferForm({ ...transferForm, toRoom: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">New Bed</label>
                  <input
                    type="text"
                    value={transferForm.toBed}
                    onChange={(e) => setTransferForm({ ...transferForm, toBed: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <input
                type="text"
                placeholder="Reason / notes (optional)"
                value={transferForm.notes}
                onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              {(transferResident.transferHistory || []).length > 0 && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-[11px] space-y-1 max-h-28 overflow-y-auto">
                  <span className="text-slate-400 font-semibold block">Previous Transfers</span>
                  {transferResident.transferHistory!.map((tr, i) => (
                    <div key={i} className="text-slate-300">
                      {tr.date}: {tr.fromRoom}/{tr.fromBed} → {tr.toRoom}/{tr.toBed}
                    </div>
                  ))}
                </div>
              )}
              <button type="submit" className="w-full bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold py-2.5 rounded-xl text-sm cursor-pointer">
                Confirm Transfer
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Printable Rent Agreement & Digital Rule Acceptance Modal */}
      {agreementResident && (() => {
        const agreementBranch = branches.find((b) => b.id === agreementResident.branchId);
        const rawRules = agreementBranch?.houseRules?.trim() || DEFAULT_HOUSE_RULES;
        const ruleLines = rawRules
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        const signLink =
          typeof window !== "undefined"
            ? `${window.location.origin}/agreement/${agreementResident.id}`
            : `/agreement/${agreementResident.id}`;
        const cleanWa = (agreementResident.whatsapp || agreementResident.phone || "").replace(/\D/g, "");
        const waNumber = cleanWa.startsWith("91") ? cleanWa : `91${cleanWa}`;
        const waShareUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(
          `Hi ${agreementResident.name},\n\nPlease review and digitally sign your Rental Agreement & House Rules for *${agreementBranch?.name || "Amanuro Stays"}* (Room ${agreementResident.roomNo}) using the secure link below:\n\n${signLink}\n\nThank you!`
        )}`;

        return (
        <div className="printable-modal-backdrop fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="printable-modal-card bg-white text-slate-900 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl relative space-y-4">
            <button onClick={() => { setAgreementResident(null); setEditingAgreementRules(false); }} className="print:hidden absolute top-5 right-5 text-slate-500 hover:text-slate-900">
              <X className="w-5 h-5" />
            </button>
            <div className="border-b border-slate-200 pb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-black text-slate-900">Amanuro Stays — Rental Agreement &amp; House Rules</h2>
                <p className="text-xs text-slate-500">
                  {agreementBranch?.name || "Amanuro Stays"} • {agreementBranch?.address || "Thiruvananthapuram, Kerala"} • Phone: {agreementBranch?.phone || "+91 6282830532"}
                </p>
              </div>
              {agreementResident.agreementAccepted && (
                <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-300 text-emerald-700 px-3 py-1 rounded-full text-[11px] font-bold shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Verified</span>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div><strong>Resident:</strong> {agreementResident.name}</div>
              <div><strong>Phone:</strong> {agreementResident.phone}</div>
              <div><strong>Room / Bed:</strong> {agreementResident.roomNo} / {agreementResident.bedNo}</div>
              <div><strong>Admission Date:</strong> {agreementResident.admissionDate}</div>
              <div><strong>Monthly Rent:</strong> ₹{agreementResident.monthlyRent.toLocaleString("en-IN")}</div>
              <div><strong>Security Deposit:</strong> ₹{agreementResident.securityDeposit.toLocaleString("en-IN")}</div>
            </div>
            <div className="text-xs text-slate-700 space-y-2 leading-relaxed">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 uppercase text-[11px]">Key Terms &amp; House Rules</h3>
                {!editingAgreementRules && (
                  <button
                    type="button"
                    onClick={() => {
                      setAgreementRulesDraft(rawRules);
                      setEditingAgreementRules(true);
                    }}
                    className="print:hidden text-[11px] font-semibold text-amber-700 hover:text-amber-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" /> Edit Rules for This PG
                  </button>
                )}
              </div>

              {editingAgreementRules ? (
                <div className="print:hidden space-y-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <p className="text-[11px] text-slate-500">One rule per line. Saving updates all future agreements for <strong>{agreementBranch?.locality || "this PG"}</strong>.</p>
                  <textarea
                    rows={6}
                    value={agreementRulesDraft}
                    onChange={(e) => setAgreementRulesDraft(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900 leading-relaxed"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingAgreementRules(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (agreementBranch) {
                          OperationsStore.updateBranch(agreementBranch.id, { houseRules: agreementRulesDraft });
                          setBranches(OperationsStore.getBranches());
                        }
                        setEditingAgreementRules(false);
                      }}
                      className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3.5 py-1.5 rounded-lg text-xs cursor-pointer"
                    >
                      Save House Rules
                    </button>
                  </div>
                </div>
              ) : (
                <ol className="list-decimal list-inside space-y-1">
                  {ruleLines.map((rule, idx) => (
                    <li key={idx}>{rule}</li>
                  ))}
                </ol>
              )}
            </div>

            {agreementResident.agreementAccepted ? (
              <div className="bg-emerald-50 border-2 border-emerald-300 rounded-xl p-4 text-xs text-emerald-900 flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-black text-emerald-800 text-sm">✓ Digitally Signed &amp; Verified</div>
                  <div className="mt-0.5">
                    Signed by: <strong className="italic font-serif text-sm">{agreementResident.agreementSignature || agreementResident.name}</strong>
                  </div>
                  {agreementResident.agreementAcceptedAt && (
                    <span className="block text-[11px] text-emerald-700 mt-0.5">
                      Verified Timestamp: {agreementResident.agreementAcceptedAt.slice(0, 19).replace("T", " ")} UTC
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="print:hidden space-y-3">
                <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 space-y-2">
                  <div className="text-xs font-bold text-sky-900">Share Link for Tenant Digital Signature</div>
                  <p className="text-[11px] text-sky-800">Send this link to <strong>{agreementResident.name}</strong> so they can review the rules and sign directly from their phone.</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(signLink);
                        setCopiedSignLink(true);
                        setTimeout(() => setCopiedSignLink(false), 2000);
                      }}
                      className="bg-white hover:bg-slate-50 border border-sky-300 text-sky-800 font-semibold px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedSignLink ? "Copied Link!" : "Copy Sign Link"}</span>
                    </button>
                    <a
                      href={waShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Send on WhatsApp</span>
                    </a>
                  </div>
                </div>

                <form onSubmit={handleAcceptAgreement} className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-2">
                  <label className="block text-[11px] font-bold text-slate-800">Or Record Signature Manually (Full Name)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={agreementSignature}
                      onChange={(e) => setAgreementSignature(e.target.value)}
                      placeholder={`e.g. ${agreementResident.name}`}
                      className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900"
                    />
                    <button type="submit" className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-1.5 rounded-lg text-xs cursor-pointer">
                      Sign &amp; Accept
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="print:hidden flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                onClick={() => window.print()}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print / Save PDF
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Edit Resident Details Modal */}
      {editingResident && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative">
            <button
              onClick={() => setEditingResident(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-1">
              <Pencil className="w-5 h-5 text-amber-400" />
              <span>Edit Resident Details</span>
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Update profile, rent, deposit, ID proof, or contact info for <strong>{editingResident.name}</strong>. Changes sync automatically to Supabase.
            </p>

            <form onSubmit={handleSaveEditResident} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">PG Branch</label>
                  <select
                    value={editForm.branchId}
                    onChange={(e) => setEditForm({ ...editForm, branchId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Phone *</label>
                  <input
                    type="tel"
                    required
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">WhatsApp</label>
                  <input
                    type="tel"
                    value={editForm.whatsapp}
                    onChange={(e) => setEditForm({ ...editForm, whatsapp: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Room No *</label>
                  <input
                    type="text"
                    required
                    value={editForm.roomNo}
                    onChange={(e) => setEditForm({ ...editForm, roomNo: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Bed No</label>
                  <input
                    type="text"
                    value={editForm.bedNo}
                    onChange={(e) => setEditForm({ ...editForm, bedNo: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Admission Date</label>
                  <input
                    type="date"
                    value={editForm.admissionDate}
                    onChange={(e) => setEditForm({ ...editForm, admissionDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Monthly Rent (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editForm.monthlyRent}
                    onChange={(e) => setEditForm({ ...editForm, monthlyRent: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Agreed Deposit (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editForm.securityDeposit}
                    onChange={(e) => setEditForm({ ...editForm, securityDeposit: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Deposit Held (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editForm.advancePaid}
                    onChange={(e) => setEditForm({ ...editForm, advancePaid: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">ID Type</label>
                  <select
                    value={editForm.idType}
                    onChange={(e) => setEditForm({ ...editForm, idType: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="Aadhaar Card">Aadhaar Card</option>
                    <option value="Driving License">Driving License</option>
                    <option value="Passport">Passport</option>
                    <option value="Voter ID">Voter ID</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">ID Number</label>
                  <input
                    type="text"
                    value={editForm.idNumber}
                    onChange={(e) => setEditForm({ ...editForm, idNumber: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">ID Card Photo</label>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 text-center cursor-pointer bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 rounded-xl px-3 py-2 font-semibold transition">
                      <span>{editForm.idProofUrl ? "Replace Photo" : "Upload Photo"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleEditImageCapture}
                        className="hidden"
                      />
                    </label>
                    {editForm.idProofUrl && (
                      <button
                        type="button"
                        onClick={() => setEditForm({ ...editForm, idProofUrl: "" })}
                        className="px-2.5 py-2 rounded-xl bg-rose-950/60 text-rose-300 border border-rose-500/30 cursor-pointer"
                        title="Remove photo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Workplace / College</label>
                  <input
                    type="text"
                    value={editForm.workplaceOrCollege}
                    onChange={(e) => setEditForm({ ...editForm, workplaceOrCollege: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Blood Group</label>
                  <input
                    type="text"
                    value={editForm.bloodGroup}
                    onChange={(e) => setEditForm({ ...editForm, bloodGroup: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Emergency Contact Name</label>
                  <input
                    type="text"
                    value={editForm.emergencyContactName}
                    onChange={(e) => setEditForm({ ...editForm, emergencyContactName: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Emergency Contact Phone</label>
                  <input
                    type="tel"
                    value={editForm.emergencyContactPhone}
                    onChange={(e) => setEditForm({ ...editForm, emergencyContactPhone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Permanent Address</label>
                <input
                  type="text"
                  value={editForm.permanentAddress}
                  onChange={(e) => setEditForm({ ...editForm, permanentAddress: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingResident(null)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-5 py-2 rounded-xl text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
