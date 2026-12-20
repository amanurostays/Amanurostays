"use client";

import React, { useState, useEffect } from "react";
import {
  Receipt,
  Plus,
  Search,
  Download,
  X,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Trash2,
  Zap,
} from "lucide-react";
import PortalNav from "@/components/portal/PortalNav";
import {
  OperationsStore,
  PGBranch,
  EXPENSE_CATEGORIES,
  Expense,
  ExpenseCategory,
  PortalUser,
  RecurringBill,
} from "@/lib/operations-store";

export default function ExpensesPage() {
  const [currentUser, setCurrentUser] = useState<PortalUser>(() => OperationsStore.getCurrentUser());
  const [selectedBranch, setSelectedBranch] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [branches, setBranches] = useState<PGBranch[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>(() => OperationsStore.getExpenses("all"));
  const [recurringBills, setRecurringBills] = useState<RecurringBill[]>([]);
  const [activeTab, setActiveTab] = useState<"ledger" | "recurring">("ledger");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showRecurringModal, setShowRecurringModal] = useState(false);
  const [payBillTarget, setPayBillTarget] = useState<RecurringBill | null>(null);
  const [payBillAmount, setPayBillAmount] = useState<number>(0);
  const [payBillDate, setPayBillDate] = useState<string>("");
  const [payBillNotes, setPayBillNotes] = useState<string>("");

  const [recurringForm, setRecurringForm] = useState({
    branchId: "palayam-hub",
    category: "Electricity (KSEB)" as ExpenseCategory,
    provider: "",
    accountRef: "",
    expectedAmount: 2500,
    dueDay: 10,
    frequency: "bimonthly" as "monthly" | "bimonthly",
    autoPayEnabled: false,
    paymentMode: "UPI AutoPay" as RecurringBill["paymentMode"],
    notes: "",
  });

  // New Expense Form
  const [formData, setFormData] = useState({
    branchId: "palayam-hub",
    category: "Mess & Groceries" as ExpenseCategory,
    amount: 1500,
    expenseDate: "",
    paidTo: "",
    description: "",
    receiptUrl: "",
  });

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      expenseDate: prev.expenseDate || new Date().toISOString().slice(0, 10),
    }));
    setPayBillDate(new Date().toISOString().slice(0, 10));
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "recurring") {
        setActiveTab("recurring");
      }
    }
  }, []);

  useEffect(() => {
    if (currentUser.role === "STAFF_CARETAKER" && currentUser.assignedBranchId) {
      setSelectedBranch(currentUser.assignedBranchId);
      loadExpenses(currentUser.assignedBranchId);
    } else {
      loadExpenses(selectedBranch);
    }
  }, [selectedBranch, currentUser]);

  const loadExpenses = (branch: string) => {
    setBranches(OperationsStore.getBranches());
    setExpenses(OperationsStore.getExpenses(branch));
    setRecurringBills(OperationsStore.getRecurringBills(branch));
  };

  const handleCreateRecurring = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recurringForm.provider.trim()) {
      alert("Please enter a provider or bill name (e.g. KSEB, Kerala Vision Wi-Fi).");
      return;
    }
    OperationsStore.addRecurringBill({
      branchId: recurringForm.branchId,
      category: recurringForm.category,
      provider: recurringForm.provider.trim(),
      accountRef: recurringForm.accountRef.trim(),
      expectedAmount: Number(recurringForm.expectedAmount) || 0,
      dueDay: Number(recurringForm.dueDay) || 1,
      frequency: recurringForm.frequency,
      autoPayEnabled: recurringForm.autoPayEnabled,
      paymentMode: recurringForm.paymentMode,
      notes: recurringForm.notes.trim(),
      active: true,
    });
    setShowRecurringModal(false);
    setRecurringForm({
      branchId: selectedBranch !== "all" ? selectedBranch : "palayam-hub",
      category: "Electricity (KSEB)",
      provider: "",
      accountRef: "",
      expectedAmount: 2500,
      dueDay: 10,
      frequency: "bimonthly",
      autoPayEnabled: false,
      paymentMode: "UPI AutoPay",
      notes: "",
    });
    loadExpenses(selectedBranch);
  };

  const handleConfirmPayBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payBillTarget) return;
    OperationsStore.markRecurringBillPaid({
      billId: payBillTarget.id,
      amount: Number(payBillAmount),
      paidDate: payBillDate || new Date().toISOString().slice(0, 10),
      recordedBy: currentUser.name,
      notes: payBillNotes.trim(),
    });
    setPayBillTarget(null);
    setPayBillNotes("");
    loadExpenses(selectedBranch);
  };

  const handleDeleteRecurring = (id: string) => {
    if (!confirm("Delete this recurring bill schedule?")) return;
    OperationsStore.deleteRecurringBill(id);
    loadExpenses(selectedBranch);
  };

  const handleToggleRecurringActive = (bill: RecurringBill) => {
    OperationsStore.updateRecurringBill(bill.id, { active: !bill.active });
    loadExpenses(selectedBranch);
  };

  const overdueOrDueCount = recurringBills.filter((b) => {
    const s = OperationsStore.getRecurringBillStatus(b);
    return s === "Overdue" || s === "Due Soon";
  }).length;

  const handleBranchChange = (branchId: string) => {
    setSelectedBranch(branchId);
    loadExpenses(branchId);
  };

  const handleUserChange = (user: PortalUser) => {
    setCurrentUser(user);
  };

  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.amount || formData.amount <= 0) {
      alert("Please enter a valid expense amount");
      return;
    }

    OperationsStore.addExpense({
      branchId: formData.branchId,
      category: formData.category,
      amount: Number(formData.amount),
      expenseDate: formData.expenseDate || new Date().toISOString().slice(0, 10),
      paidTo: formData.paidTo,
      description: formData.description,
      receiptUrl: formData.receiptUrl,
      recordedBy: currentUser.name,
    });

    setShowAddModal(false);
    // Reset form
    setFormData({
      branchId: selectedBranch !== "all" ? selectedBranch : "palayam-hub",
      category: "Mess & Groceries",
      amount: 1000,
      expenseDate: new Date().toISOString().slice(0, 10),
      paidTo: "",
      description: "",
      receiptUrl: "",
    });
    loadExpenses(selectedBranch);
  };

  const filteredExpenses = expenses.filter((e) => {
    const matchesCategory = selectedCategory === "all" || e.category === selectedCategory;
    const matchesSearch =
      e.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.paidTo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const totalExpenseSum = filteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0);

  const handleExportCSV = () => {
    const csvContent = OperationsStore.exportExpensesCSV(selectedBranch);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `amanuro-expenses-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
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
              <Receipt className="w-6 h-6 text-rose-400" />
              <span>Expense Accounting & Heads</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Track operational expenses by category: food/mess, KSEB power, water, repairs, building rent, and staff.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {activeTab === "ledger" ? (
              <>
                <button
                  onClick={handleExportCSV}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>

                <button
                  onClick={() => {
                    setFormData((prev) => ({
                      ...prev,
                      branchId: selectedBranch !== "all" ? selectedBranch : "palayam-hub",
                    }));
                    setShowAddModal(true);
                  }}
                  className="bg-rose-500 hover:bg-rose-400 text-white font-bold px-4 py-2 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 shadow-lg shadow-rose-500/20 transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Record New Expense</span>
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  setRecurringForm((prev) => ({
                    ...prev,
                    branchId: selectedBranch !== "all" ? selectedBranch : "palayam-hub",
                  }));
                  setShowRecurringModal(true);
                }}
                className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 shadow-lg shadow-amber-400/20 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Recurring Bill</span>
              </button>
            )}
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <button
            onClick={() => setActiveTab("ledger")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer ${
              activeTab === "ledger"
                ? "bg-rose-500/15 text-rose-300 border border-rose-500/40"
                : "text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent"
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>Expense Ledger ({expenses.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("recurring")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer ${
              activeTab === "recurring"
                ? "bg-amber-400/15 text-amber-300 border border-amber-400/40"
                : "text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent"
            }`}
          >
            <RefreshCw className="w-4 h-4" />
            <span>Recurring Bills (Wi-Fi, KSEB, Water)</span>
            {overdueOrDueCount > 0 && (
              <span className="bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {overdueOrDueCount}
              </span>
            )}
          </button>
        </div>

        {activeTab === "ledger" ? (
        <>

        {/* Top Outflow Bar & Search */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-400 uppercase font-semibold">Total Outflow</span>
              <div className="text-2xl font-extrabold text-white mt-1">
                ₹{totalExpenseSum.toLocaleString("en-IN")}
              </div>
              <span className="text-[11px] text-rose-400">
                Across {filteredExpenses.length} entries
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
          </div>

          <div className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Search expenses by vendor, description, or head..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>
        </div>

        {/* Expense Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            onClick={() => setSelectedCategory("all")}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition ${
              selectedCategory === "all"
                ? "bg-rose-500 text-white font-semibold"
                : "bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
            }`}
          >
            All Heads
          </button>
          {EXPENSE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition ${
                selectedCategory === cat
                  ? "bg-rose-500 text-white font-semibold"
                  : "bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Expenses Table */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 px-4 font-semibold">Date</th>
                  <th className="py-3.5 px-4 font-semibold">PG Location</th>
                  <th className="py-3.5 px-4 font-semibold">Expense Head</th>
                  <th className="py-3.5 px-4 font-semibold">Vendor / Recipient</th>
                  <th className="py-3.5 px-4 font-semibold">Description</th>
                  <th className="py-3.5 px-4 font-semibold">Recorded By</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredExpenses.map((e) => {
                  const branchObj = branches.find((b) => b.id === e.branchId);
                  const branchLabel = branchObj?.name.replace("Amanuro Stays - ", "") || e.branchId;

                  return (
                    <tr key={e.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 px-4 text-slate-300 font-medium tabular-nums">{e.expenseDate}</td>
                      <td className="py-3 px-4 text-slate-300">{branchLabel}</td>
                      <td className="py-3 px-4">
                        <span className="bg-rose-500/10 text-rose-300 border border-rose-500/20 px-2 py-0.5 rounded text-[11px] font-semibold">
                          {e.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-white">{e.paidTo || "—"}</td>
                      <td className="py-3 px-4 text-slate-400 max-w-xs truncate">{e.description}</td>
                      <td className="py-3 px-4 text-slate-500 text-[11px]">{e.recordedBy || "Staff"}</td>
                      <td className="py-3 px-4 text-right font-bold text-rose-400 text-sm">
                        -₹{e.amount.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredExpenses.length === 0 && (
            <div className="p-12 text-center text-slate-500 text-xs">
              {expenses.length === 0
                ? "No expense records yet. Click 'Record New Expense' above to track maintenance, electricity, groceries, etc."
                : "No expense records found matching current filters."}
            </div>
          )}
        </div>
        </>
        ) : (
        <div className="space-y-4">
          <div className="bg-slate-900/70 border border-amber-400/20 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-300 space-y-1">
              <p className="font-semibold text-amber-300 flex items-center gap-1.5">
                <Zap className="w-4 h-4" /> Monthly Utility & Bill Auto-Tracking
              </p>
              <p className="text-slate-400">
                Keep <strong className="text-slate-200">UPI AutoPay / bank mandates</strong> active for automatic payments. Use this tracker to monitor due dates across all PG branches and log each bill into your Expense Ledger in one click.
              </p>
            </div>
            <div className="shrink-0 text-right">
              <span className="text-[11px] uppercase tracking-wider text-slate-500 block">
                Est. Monthly Total
              </span>
              <span className="text-xl font-extrabold text-white">
                ₹
                {recurringBills
                  .filter((b) => b.active)
                  .reduce((s, b) => s + Number(b.expectedAmount || 0), 0)
                  .toLocaleString("en-IN")}
              </span>
            </div>
          </div>

          {recurringBills.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center">
              <RefreshCw className="w-8 h-8 text-slate-600 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-300">
                No recurring bills scheduled yet
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Add your monthly Wi-Fi, KSEB electricity, water, building rent, or housekeeping bills to track due dates and avoid missed payments across PGs.
              </p>
              <button
                onClick={() => setShowRecurringModal(true)}
                className="mt-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add First Recurring Bill
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recurringBills.map((bill) => {
                const status = OperationsStore.getRecurringBillStatus(bill);
                const branchLabel =
                  branches.find((b) => b.id === bill.branchId)?.locality ||
                  bill.branchId;
                return (
                  <div
                    key={bill.id}
                    className={`bg-slate-900 border rounded-2xl p-4 flex flex-col justify-between gap-3 ${
                      status === "Overdue"
                        ? "border-rose-500/50"
                        : status === "Due Soon"
                        ? "border-amber-400/50"
                        : status === "Paid"
                        ? "border-emerald-500/30"
                        : "border-slate-800"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                            {branchLabel} • {bill.category}
                          </span>
                          <span
                            className={`ml-1.5 inline-block text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                              bill.frequency === "bimonthly"
                                ? "bg-violet-500/20 text-violet-300 border border-violet-500/30"
                                : "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                            }`}
                          >
                            {bill.frequency === "bimonthly" ? "Bi-Monthly" : "Monthly"}
                          </span>
                          <h3 className="text-sm font-bold text-white mt-0.5">
                            {bill.provider}
                          </h3>
                          {bill.accountRef && (
                            <p className="text-[11px] font-mono text-slate-400">
                              ID: {bill.accountRef}
                            </p>
                          )}
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0 ${
                            status === "Paid"
                              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                              : status === "Overdue"
                              ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                              : status === "Due Soon"
                              ? "bg-amber-400/15 text-amber-300 border border-amber-400/30"
                              : status === "Paused"
                              ? "bg-slate-800 text-slate-500 border border-slate-700"
                              : "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                          }`}
                        >
                          {status === "Paid" && <CheckCircle2 className="w-3 h-3" />}
                          {status === "Overdue" && <AlertTriangle className="w-3 h-3" />}
                          {status === "Due Soon" && <Clock className="w-3 h-3" />}
                          {status}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between pt-1">
                        <div>
                          <span className="text-lg font-extrabold text-white">
                            ₹{Number(bill.expectedAmount || 0).toLocaleString("en-IN")}
                          </span>
                          <span className="text-[11px] text-slate-500"> / mo</span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          Due: <strong className="text-slate-200">{bill.dueDay}th</strong>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
                          {bill.paymentMode}
                        </span>
                        {bill.autoPayEnabled && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                            AutoPay On
                          </span>
                        )}
                        {bill.lastPaidDate && (
                          <span className="text-slate-500">
                            Last paid: {bill.lastPaidDate}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                      <button
                        onClick={() => {
                          setPayBillTarget(bill);
                          setPayBillAmount(bill.expectedAmount);
                          setPayBillDate(new Date().toISOString().slice(0, 10));
                          setPayBillNotes("");
                        }}
                        className="flex-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-semibold py-1.5 px-3 rounded-xl text-xs transition cursor-pointer"
                      >
                        {status === "Paid" ? "Log Again" : "Mark Paid & Log"}
                      </button>
                      <button
                        onClick={() => handleToggleRecurringActive(bill)}
                        className="px-2.5 py-1.5 rounded-xl text-[11px] text-slate-400 hover:text-white bg-slate-800 border border-slate-700 cursor-pointer"
                        title={bill.active ? "Pause schedule" : "Resume schedule"}
                      >
                        {bill.active ? "Pause" : "Resume"}
                      </button>
                      <button
                        onClick={() => handleDeleteRecurring(bill.id)}
                        className="p-1.5 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                        title="Delete recurring bill"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}
      </main>

      {/* Add Expense Modal */}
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
              <Receipt className="w-5 h-5 text-rose-400" />
              <span>Record Daily Expense</span>
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Enter bills, vendor payments, maintenance, or grocery purchases.
            </p>

            <form onSubmit={handleCreateExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  PG Branch *
                </label>
                <select
                  value={formData.branchId}
                  onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Expense Head (Category) *
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value as any })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Expense Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.expenseDate}
                    onChange={(e) => setFormData({ ...formData, expenseDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Paid To / Vendor Name
                </label>
                <input
                  type="text"
                  value={formData.paidTo}
                  onChange={(e) => setFormData({ ...formData, paidTo: e.target.value })}
                  placeholder="e.g. Chalakkuzhy Veggies, KSEB, Plumber Babu"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Description / Item Details
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="e.g. 15kg tomatoes, cooking oil, dishwash soap"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-rose-500 hover:bg-rose-400 text-white font-bold px-5 py-2.5 rounded-xl text-xs sm:text-sm shadow-lg shadow-rose-500/20 transition cursor-pointer"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Add Recurring Bill Modal */}
      {showRecurringModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowRecurringModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-amber-400" />
              <span>Add Recurring Bill</span>
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Track monthly KSEB power, Wi-Fi, water, rent, or salaries per PG hub.
            </p>
            <form onSubmit={handleCreateRecurring} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  PG Branch *
                </label>
                <select
                  value={recurringForm.branchId}
                  onChange={(e) => setRecurringForm({ ...recurringForm, branchId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Category *
                </label>
                <select
                  value={recurringForm.category}
                  onChange={(e) => {
                    const cat = e.target.value as ExpenseCategory;
                    const autoFreq =
                      cat === "Electricity (KSEB)" || cat === "Water & Sanitation"
                        ? "bimonthly"
                        : "monthly";
                    setRecurringForm({ ...recurringForm, category: cat, frequency: autoFreq });
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Billing Frequency *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRecurringForm({ ...recurringForm, frequency: "monthly" })}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      recurringForm.frequency === "monthly"
                        ? "bg-sky-500 text-slate-950 border-sky-400"
                        : "bg-slate-950 text-slate-400 border-slate-800 hover:text-white"
                    }`}
                  >
                    Monthly (e.g. Wi-Fi)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecurringForm({ ...recurringForm, frequency: "bimonthly" })}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      recurringForm.frequency === "bimonthly"
                        ? "bg-violet-500 text-slate-950 border-violet-400"
                        : "bg-slate-950 text-slate-400 border-slate-800 hover:text-white"
                    }`}
                  >
                    Bi-Monthly (KSEB / Water)
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Provider / Bill Name *
                </label>
                <input
                  type="text"
                  required
                  value={recurringForm.provider}
                  onChange={(e) => setRecurringForm({ ...recurringForm, provider: e.target.value })}
                  placeholder="e.g. KSEB Electricity, Kerala Vision Wi-Fi"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Consumer / Account ID
                </label>
                <input
                  type="text"
                  value={recurringForm.accountRef}
                  onChange={(e) => setRecurringForm({ ...recurringForm, accountRef: e.target.value })}
                  placeholder="e.g. 1156230091823"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Est. Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    value={recurringForm.expectedAmount}
                    onChange={(e) =>
                      setRecurringForm({ ...recurringForm, expectedAmount: Number(e.target.value) })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Due Day (1–28) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    required
                    value={recurringForm.dueDay}
                    onChange={(e) =>
                      setRecurringForm({ ...recurringForm, dueDay: Number(e.target.value) })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Payment Mode
                </label>
                <select
                  value={recurringForm.paymentMode}
                  onChange={(e) =>
                    setRecurringForm({
                      ...recurringForm,
                      paymentMode: e.target.value as RecurringBill["paymentMode"],
                    })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="UPI AutoPay">UPI AutoPay</option>
                  <option value="Bank Mandate">Bank Mandate</option>
                  <option value="Manual UPI">Manual UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={recurringForm.autoPayEnabled}
                  onChange={(e) =>
                    setRecurringForm({ ...recurringForm, autoPayEnabled: e.target.checked })
                  }
                  className="rounded border-slate-700"
                />
                <span>Bank / UPI AutoPay is enabled for this bill</span>
              </label>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRecurringModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-xs sm:text-sm transition cursor-pointer"
                >
                  Save Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mark Recurring Bill Paid Modal */}
      {payBillTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setPayBillTarget(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-base font-bold text-white mb-1">
              Mark Paid & Log Expense
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              {payBillTarget.provider} ({payBillTarget.category})
            </p>
            <form onSubmit={handleConfirmPayBill} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Actual Bill Amount (₹) *
                </label>
                <input
                  type="number"
                  required
                  value={payBillAmount}
                  onChange={(e) => setPayBillAmount(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Payment Date *
                </label>
                <input
                  type="date"
                  required
                  value={payBillDate}
                  onChange={(e) => setPayBillDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Notes / Transaction Ref
                </label>
                <input
                  type="text"
                  value={payBillNotes}
                  onChange={(e) => setPayBillNotes(e.target.value)}
                  placeholder="Optional UPI ref or note"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-400"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPayBillTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-xs transition cursor-pointer"
                >
                  Confirm & Log
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
