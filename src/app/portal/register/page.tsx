"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  FileSpreadsheet,
  Printer,
  Calendar,
  Search,
  Download,
  Users,
  IndianRupee,
  Building2,
  ArrowRight,
  ClipboardList,
} from "lucide-react";
import PortalNav from "@/components/portal/PortalNav";
import {
  OperationsStore,
  PGBranch,
  PortalUser,
  Resident,
} from "@/lib/operations-store";

type RegisterMode = "police" | "billing";

function getMonthRange(year: number, monthIndex: number) {
  const start = new Date(year, monthIndex, 1);
  const end = new Date(year, monthIndex + 1, 0);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  return { from: fmt(start), to: fmt(end) };
}

export default function StayRegisterPage() {
  const [currentYear, setCurrentYear] = useState<number>(2026);
  const [currentUser, setCurrentUser] = useState<PortalUser>(() =>
    OperationsStore.getCurrentUser()
  );
  const [selectedBranch, setSelectedBranch] = useState<string>("all");
  const [branches, setBranches] = useState<PGBranch[]>([]);
  const [mode, setMode] = useState<RegisterMode>("police");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [residents, setResidents] = useState<Resident[]>([]);
  const [presetYear, setPresetYear] = useState<number>(2026);

  useEffect(() => {
    const now = new Date();
    const y = now.getFullYear();
    const r = getMonthRange(y, now.getMonth());
    setCurrentYear(y);
    setPresetYear(y);
    setFromDate((prev) => prev || r.from);
    setToDate((prev) => prev || r.to);
  }, []);

  useEffect(() => {
    setBranches(OperationsStore.getBranches());
    if (currentUser.role === "STAFF_CARETAKER" && currentUser.assignedBranchId) {
      setSelectedBranch(currentUser.assignedBranchId);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!fromDate || !toDate) return;
    setResidents(
      OperationsStore.getResidentsInDateRange(fromDate, toDate, selectedBranch)
    );
  }, [fromDate, toDate, selectedBranch]);

  const handleBranchChange = (branchId: string) => {
    setSelectedBranch(branchId);
  };

  const handleUserChange = (user: PortalUser) => {
    setCurrentUser(user);
  };

  const applyPreset = (preset: string) => {
    const today = new Date();
    const y = presetYear;
    if (preset === "this_month") {
      const r = getMonthRange(today.getFullYear(), today.getMonth());
      setFromDate(r.from);
      setToDate(r.to);
    } else if (preset === "last_month") {
      const r = getMonthRange(today.getFullYear(), today.getMonth() - 1);
      setFromDate(r.from);
      setToDate(r.to);
    } else if (preset === "q1") {
      setFromDate(`${y}-01-01`);
      setToDate(`${y}-03-31`);
    } else if (preset === "q2") {
      setFromDate(`${y}-04-01`);
      setToDate(`${y}-06-30`);
    } else if (preset === "q3") {
      setFromDate(`${y}-07-01`);
      setToDate(`${y}-09-30`);
    } else if (preset === "q4") {
      setFromDate(`${y}-10-01`);
      setToDate(`${y}-12-31`);
    } else if (preset === "full_year") {
      setFromDate(`${y}-01-01`);
      setToDate(`${y}-12-31`);
    }
  };

  const filteredResidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return residents;
    return residents.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        (r.idNumber || "").toLowerCase().includes(q) ||
        (r.permanentAddress || "").toLowerCase().includes(q) ||
        (r.roomNo || "").toLowerCase().includes(q)
    );
  }, [residents, searchQuery]);

  const branchNameFor = (branchId: string) =>
    branches.find((b) => b.id === branchId)?.locality || branchId;

  const selectedBranchLabel =
    selectedBranch === "all"
      ? "All PG Hubs"
      : branches.find((b) => b.id === selectedBranch)?.name || selectedBranch;

  const handleExportCSV = () => {
    const csv =
      mode === "police"
        ? OperationsStore.exportPoliceVerificationCSV(
            fromDate,
            toDate,
            selectedBranch
          )
        : OperationsStore.exportBillingRegisterCSV(
            fromDate,
            toDate,
            selectedBranch
          );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download =
      mode === "police"
        ? `police-verification-list-${selectedBranch}-${fromDate}-to-${toDate}.csv`
        : `billing-register-${selectedBranch}-${fromDate}-to-${toDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const totalRentValue = filteredResidents.reduce(
    (sum, r) => sum + Number(r.monthlyRent || 0),
    0
  );
  const totalAdvanceHeld = filteredResidents.reduce(
    (sum, r) => sum + Number(r.advancePaid || 0),
    0
  );
  const missingIdCount = filteredResidents.filter(
    (r) => !r.idNumber || !r.permanentAddress
  ).length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <div className="print:hidden">
        <PortalNav
          selectedBranch={selectedBranch}
          onBranchChange={handleBranchChange}
          currentUser={currentUser}
          onUserChange={handleUserChange}
        />
      </div>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Header (hidden on print, replaced by clean print header) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <ClipboardList className="w-6 h-6 text-amber-400" />
              <span>Stay Register & Police Verification List</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Filter everyone who stayed in any date range. Export a clean{" "}
              <strong className="text-emerald-400">
                Police Verification List (no payment details)
              </strong>{" "}
              or a full internal Billing Register.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-100 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-700 transition cursor-pointer"
            >
              <Download className="w-4 h-4 text-amber-400" />
              <span>
                Export {mode === "police" ? "Police" : "Billing"} CSV
              </span>
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 px-3.5 py-2 rounded-xl text-xs font-bold shadow-lg shadow-amber-400/20 transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Clean Printable Header */}
        <div className="hidden print:block text-slate-900 border-b-2 border-slate-800 pb-3 mb-4">
          <h1 className="text-xl font-bold uppercase tracking-wide">
            {mode === "police"
              ? "Tenant Register — Police Verification List"
              : "Resident Stay & Billing Register"}
          </h1>
          <p className="text-sm text-slate-700 mt-1">
            <strong>Property:</strong> {selectedBranchLabel} &nbsp;|&nbsp;{" "}
            <strong>Period:</strong> {fromDate} to {toDate} &nbsp;|&nbsp;{" "}
            <strong>Total Records:</strong> {filteredResidents.length}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Generated for period {fromDate} – {toDate}
            {mode === "police" && " • Payment details intentionally excluded."}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 print:hidden">
          <button
            onClick={() => setMode("police")}
            className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
              mode === "police"
                ? "bg-emerald-500/10 border-emerald-500/60 shadow-lg shadow-emerald-500/10"
                : "bg-slate-900 border-slate-800 hover:border-slate-700"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`p-2 rounded-xl ${
                  mode === "police"
                    ? "bg-emerald-500 text-slate-950"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">
                  Police Verification List
                </h2>
                <p className="text-[11px] text-slate-400">
                  Name, Address, Aadhaar / ID, Phone & Entry/Exit only.{" "}
                  <span className="text-emerald-400 font-semibold">
                    No payment details.
                  </span>
                </p>
              </div>
            </div>
          </button>

          <button
            onClick={() => setMode("billing")}
            className={`text-left p-4 rounded-2xl border transition cursor-pointer ${
              mode === "billing"
                ? "bg-amber-400/10 border-amber-400/60 shadow-lg shadow-amber-400/10"
                : "bg-slate-900 border-slate-800 hover:border-slate-700"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`p-2 rounded-xl ${
                  mode === "billing"
                    ? "bg-amber-400 text-slate-950"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">
                  Full Billing Register
                </h2>
                <p className="text-[11px] text-slate-400">
                  Includes stay duration, monthly rent, advance deposit &
                  payment status for internal accounting.
                </p>
              </div>
            </div>
          </button>
        </div>

        {/* Date Range & Presets Bar */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4 print:hidden">
          <div className="flex flex-col lg:flex-row lg:items-end gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 flex-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Preset Year
                </label>
                <select
                  value={presetYear}
                  onChange={(e) => setPresetYear(Number(e.target.value))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  {[currentYear + 1, currentYear, currentYear - 1, currentYear - 2].map(
                    (y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div className="relative flex-1 lg:max-w-xs">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search name, phone, ID, address..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 font-medium mr-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Quick Ranges:
            </span>
            {[
              { id: "this_month", label: "This Month" },
              { id: "last_month", label: "Last Month" },
              { id: "q1", label: `Jan–Mar ${presetYear}` },
              { id: "q2", label: `Apr–Jun ${presetYear}` },
              { id: "q3", label: `Jul–Sep ${presetYear}` },
              { id: "q4", label: `Oct–Dec ${presetYear}` },
              { id: "full_year", label: `Full Year ${presetYear}` },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => applyPreset(p.id)}
                className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-amber-400" /> Residents in Period
            </p>
            <p className="text-2xl font-bold text-white mt-1">
              {filteredResidents.length}
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-sky-400" /> Scope
            </p>
            <p className="text-sm font-bold text-white mt-2 truncate">
              {selectedBranchLabel}
            </p>
          </div>
          {mode === "police" ? (
            <>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Ready
                  for Police
                </p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">
                  {filteredResidents.length - missingIdCount}
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] text-slate-400">
                  Missing ID / Address
                </p>
                <p
                  className={`text-2xl font-bold mt-1 ${
                    missingIdCount > 0 ? "text-rose-400" : "text-slate-300"
                  }`}
                >
                  {missingIdCount}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <IndianRupee className="w-3.5 h-3.5 text-emerald-400" />{" "}
                  Monthly Rent Total
                </p>
                <p className="text-2xl font-bold text-white mt-1">
                  ₹{totalRentValue.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] text-slate-400">Advance Recorded</p>
                <p className="text-2xl font-bold text-amber-400 mt-1">
                  ₹{totalAdvanceHeld.toLocaleString("en-IN")}
                </p>
              </div>
            </>
          )}
        </div>

        {/* Table */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden print:bg-white print:border-slate-300 print:rounded-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-800/70 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800 print:bg-slate-100 print:text-slate-800 print:border-slate-300">
                  <th className="px-4 py-3 font-semibold">#</th>
                  <th className="px-4 py-3 font-semibold">Full Name</th>
                  {mode === "police" ? (
                    <>
                      <th className="px-4 py-3 font-semibold">
                        Permanent Address
                      </th>
                      <th className="px-4 py-3 font-semibold">
                        ID / Aadhaar No.
                      </th>
                      <th className="px-4 py-3 font-semibold">Contact No.</th>
                      <th className="px-4 py-3 font-semibold">Branch / Room</th>
                      <th className="px-4 py-3 font-semibold">Date of Entry</th>
                      <th className="px-4 py-3 font-semibold">Date of Exit</th>
                    </>
                  ) : (
                    <>
                      <th className="px-4 py-3 font-semibold">Contact</th>
                      <th className="px-4 py-3 font-semibold">Branch / Room</th>
                      <th className="px-4 py-3 font-semibold">Entry</th>
                      <th className="px-4 py-3 font-semibold">Exit</th>
                      <th className="px-4 py-3 font-semibold">Days</th>
                      <th className="px-4 py-3 font-semibold">Rent</th>
                      <th className="px-4 py-3 font-semibold">Advance</th>
                      <th className="px-4 py-3 font-semibold">Pay Status</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs print:divide-slate-300 print:text-slate-900">
                {filteredResidents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={mode === "police" ? 8 : 10}
                      className="px-4 py-12 text-center text-slate-400 print:text-slate-600"
                    >
                      <p className="font-medium text-slate-300 print:text-slate-800">
                        No residents found for {fromDate} to {toDate}.
                      </p>
                      <p className="text-[11px] mt-1">
                        Try expanding the date range, or add residents in the{" "}
                        <Link
                          href="/portal/residents"
                          className="text-amber-400 hover:underline inline-flex items-center gap-0.5 print:hidden"
                        >
                          Residents Directory{" "}
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredResidents.map((r, idx) => {
                    const exitDate =
                      r.actualCheckoutDate ||
                      r.depositSettlementDate ||
                      (r.status === "Checked Out"
                        ? r.expectedCheckoutDate || "Checked Out"
                        : "");
                    const daysStayed = OperationsStore.calculateStayDays(
                      r.admissionDate,
                      exitDate && exitDate !== "Checked Out"
                        ? exitDate
                        : undefined,
                      toDate
                    );
                    return (
                      <tr
                        key={r.id}
                        className="hover:bg-slate-800/40 transition print:hover:bg-transparent"
                      >
                        <td className="px-4 py-3 text-slate-500 print:text-slate-700">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-3 font-semibold text-white print:text-slate-950">
                          {r.name}
                          <span className="block text-[10px] font-normal text-slate-400 print:text-slate-600">
                            {r.status}
                          </span>
                        </td>
                        {mode === "police" ? (
                          <>
                            <td className="px-4 py-3 max-w-[220px] text-slate-300 print:text-slate-800">
                              {r.permanentAddress || (
                                <span className="text-rose-400 italic print:text-slate-500">
                                  Not recorded
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="text-[10px] uppercase text-slate-400 block print:text-slate-600">
                                {r.idType || "Aadhaar Card"}
                              </span>
                              <span className="font-mono text-slate-100 print:text-slate-950">
                                {r.idNumber || (
                                  <span className="text-rose-400 font-sans italic print:text-slate-500">
                                    Pending
                                  </span>
                                )}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap font-mono text-slate-200 print:text-slate-900">
                              {r.phone}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-slate-300 print:text-slate-800">
                              {branchNameFor(r.branchId)}
                              <span className="block text-[10px] text-slate-500 print:text-slate-600">
                                Room {r.roomNo}
                                {r.bedNo ? ` • ${r.bedNo}` : ""}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-slate-200 print:text-slate-900">
                              {r.admissionDate}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-slate-300 print:text-slate-800">
                              {exitDate || (
                                <span className="text-emerald-400 font-medium print:text-slate-700">
                                  Active
                                </span>
                              )}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="px-4 py-3 whitespace-nowrap font-mono text-slate-300 print:text-slate-800">
                              {r.phone}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-slate-300 print:text-slate-800">
                              {branchNameFor(r.branchId)}
                              <span className="block text-[10px] text-slate-500">
                                Room {r.roomNo}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {r.admissionDate}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {exitDate || "Active"}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap font-semibold">
                              {daysStayed}d
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap font-semibold text-white print:text-slate-950">
                              ₹{Number(r.monthlyRent || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-amber-400 print:text-slate-900">
                              ₹{Number(r.advancePaid || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  r.paymentStatus === "Paid"
                                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                    : r.paymentStatus === "Overdue"
                                    ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                                    : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                                }`}
                              >
                                {r.paymentStatus || "Pending"}
                              </span>
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
