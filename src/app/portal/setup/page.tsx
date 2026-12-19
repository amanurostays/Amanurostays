"use client";

import React, { useState, useEffect } from "react";
import {
  Database,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  UploadCloud,
  DownloadCloud,
  AlertTriangle,
  Sparkles,
  Server,
} from "lucide-react";
import PortalNav from "@/components/portal/PortalNav";
import { OperationsStore, PortalUser } from "@/lib/operations-store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { SYNC_META_KEY, type SyncResult } from "@/lib/supabase-sync";

export default function SupabaseSetupPage() {
  const [currentUser, setCurrentUser] = useState<PortalUser>(() =>
    OperationsStore.getCurrentUser()
  );
  const [selectedBranch, setSelectedBranch] = useState<string>("all");
  const [configured, setConfigured] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string>("");
  const [busy, setBusy] = useState<"idle" | "push" | "pull">("idle");
  const [result, setResult] = useState<SyncResult | null>(null);

  useEffect(() => {
    setConfigured(isSupabaseConfigured());
    setLastSyncAt(localStorage.getItem(SYNC_META_KEY) || "");
  }, []);

  const handlePull = async () => {
    setBusy("pull");
    setResult(null);
    const res = await OperationsStore.hydrateFromSupabase();
    setResult(res);
    if (res.ok) {
      setLastSyncAt(localStorage.getItem(SYNC_META_KEY) || "");
    }
    setBusy("idle");
  };

  const handlePush = async () => {
    if (
      !confirm(
        "Push all records from this browser to Supabase Cloud? Existing rows with matching IDs will be updated."
      )
    ) {
      return;
    }
    setBusy("push");
    setResult(null);
    const res = await OperationsStore.pushLocalToSupabase();
    setResult(res);
    if (res.ok) {
      setLastSyncAt(localStorage.getItem(SYNC_META_KEY) || "");
    }
    setBusy("idle");
  };

  const tablesSummary = [
    { label: "PG Branches", key: "pg_branches", count: OperationsStore.getBranches().length },
    { label: "Residents", key: "residents", count: OperationsStore.getResidents().length },
    { label: "Rent Payments", key: "rent_payments", count: OperationsStore.getPayments().length },
    { label: "Advances", key: "advance_deposits", count: OperationsStore.getAdvanceRecords().length },
    { label: "Expenses", key: "expenses", count: OperationsStore.getExpenses().length },
    { label: "Recurring Bills", key: "recurring_bills", count: OperationsStore.getRecurringBills().length },
    { label: "Tickets", key: "maintenance_tickets", count: OperationsStore.getTickets().length },
    { label: "Onboarding Apps", key: "onboarding_applications", count: OperationsStore.getOnboardingApplications().length },
    { label: "Staff Roster & Payroll", key: "staff_schedules", count: OperationsStore.getStaffSchedules().length },
    { label: "Rooms Grid", key: "pg_rooms", count: OperationsStore.getRooms().length },
    { label: "Booking Tokens", key: "booking_tokens", count: OperationsStore.getBookingTokens().length },
    { label: "Asset Inventory", key: "assets", count: OperationsStore.getAssets().length },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <PortalNav
        selectedBranch={selectedBranch}
        onBranchChange={setSelectedBranch}
        currentUser={currentUser}
        onUserChange={setCurrentUser}
      />

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-400 bg-indigo-500/10 px-2.5 py-0.5 rounded-full border border-indigo-500/20 w-fit">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Supabase Cloud Sync</span>
            </div>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full border flex items-center gap-1.5 ${
                configured
                  ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                  : "bg-amber-500/15 text-amber-300 border-amber-500/30"
              }`}
            >
              {configured ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
              {configured ? "Supabase Keys Detected" : "Local Mode Only"}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white mt-3 flex items-center gap-2">
            <Database className="w-6 h-6 text-indigo-400" />
            <span>Live Multi-Device Cloud Database</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Every create, update, and delete in the portal automatically syncs with Supabase in the background (while keeping instant local cache). Use the controls below to run a full push or pull anytime.
          </p>
          {lastSyncAt && (
            <p className="text-[11px] text-emerald-400 mt-2">
              Last synced: {new Date(lastSyncAt).toLocaleString("en-IN")}
            </p>
          )}
        </div>

        {/* One-click Push / Pull Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div>
              <h2 className="font-bold text-white text-sm flex items-center gap-2">
                <UploadCloud className="w-4 h-4 text-emerald-400" />
                <span>Push Local Data to Supabase</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                One-time upload of all records currently stored in this browser (residents, payments, rooms, tokens, assets, staff roster) to your cloud database.
              </p>
            </div>
            <button
              onClick={handlePush}
              disabled={!configured || busy !== "idle"}
              className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold py-2.5 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy === "push" ? <RefreshCw className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
              <span>{busy === "push" ? "Pushing..." : "Push Local Data to Cloud"}</span>
            </button>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div>
              <h2 className="font-bold text-white text-sm flex items-center gap-2">
                <DownloadCloud className="w-4 h-4 text-sky-400" />
                <span>Pull Latest Data from Supabase</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Refresh this device with the latest entries saved by wardens, staff, or partners from any other phone or computer.
              </p>
            </div>
            <button
              onClick={handlePull}
              disabled={!configured || busy !== "idle"}
              className="bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-bold py-2.5 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy === "pull" ? <RefreshCw className="w-4 h-4 animate-spin" /> : <DownloadCloud className="w-4 h-4" />}
              <span>{busy === "pull" ? "Pulling..." : "Pull Latest from Cloud"}</span>
            </button>
          </div>
        </div>

        {/* Sync Result Banner */}
        {result && (
          <div
            className={`rounded-2xl p-4 border text-xs space-y-2 ${
              result.ok && result.errors.length === 0
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-amber-500/10 border-amber-500/30 text-amber-200"
            }`}
          >
            <div className="font-bold text-sm">{result.message}</div>
            {result.errors.length > 0 && (
              <div className="space-y-1">
                <p className="font-semibold text-amber-300">
                  If tables are missing, run <code>supabase-schema.sql</code> in your Supabase SQL Editor first:
                </p>
                <ul className="list-disc list-inside text-[11px] opacity-90">
                  {result.errors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Per-table Local Record Counts */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-amber-400" />
            <h3 className="font-bold text-sm text-white">Synced Tables (13 Total)</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {tablesSummary.map((t) => (
              <div key={t.key} className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <div className="text-[11px] text-slate-400">{t.label}</div>
                <div className="text-lg font-bold text-white mt-0.5">{t.count}</div>
                <div className="text-[10px] font-mono text-slate-500 truncate">{t.key}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Setup Steps */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 text-xs text-slate-300">
          <h3 className="font-bold text-sm text-white">First-Time Database Setup</h3>
          <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
            <li>
              Open your{" "}
              <a
                href="https://supabase.com/dashboard"
                target="_blank"
                rel="noreferrer"
                className="text-amber-400 hover:underline inline-flex items-center gap-0.5"
              >
                Supabase Dashboard <ExternalLink className="w-3 h-3" />
              </a>{" "}
              → <strong>SQL Editor</strong>.
            </li>
            <li>
              Paste and run the full contents of <code>supabase-schema.sql</code> from your project root (creates all 13 tables with RLS policies).
            </li>
            <li>
              Ensure <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> are also set in Vercel Environment Variables for your live site.
            </li>
            <li>
              Click <strong>Push Local Data to Cloud</strong> above once to migrate any existing browser entries.
            </li>
          </ol>
        </div>
      </main>
    </div>
  );
}
