"use client";

import React, { useState, useEffect } from "react";
import {
  CalendarCheck,
  Plus,
  MessageCircle,
  Phone,
  Clock,
  CheckCircle2,
  Circle,
  Trash2,
  X,
  Building2,
  Sparkles,
} from "lucide-react";
import PortalNav from "@/components/portal/PortalNav";
import {
  OperationsStore,
  PGBranch,
  PortalUser,
  StaffSchedule,
  WEEKDAYS,
  Weekday,
} from "@/lib/operations-store";

export default function StaffRosterPage() {
  const [currentUser, setCurrentUser] = useState<PortalUser>(() =>
    OperationsStore.getCurrentUser()
  );
  const [selectedBranch, setSelectedBranch] = useState<string>("all");
  const [branches, setBranches] = useState<PGBranch[]>([]);
  const [schedules, setSchedules] = useState<StaffSchedule[]>([]);
  const [dayFilter, setDayFilter] = useState<"all" | "today" | Weekday>("today");
  const [showAddModal, setShowAddModal] = useState(false);

  const [todayStr, setTodayStr] = useState<string>("");
  const [todayWeekday, setTodayWeekday] = useState<Weekday>("Mon");

  useEffect(() => {
    const now = new Date();
    setTodayStr(now.toISOString().slice(0, 10));
    setTodayWeekday(WEEKDAYS[now.getDay()]);
  }, []);

  const [formData, setFormData] = useState({
    staffName: "",
    role: "Cleaning Staff",
    phone: "",
    whatsapp: "",
    branchId: "palayam-hub",
    days: ["Mon", "Wed", "Fri"] as Weekday[],
    timeSlot: "09:00 AM - 12:00 PM",
    tasks: "Common areas, bathrooms, corridors & waste disposal",
    notes: "",
  });

  useEffect(() => {
    setBranches(OperationsStore.getBranches());
    if (currentUser.role === "STAFF_CARETAKER" && currentUser.assignedBranchId) {
      setSelectedBranch(currentUser.assignedBranchId);
      loadSchedules(currentUser.assignedBranchId);
    } else {
      loadSchedules(selectedBranch);
    }
  }, [selectedBranch, currentUser]);

  const loadSchedules = (branch: string) => {
    setBranches(OperationsStore.getBranches());
    setSchedules(OperationsStore.getStaffSchedules(branch));
  };

  const handleBranchChange = (branchId: string) => {
    setSelectedBranch(branchId);
    loadSchedules(branchId);
  };

  const handleUserChange = (user: PortalUser) => {
    setCurrentUser(user);
  };

  const toggleDayInForm = (day: Weekday) => {
    setFormData((prev) => ({
      ...prev,
      days: prev.days.includes(day)
        ? prev.days.filter((d) => d !== day)
        : [...prev.days, day],
    }));
  };

  const handleCreateSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.staffName.trim() || !formData.phone.trim()) {
      alert("Please enter Staff Name and Phone Number.");
      return;
    }
    if (formData.days.length === 0) {
      alert("Please select at least one duty day.");
      return;
    }
    const cleanPhone = (formData.whatsapp || formData.phone).replace(/\D/g, "");
    const whatsapp = cleanPhone.startsWith("91") ? cleanPhone : `91${cleanPhone}`;

    OperationsStore.addStaffSchedule({
      staffName: formData.staffName.trim(),
      role: formData.role.trim() || "Cleaning Staff",
      phone: formData.phone.trim(),
      whatsapp,
      branchId: formData.branchId,
      days: formData.days,
      timeSlot: formData.timeSlot.trim() || "09:00 AM - 12:00 PM",
      tasks: formData.tasks.trim(),
      notes: formData.notes.trim(),
      active: true,
    });

    setShowAddModal(false);
    setFormData({
      staffName: "",
      role: "Cleaning Staff",
      phone: "",
      whatsapp: "",
      branchId: selectedBranch !== "all" ? selectedBranch : "palayam-hub",
      days: ["Mon", "Wed", "Fri"],
      timeSlot: "09:00 AM - 12:00 PM",
      tasks: "Common areas, bathrooms, corridors & waste disposal",
      notes: "",
    });
    loadSchedules(selectedBranch);
  };

  const handleToggleDone = (id: string) => {
    OperationsStore.toggleStaffDutyDone(id, todayStr);
    loadSchedules(selectedBranch);
  };

  const handleToggleActive = (s: StaffSchedule) => {
    OperationsStore.updateStaffSchedule(s.id, { active: !s.active });
    loadSchedules(selectedBranch);
  };

  const handleDelete = (id: string) => {
    if (!confirm("Delete this staff schedule?")) return;
    OperationsStore.deleteStaffSchedule(id);
    loadSchedules(selectedBranch);
  };

  const branchNameFor = (branchId: string) =>
    branches.find((b) => b.id === branchId)?.name.replace("Amanuro Stays - ", "") ||
    branchId;

  const buildWhatsAppLink = (s: StaffSchedule) => {
    const clean = (s.whatsapp || s.phone).replace(/\D/g, "");
    const waNumber = clean.startsWith("91") ? clean : `91${clean}`;
    const branch = branchNameFor(s.branchId);
    const msg = `Hi ${s.staffName}, reminder for your ${s.role} duty at *${branch}* (${s.timeSlot}). Tasks: ${s.tasks || "Regular cleaning & maintenance"}. Please confirm once done.`;
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`;
  };

  const todayList = schedules.filter(
    (s) => s.active && s.days.includes(todayWeekday)
  );
  const doneTodayCount = todayList.filter((s) =>
    (s.lastCompletedDates || []).includes(todayStr)
  ).length;

  const filteredSchedules = schedules.filter((s) => {
    if (dayFilter === "all") return true;
    if (dayFilter === "today") return s.days.includes(todayWeekday);
    return s.days.includes(dayFilter);
  });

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
              <CalendarCheck className="w-6 h-6 text-sky-400" />
              <span>Staff Roster & Cleaning Reminders</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Assign cleaning staff & employees to PG branches by weekday, track daily completion, and send one-click WhatsApp reminders.
            </p>
          </div>
          <button
            onClick={() => {
              setFormData((prev) => ({
                ...prev,
                branchId: selectedBranch !== "all" ? selectedBranch : "palayam-hub",
              }));
              setShowAddModal(true);
            }}
            className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 shadow-lg shadow-sky-500/20 transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Staff Schedule</span>
          </button>
        </div>

        {/* Today's KPI Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400">Today</p>
            <p className="text-xl font-bold text-white mt-1">
              {todayWeekday}, {todayStr}
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400">Due Today</p>
            <p className="text-2xl font-bold text-sky-400 mt-1">
              {todayList.length}
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400">Completed Today</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">
              {doneTodayCount} / {todayList.length}
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <p className="text-[11px] text-slate-400">Total Roster Entries</p>
            <p className="text-2xl font-bold text-white mt-1">
              {schedules.length}
            </p>
          </div>
        </div>

        {/* Weekday Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {[
            { id: "today", label: `Today (${todayWeekday})` },
            { id: "all", label: "All Days" },
            ...WEEKDAYS.map((d) => ({ id: d, label: d })),
          ].map((pill) => (
            <button
              key={pill.id}
              onClick={() => setDayFilter(pill.id as "all" | "today" | Weekday)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                dayFilter === pill.id
                  ? "bg-sky-500 text-slate-950"
                  : "bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* Schedule Cards */}
        {filteredSchedules.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center">
            <Sparkles className="w-8 h-8 text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-300">
              {schedules.length === 0
                ? "No staff schedules added yet"
                : "No staff scheduled for the selected day"}
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Add cleaning staff, housekeepers, or caretakers with their assigned PG hub and visit days to get daily reminders.
            </p>
            {schedules.length === 0 && (
              <button
                onClick={() => setShowAddModal(true)}
                className="mt-4 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add First Staff Schedule
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSchedules.map((s) => {
              const isScheduledToday = s.days.includes(todayWeekday);
              const isDoneToday = (s.lastCompletedDates || []).includes(todayStr);
              return (
                <div
                  key={s.id}
                  className={`bg-slate-900 border rounded-2xl p-4 flex flex-col justify-between gap-3 ${
                    !s.active
                      ? "border-slate-800 opacity-60"
                      : isDoneToday
                      ? "border-emerald-500/40"
                      : isScheduledToday
                      ? "border-sky-500/50"
                      : "border-slate-800"
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-sky-400">
                          {s.role}
                        </span>
                        <h3 className="text-base font-bold text-white">
                          {s.staffName}
                        </h3>
                        <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Building2 className="w-3 h-3 text-amber-400" />
                          {branchNameFor(s.branchId)}
                        </p>
                      </div>
                      {isScheduledToday && s.active && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isDoneToday
                              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                              : "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                          }`}
                        >
                          {isDoneToday ? "Done Today" : "Due Today"}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      <span>{s.timeSlot}</span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {WEEKDAYS.map((d) => {
                        const activeDay = s.days.includes(d);
                        return (
                          <span
                            key={d}
                            className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                              activeDay
                                ? d === todayWeekday
                                  ? "bg-sky-500 text-slate-950"
                                  : "bg-slate-800 text-slate-200 border border-slate-700"
                                : "text-slate-600"
                            }`}
                          >
                            {d}
                          </span>
                        );
                      })}
                    </div>

                    {s.tasks && (
                      <p className="text-xs text-slate-400 bg-slate-950/60 border border-slate-800 rounded-xl p-2.5">
                        {s.tasks}
                      </p>
                    )}

                    <div className="flex items-center gap-3 text-[11px] text-slate-400">
                      <a
                        href={`tel:${s.phone}`}
                        className="flex items-center gap-1 hover:text-white transition"
                      >
                        <Phone className="w-3 h-3" /> {s.phone}
                      </a>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-800">
                    <button
                      onClick={() => handleToggleDone(s.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        isDoneToday
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : "bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                      }`}
                    >
                      {isDoneToday ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Circle className="w-3.5 h-3.5" />
                      )}
                      <span>{isDoneToday ? "Done" : "Mark Done"}</span>
                    </button>

                    <a
                      href={buildWhatsAppLink(s)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-3 py-1.5 rounded-xl text-xs transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp Remind</span>
                    </a>

                    <button
                      onClick={() => handleToggleActive(s)}
                      className="px-2 py-1.5 rounded-xl text-[10px] text-slate-400 hover:text-white bg-slate-800 border border-slate-700 cursor-pointer"
                      title={s.active ? "Pause schedule" : "Resume schedule"}
                    >
                      {s.active ? "Pause" : "On"}
                    </button>

                    <button
                      onClick={() => handleDelete(s.id)}
                      className="p-1.5 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                      title="Delete schedule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Add Staff Schedule Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowAddModal(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-sky-400" />
              <span>Add Staff Schedule</span>
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Set assigned PG branch, visit days, and tasks for reminders.
            </p>

            <form onSubmit={handleCreateSchedule} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Staff Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.staffName}
                    onChange={(e) =>
                      setFormData({ ...formData, staffName: e.target.value })
                    }
                    placeholder="e.g. Latha"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Role
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) =>
                      setFormData({ ...formData, role: e.target.value })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
                  >
                    <option value="Cleaning Staff">Cleaning Staff</option>
                    <option value="Housekeeping">Housekeeping</option>
                    <option value="Caretaker">Caretaker</option>
                    <option value="Cook / Mess Staff">Cook / Mess Staff</option>
                    <option value="Maintenance">Maintenance</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Assigned PG Branch *
                </label>
                <select
                  value={formData.branchId}
                  onChange={(e) =>
                    setFormData({ ...formData, branchId: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Phone / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    placeholder="+91 98..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Time Slot
                  </label>
                  <input
                    type="text"
                    value={formData.timeSlot}
                    onChange={(e) =>
                      setFormData({ ...formData, timeSlot: e.target.value })
                    }
                    placeholder="09:00 AM - 12:00 PM"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Duty Days *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS.map((day) => {
                    const selected = formData.days.includes(day);
                    return (
                      <button
                        type="button"
                        key={day}
                        onClick={() => toggleDayInForm(day)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                          selected
                            ? "bg-sky-500 text-slate-950 border-sky-400"
                            : "bg-slate-950 text-slate-400 border-slate-800 hover:text-white"
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Tasks / Checklist
                </label>
                <textarea
                  rows={2}
                  value={formData.tasks}
                  onChange={(e) =>
                    setFormData({ ...formData, tasks: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-xs sm:text-sm transition cursor-pointer"
                >
                  Save Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
