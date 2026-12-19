"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  PackageCheck,
  Plus,
  Search,
  Download,
  Trash2,
  X,
  Building2,
  AlertTriangle,
  CheckCircle2,
  Wrench,
} from "lucide-react";
import PortalNav from "@/components/portal/PortalNav";
import {
  OperationsStore,
  PGBranch,
  PortalUser,
  AssetItem,
  ASSET_CATEGORIES,
  AssetCategory,
} from "@/lib/operations-store";
import { SYNC_EVENT } from "@/lib/supabase-sync";

const CONDITIONS: AssetItem["condition"][] = ["Good", "Needs Repair", "Damaged", "Missing"];

export default function AssetsInventoryPage() {
  const [currentUser, setCurrentUser] = useState<PortalUser>(() =>
    OperationsStore.getCurrentUser()
  );
  const [selectedBranch, setSelectedBranch] = useState<string>("all");
  const [branches, setBranches] = useState<PGBranch[]>([]);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [conditionFilter, setConditionFilter] = useState<"all" | AssetItem["condition"]>("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [todayStr, setTodayStr] = useState("");

  const [formData, setFormData] = useState({
    branchId: "palayam-hub",
    roomNo: "",
    name: "",
    category: "Furniture" as AssetCategory,
    quantity: 1,
    condition: "Good" as AssetItem["condition"],
    brandOrModel: "",
    purchaseCost: 0,
    notes: "",
  });

  const loadData = useCallback((branch: string) => {
    setBranches(OperationsStore.getBranches());
    setAssets(OperationsStore.getAssets(branch));
  }, []);

  useEffect(() => {
    setTodayStr(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    if (currentUser.role === "STAFF_CARETAKER" && currentUser.assignedBranchId) {
      setSelectedBranch(currentUser.assignedBranchId);
      loadData(currentUser.assignedBranchId);
    } else {
      loadData(selectedBranch);
    }
  }, [selectedBranch, currentUser, loadData]);

  useEffect(() => {
    const onSync = () => loadData(selectedBranch);
    window.addEventListener(SYNC_EVENT, onSync);
    return () => window.removeEventListener(SYNC_EVENT, onSync);
  }, [selectedBranch, loadData]);

  const branchNameFor = (id: string) =>
    branches.find((b) => b.id === id)?.name.replace("Amanuro Stays - ", "") || id;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.roomNo.trim()) return;
    OperationsStore.addAsset({
      branchId: formData.branchId,
      roomNo: formData.roomNo.trim(),
      name: formData.name.trim(),
      category: formData.category,
      quantity: Math.max(1, Number(formData.quantity)),
      condition: formData.condition,
      brandOrModel: formData.brandOrModel.trim(),
      purchaseCost: Number(formData.purchaseCost) || 0,
      lastCheckedDate: todayStr,
      notes: formData.notes.trim(),
    });
    setShowAddModal(false);
    setFormData({
      branchId: selectedBranch !== "all" ? selectedBranch : "palayam-hub",
      roomNo: "",
      name: "",
      category: "Furniture",
      quantity: 1,
      condition: "Good",
      brandOrModel: "",
      purchaseCost: 0,
      notes: "",
    });
    loadData(selectedBranch);
  };

  const handleConditionChange = (id: string, condition: AssetItem["condition"]) => {
    OperationsStore.updateAsset(id, { condition, lastCheckedDate: todayStr });
    loadData(selectedBranch);
  };

  const handleDelete = (id: string) => {
    if (!confirm("Delete this asset record?")) return;
    OperationsStore.deleteAsset(id);
    loadData(selectedBranch);
  };

  const handleExport = () => {
    const csv = OperationsStore.exportAssetsCSV(selectedBranch);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `amanuro-assets-${selectedBranch}.csv`;
    a.click();
  };

  const filtered = assets.filter((a) => {
    const matchesCondition = conditionFilter === "all" || a.condition === conditionFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.roomNo.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q) ||
      (a.brandOrModel || "").toLowerCase().includes(q);
    return matchesCondition && matchesSearch;
  });

  const totalUnits = assets.reduce((sum, a) => sum + Number(a.quantity || 1), 0);
  const totalValue = assets.reduce((sum, a) => sum + Number(a.purchaseCost || 0), 0);
  const attentionCount = assets.filter((a) => a.condition !== "Good").length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <PortalNav
        selectedBranch={selectedBranch}
        onBranchChange={(b) => setSelectedBranch(b)}
        currentUser={currentUser}
        onUserChange={setCurrentUser}
      />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <PackageCheck className="w-6 h-6 text-violet-400" />
              <span>Asset Inventory</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Track beds, mattresses, lockers, fans, AC, geysers, and routers per PG room along with condition updates.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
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
              className="bg-violet-500 hover:bg-violet-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Asset</span>
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400">Asset Records</p>
            <p className="text-2xl font-bold text-white mt-1">{assets.length}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400">Total Units</p>
            <p className="text-2xl font-bold text-violet-400 mt-1">{totalUnits}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400">Needs Attention</p>
            <p className="text-2xl font-bold text-amber-400 mt-1">{attentionCount}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400">Recorded Value</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">
              ₹{totalValue.toLocaleString("en-IN")}
            </p>
          </div>
        </div>

        {/* Search & Condition Filter */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search item, room, category, brand..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-violet-400"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(["all", ...CONDITIONS] as const).map((c) => (
              <button
                key={c}
                onClick={() => setConditionFilter(c)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  conditionFilter === c
                    ? "bg-violet-500 text-slate-950"
                    : "text-slate-400 hover:text-white bg-slate-950 border border-slate-800"
                }`}
              >
                {c === "all" ? "All Conditions" : c}
              </button>
            ))}
          </div>
        </div>

        {/* Assets Table */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase text-[11px]">
                  <th className="py-3 px-4">Asset</th>
                  <th className="py-3 px-4">Branch / Room</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Qty</th>
                  <th className="py-3 px-4">Condition</th>
                  <th className="py-3 px-4">Cost</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-4">
                      <div className="font-bold text-white">{a.name}</div>
                      {a.brandOrModel && (
                        <div className="text-[11px] text-slate-400">{a.brandOrModel}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      <div className="flex items-center gap-1">
                        <Building2 className="w-3 h-3 text-amber-400" />
                        <span>{branchNameFor(a.branchId)}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">Room {a.roomNo}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-300">{a.category}</td>
                    <td className="py-3 px-4 font-bold text-white">{a.quantity}</td>
                    <td className="py-3 px-4">
                      <select
                        value={a.condition}
                        onChange={(e) =>
                          handleConditionChange(a.id, e.target.value as AssetItem["condition"])
                        }
                        className={`text-[11px] font-bold rounded-lg px-2 py-1 border bg-slate-950 focus:outline-none ${
                          a.condition === "Good"
                            ? "text-emerald-400 border-emerald-500/30"
                            : a.condition === "Needs Repair"
                            ? "text-amber-300 border-amber-500/30"
                            : "text-rose-400 border-rose-500/30"
                        }`}
                      >
                        {CONDITIONS.map((c) => (
                          <option key={c} value={c} className="bg-slate-900 text-white">
                            {c}
                          </option>
                        ))}
                      </select>
                      {a.condition === "Good" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 inline ml-1.5" />
                      ) : a.condition === "Needs Repair" ? (
                        <Wrench className="w-3.5 h-3.5 text-amber-400 inline ml-1.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400 inline ml-1.5" />
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {a.purchaseCost ? `₹${a.purchaseCost.toLocaleString("en-IN")}` : "—"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDelete(a.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        title="Delete asset"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="p-12 text-center text-xs text-slate-500">
              {assets.length === 0
                ? "No assets logged yet. Click 'Add Asset' to start tracking room inventory."
                : "No assets match the current filter."}
            </div>
          )}
        </div>
      </main>

      {/* Add Asset Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 relative">
            <button onClick={() => setShowAddModal(false)} className="absolute top-5 right-5 text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-bold text-white mb-4">Add Room Asset</h2>
            <form onSubmit={handleCreate} className="space-y-3">
              <select
                value={formData.branchId}
                onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Room No (e.g. 101 or Common)"
                  value={formData.roomNo}
                  onChange={(e) => setFormData({ ...formData, roomNo: e.target.value })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                />
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value as AssetCategory })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                >
                  {ASSET_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                placeholder="Asset Name (e.g. Bunk Bed, Ceiling Fan, Geyser)"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
              />
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] text-slate-400">Qty</label>
                  <input
                    type="number"
                    min={1}
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400">Condition</label>
                  <select
                    value={formData.condition}
                    onChange={(e) => setFormData({ ...formData, condition: e.target.value as AssetItem["condition"] })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2 py-2 text-xs text-white"
                  >
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400">Cost (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.purchaseCost}
                    onChange={(e) => setFormData({ ...formData, purchaseCost: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <input
                type="text"
                placeholder="Brand / Model (Optional)"
                value={formData.brandOrModel}
                onChange={(e) => setFormData({ ...formData, brandOrModel: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
              />
              <button type="submit" className="w-full bg-violet-500 hover:bg-violet-400 text-slate-950 font-bold py-2.5 rounded-xl text-sm cursor-pointer">
                Save Asset
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
