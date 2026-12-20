"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  BedDouble,
  Plus,
  X,
  Users,
  Building2,
  BookmarkCheck,
  Trash2,
  UserCheck,
  Ban,
  CheckCircle2,
  ArrowRight,
  Phone,
  Pencil,
} from "lucide-react";
import PortalNav from "@/components/portal/PortalNav";
import {
  OperationsStore,
  PGBranch,
  PGRoom,
  Resident,
  BookingToken,
  PortalUser,
} from "@/lib/operations-store";
import { SYNC_EVENT } from "@/lib/supabase-sync";

export default function RoomsAndTokensPage() {
  const [currentUser, setCurrentUser] = useState<PortalUser>(() =>
    OperationsStore.getCurrentUser()
  );
  const [selectedBranch, setSelectedBranch] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<"grid" | "tokens">("grid");
  const [branches, setBranches] = useState<PGBranch[]>([]);
  const [rooms, setRooms] = useState<PGRoom[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [tokens, setTokens] = useState<BookingToken[]>([]);
  const [todayStr, setTodayStr] = useState("");

  // Modals
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [editingRoom, setEditingRoom] = useState<{ room: PGRoom; isAuto: boolean } | null>(null);
  const [editRoomForm, setEditRoomForm] = useState({
    branchId: "palayam-hub",
    roomNo: "",
    floor: "1st Floor",
    roomType: "Twin Sharing" as PGRoom["roomType"],
    capacity: 2,
    baseRent: 6500,
    notes: "",
  });
  const [showAddToken, setShowAddToken] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<BookingToken | null>(null);
  const [convertTarget, setConvertTarget] = useState<BookingToken | null>(null);

  const [roomForm, setRoomForm] = useState({
    branchId: "palayam-hub",
    roomNo: "",
    floor: "1st Floor",
    roomType: "Twin Sharing" as PGRoom["roomType"],
    capacity: 2,
    baseRent: 6500,
    notes: "",
  });

  const [tokenForm, setTokenForm] = useState({
    branchId: "palayam-hub",
    prospectName: "",
    phone: "",
    roomNo: "",
    bedNo: "Bed A",
    tokenAmount: 2000,
    tokenDate: "",
    expectedMoveInDate: "",
    paymentMode: "UPI" as BookingToken["paymentMode"],
    notes: "",
  });

  const [cancelForm, setCancelForm] = useState({
    forfeitedAmount: 0,
    refundedAmount: 0,
    notes: "Prospect cancelled booking.",
  });

  const [convertForm, setConvertForm] = useState({
    monthlyRent: 6500,
    securityDeposit: 5000,
  });

  const loadData = useCallback((branch: string) => {
    setBranches(OperationsStore.getBranches());
    setRooms(OperationsStore.getRooms(branch));
    setResidents(OperationsStore.getResidents(branch));
    setTokens(OperationsStore.getBookingTokens(branch));
  }, []);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    setTodayStr(today);
    setTokenForm((prev) => ({ ...prev, tokenDate: prev.tokenDate || today }));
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

  // Merge configured rooms + auto-discovered rooms from active residents
  const activeResidents = residents.filter((r) => r.status !== "Checked Out");
  const roomKeyMap = new Map<
    string,
    { room: PGRoom; isAuto: boolean; occupants: Resident[]; activeTokens: BookingToken[] }
  >();

  for (const room of rooms) {
    const key = `${room.branchId}__${room.roomNo.toLowerCase()}`;
    roomKeyMap.set(key, { room, isAuto: false, occupants: [], activeTokens: [] });
  }

  for (const res of activeResidents) {
    const key = `${res.branchId}__${res.roomNo.toLowerCase()}`;
    if (!roomKeyMap.has(key)) {
      roomKeyMap.set(key, {
        room: {
          id: `auto-${key}`,
          branchId: res.branchId,
          roomNo: res.roomNo,
          floor: "Auto",
          roomType: "Twin Sharing",
          capacity: 2,
          baseRent: res.monthlyRent || 6500,
        },
        isAuto: true,
        occupants: [],
        activeTokens: [],
      });
    }
    roomKeyMap.get(key)!.occupants.push(res);
  }

  for (const tok of tokens.filter((t) => t.status === "Active" && t.roomNo)) {
    const key = `${tok.branchId}__${(tok.roomNo || "").toLowerCase()}`;
    if (roomKeyMap.has(key)) {
      roomKeyMap.get(key)!.activeTokens.push(tok);
    }
  }

  const gridEntries = Array.from(roomKeyMap.values()).sort((a, b) =>
    a.room.roomNo.localeCompare(b.room.roomNo, undefined, { numeric: true })
  );

  const totalBedsGrid = gridEntries.reduce((sum, e) => sum + e.room.capacity, 0);
  const occupiedBedsGrid = gridEntries.reduce((sum, e) => sum + e.occupants.length, 0);
  const fullRooms = gridEntries.filter((e) => e.occupants.length >= e.room.capacity).length;
  const availableRooms = gridEntries.filter((e) => e.occupants.length === 0).length;

  const activeTokensTotal = tokens
    .filter((t) => t.status === "Active")
    .reduce((sum, t) => sum + Number(t.tokenAmount || 0), 0);
  const forfeitedTotal = tokens
    .filter((t) => t.status === "Cancelled")
    .reduce((sum, t) => sum + Number(t.forfeitedAmount || 0), 0);

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomForm.roomNo.trim()) return;
    OperationsStore.addRoom({
      ...roomForm,
      roomNo: roomForm.roomNo.trim(),
      capacity: Math.max(1, Number(roomForm.capacity)),
      baseRent: Number(roomForm.baseRent),
    });
    setShowAddRoom(false);
    setRoomForm({
      branchId: selectedBranch !== "all" ? selectedBranch : "palayam-hub",
      roomNo: "",
      floor: "1st Floor",
      roomType: "Twin Sharing",
      capacity: 2,
      baseRent: 6500,
      notes: "",
    });
    loadData(selectedBranch);
  };

  const handleDeleteRoom = (id: string) => {
    if (!confirm("Remove this room card from the grid?")) return;
    OperationsStore.deleteRoom(id);
    loadData(selectedBranch);
  };

  const openEditRoom = (room: PGRoom, isAuto: boolean) => {
    setEditingRoom({ room, isAuto });
    setEditRoomForm({
      branchId: room.branchId,
      roomNo: room.roomNo,
      floor: isAuto ? "1st Floor" : room.floor,
      roomType: room.roomType,
      capacity: room.capacity,
      baseRent: room.baseRent,
      notes: room.notes || "",
    });
  };

  const handleSaveEditRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoom || !editRoomForm.roomNo.trim()) return;
    const payload = {
      branchId: editRoomForm.branchId,
      roomNo: editRoomForm.roomNo.trim(),
      floor: editRoomForm.floor.trim() || "Ground Floor",
      roomType: editRoomForm.roomType,
      capacity: Math.max(1, Number(editRoomForm.capacity) || 1),
      baseRent: Number(editRoomForm.baseRent) || 0,
      notes: editRoomForm.notes.trim(),
    };
    if (editingRoom.isAuto) {
      OperationsStore.addRoom(payload);
    } else {
      OperationsStore.updateRoom(editingRoom.room.id, payload);
    }
    setEditingRoom(null);
    loadData(selectedBranch);
  };

  const handleCreateToken = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenForm.prospectName.trim() || !tokenForm.phone.trim()) return;
    OperationsStore.addBookingToken({
      ...tokenForm,
      prospectName: tokenForm.prospectName.trim(),
      phone: tokenForm.phone.trim(),
      tokenDate: tokenForm.tokenDate || todayStr,
      tokenAmount: Number(tokenForm.tokenAmount),
      status: "Active",
    });
    setShowAddToken(false);
    setTokenForm({
      branchId: selectedBranch !== "all" ? selectedBranch : "palayam-hub",
      prospectName: "",
      phone: "",
      roomNo: "",
      bedNo: "Bed A",
      tokenAmount: 2000,
      tokenDate: todayStr,
      expectedMoveInDate: "",
      paymentMode: "UPI",
      notes: "",
    });
    loadData(selectedBranch);
  };

  const handleConfirmCancel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    OperationsStore.cancelBookingToken(
      cancelTarget.id,
      Number(cancelForm.forfeitedAmount),
      Number(cancelForm.refundedAmount),
      cancelForm.notes
    );
    setCancelTarget(null);
    loadData(selectedBranch);
  };

  const handleConfirmConvert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertTarget) return;
    OperationsStore.convertTokenToResident(
      convertTarget.id,
      Number(convertForm.monthlyRent),
      Number(convertForm.securityDeposit)
    );
    setConvertTarget(null);
    loadData(selectedBranch);
    alert(`${convertTarget.prospectName} converted to an active resident!`);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <PortalNav
        selectedBranch={selectedBranch}
        onBranchChange={(b) => setSelectedBranch(b)}
        currentUser={currentUser}
        onUserChange={setCurrentUser}
      />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <BedDouble className="w-6 h-6 text-amber-400" />
              <span>Rooms Grid &amp; Booking Tokens</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Visual bed occupancy per room and advance booking token / cancellation tracking.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {activeTab === "grid" ? (
              <button
                onClick={() => {
                  setRoomForm((prev) => ({
                    ...prev,
                    branchId: selectedBranch !== "all" ? selectedBranch : "palayam-hub",
                  }));
                  setShowAddRoom(true);
                }}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Room</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  setTokenForm((prev) => ({
                    ...prev,
                    branchId: selectedBranch !== "all" ? selectedBranch : "palayam-hub",
                  }));
                  setShowAddToken(true);
                }}
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>New Booking Token</span>
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl p-1 w-fit">
          <button
            onClick={() => setActiveTab("grid")}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === "grid"
                ? "bg-amber-500 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <BedDouble className="w-4 h-4" />
            <span>Room / Bed Grid ({gridEntries.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("tokens")}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === "tokens"
                ? "bg-emerald-500 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <BookmarkCheck className="w-4 h-4" />
            <span>Booking Tokens ({tokens.filter((t) => t.status === "Active").length})</span>
          </button>
        </div>

        {activeTab === "grid" ? (
          <>
            {/* KPI Bar */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] text-slate-400">Total Rooms</p>
                <p className="text-2xl font-bold text-white mt-1">{gridEntries.length}</p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] text-slate-400">Beds Occupied / Grid</p>
                <p className="text-2xl font-bold text-amber-400 mt-1">
                  {occupiedBedsGrid} / {totalBedsGrid}
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] text-slate-400">Completely Vacant</p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">{availableRooms}</p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] text-slate-400">Full Rooms</p>
                <p className="text-2xl font-bold text-rose-400 mt-1">{fullRooms}</p>
              </div>
            </div>

            {/* Color Legend */}
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Available
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Partially Filled
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Full
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> Token Reserved
              </span>
            </div>

            {gridEntries.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center">
                <BedDouble className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-300">No rooms configured yet</p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Add rooms (e.g. 101, 102, 201) with bed capacity to see a live color-coded vacancy grid. Rooms with active residents also appear automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {gridEntries.map(({ room, isAuto, occupants, activeTokens }) => {
                  const used = occupants.length;
                  const cap = Math.max(room.capacity, used);
                  const state =
                    used === 0 ? "Available" : used >= cap ? "Full" : "Partial";
                  const borderColor =
                    state === "Available"
                      ? "border-emerald-500/40"
                      : state === "Full"
                      ? "border-rose-500/40"
                      : "border-amber-500/40";
                  const badgeStyle =
                    state === "Available"
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                      : state === "Full"
                      ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
                      : "bg-amber-500/15 text-amber-300 border-amber-500/30";

                  const emptySlots = Math.max(0, cap - used - activeTokens.length);

                  return (
                    <div
                      key={`${room.branchId}-${room.roomNo}`}
                      className={`bg-slate-900 border ${borderColor} rounded-2xl p-4 flex flex-col justify-between gap-3`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-black text-white">
                              Room {room.roomNo}
                            </h3>
                            <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <Building2 className="w-3 h-3 text-amber-400" />
                              {branchNameFor(room.branchId)}
                            </p>
                          </div>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badgeStyle}`}>
                            {state} ({used}/{cap})
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-500 mt-1.5">
                          {room.floor} • {room.roomType} • ₹{room.baseRent.toLocaleString("en-IN")}/bed
                        </p>

                        {/* Bed Slots */}
                        <div className="mt-3 space-y-1.5">
                          {occupants.map((occ) => (
                            <div
                              key={occ.id}
                              className="flex items-center justify-between text-[11px] bg-slate-950/70 border border-slate-800 rounded-lg px-2.5 py-1.5"
                            >
                              <span className="font-semibold text-slate-200 truncate">
                                {occ.bedNo}: {occ.name}
                              </span>
                              <span
                                className={`text-[10px] font-bold ml-2 shrink-0 ${
                                  occ.status === "Notice"
                                    ? "text-amber-400"
                                    : occ.status === "On Hold"
                                    ? "text-sky-400"
                                    : "text-emerald-400"
                                }`}
                              >
                                {occ.status}
                              </span>
                            </div>
                          ))}

                          {activeTokens.map((tok) => (
                            <div
                              key={tok.id}
                              className="flex items-center justify-between text-[11px] bg-sky-500/10 border border-sky-500/30 rounded-lg px-2.5 py-1.5"
                            >
                              <span className="font-semibold text-sky-300 truncate">
                                Reserved: {tok.prospectName}
                              </span>
                              <span className="text-[10px] font-bold text-sky-400 ml-2 shrink-0">
                                Token ₹{tok.tokenAmount}
                              </span>
                            </div>
                          ))}

                          {Array.from({ length: emptySlots }).map((_, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between text-[11px] bg-emerald-500/5 border border-dashed border-emerald-500/30 rounded-lg px-2.5 py-1.5 text-emerald-400/80"
                            >
                              <span>Vacant Bed</span>
                              <span>Open</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-[11px]">
                        <Link
                          href="/portal/residents"
                          className="text-amber-400 hover:underline flex items-center gap-1 font-semibold"
                        >
                          <Users className="w-3 h-3" /> Residents <ArrowRight className="w-3 h-3" />
                        </Link>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openEditRoom(room, isAuto)}
                            className="text-slate-300 hover:text-amber-300 bg-slate-800/80 hover:bg-slate-800 border border-slate-700 px-2 py-1 rounded-lg flex items-center gap-1 font-semibold cursor-pointer transition"
                            title="Edit room details"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          {!isAuto && (
                            <button
                              onClick={() => handleDeleteRoom(room.id)}
                              className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                              title="Delete room"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* Booking Tokens Tab */
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] text-slate-400">Active Tokens Held</p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">
                  ₹{activeTokensTotal.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] text-slate-400">Forfeited (Cancelled)</p>
                <p className="text-2xl font-bold text-amber-400 mt-1">
                  ₹{forfeitedTotal.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] text-slate-400">Total Token Bookings</p>
                <p className="text-2xl font-bold text-white mt-1">{tokens.length}</p>
              </div>
            </div>

            {tokens.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center">
                <BookmarkCheck className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-300">No booking tokens yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Record advance booking tokens to hold beds and track forfeited vs. refunded amounts if a booking is cancelled.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {tokens.map((tok) => (
                  <div
                    key={tok.id}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-bold text-white text-base">{tok.prospectName}</h3>
                          <p className="text-[11px] text-slate-400 flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {tok.phone}
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            tok.status === "Active"
                              ? "bg-sky-500/15 text-sky-300 border-sky-500/30"
                              : tok.status === "Converted"
                              ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                              : "bg-rose-500/15 text-rose-400 border-rose-500/30"
                          }`}
                        >
                          {tok.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs bg-slate-950/60 border border-slate-800 rounded-xl p-2.5">
                        <div>
                          <span className="text-[10px] text-slate-500 block">Token Amount</span>
                          <span className="font-bold text-emerald-400">
                            ₹{tok.tokenAmount.toLocaleString("en-IN")}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block">Branch / Room</span>
                          <span className="font-semibold text-slate-200">
                            {branchNameFor(tok.branchId)}
                            {tok.roomNo ? ` • ${tok.roomNo}` : ""}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block">Token Date</span>
                          <span className="text-slate-300">{tok.tokenDate}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block">Move-In</span>
                          <span className="text-slate-300">{tok.expectedMoveInDate || "TBD"}</span>
                        </div>
                      </div>

                      {tok.status === "Cancelled" && (
                        <div className="text-[11px] bg-rose-500/10 border border-rose-500/20 rounded-xl p-2.5 text-rose-200">
                          Forfeited: <strong>₹{tok.forfeitedAmount || 0}</strong> • Refunded:{" "}
                          <strong>₹{tok.refundedAmount || 0}</strong> ({tok.cancellationDate})
                        </div>
                      )}
                      {tok.notes && <p className="text-[11px] text-slate-400">{tok.notes}</p>}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
                      {tok.status === "Active" && (
                        <>
                          <button
                            onClick={() => {
                              setConvertTarget(tok);
                              setConvertForm({ monthlyRent: 6500, securityDeposit: 5000 });
                            }}
                            className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" /> Convert
                          </button>
                          <button
                            onClick={() => {
                              setCancelTarget(tok);
                              setCancelForm({
                                forfeitedAmount: tok.tokenAmount,
                                refundedAmount: 0,
                                notes: "Booking cancelled by prospect.",
                              });
                            }}
                            className="flex-1 bg-rose-950/80 hover:bg-rose-900/80 text-rose-300 border border-rose-500/30 text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" /> Cancel
                          </button>
                        </>
                      )}
                      {tok.status === "Converted" && (
                        <span className="text-xs text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Admitted as Resident
                        </span>
                      )}
                      <button
                        onClick={() => {
                          if (confirm("Delete this booking token record?")) {
                            OperationsStore.deleteBookingToken(tok.id);
                            loadData(selectedBranch);
                          }
                        }}
                        className="ml-auto p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Add Room Modal */}
      {showAddRoom && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 relative">
            <button onClick={() => setShowAddRoom(false)} className="absolute top-5 right-5 text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-bold text-white mb-4">Add Room to Grid</h2>
            <form onSubmit={handleCreateRoom} className="space-y-3">
              <select
                value={roomForm.branchId}
                onChange={(e) => setRoomForm({ ...roomForm, branchId: e.target.value })}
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
                  placeholder="Room No (e.g. 101)"
                  value={roomForm.roomNo}
                  onChange={(e) => setRoomForm({ ...roomForm, roomNo: e.target.value })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="Floor (e.g. 1st Floor)"
                  value={roomForm.floor}
                  onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={roomForm.roomType}
                  onChange={(e) => setRoomForm({ ...roomForm, roomType: e.target.value as PGRoom["roomType"] })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                >
                  <option value="Single">Single</option>
                  <option value="Twin Sharing">Twin Sharing</option>
                  <option value="Triple Sharing">Triple Sharing</option>
                  <option value="Four Sharing">Four Sharing</option>
                  <option value="Dormitory">Dormitory</option>
                </select>
                <input
                  type="number"
                  min={1}
                  placeholder="Capacity (Beds)"
                  value={roomForm.capacity}
                  onChange={(e) => setRoomForm({ ...roomForm, capacity: Number(e.target.value) })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
                />
              </div>
              <input
                type="number"
                placeholder="Base Rent per Bed (₹)"
                value={roomForm.baseRent}
                onChange={(e) => setRoomForm({ ...roomForm, baseRent: Number(e.target.value) })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
              />
              <button type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2.5 rounded-xl text-sm cursor-pointer">
                Save Room
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Room Modal */}
      {editingRoom && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 relative">
            <button onClick={() => setEditingRoom(null)} className="absolute top-5 right-5 text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-1">
              <Pencil className="w-4 h-4 text-amber-400" />
              <span>Edit Room {editingRoom.room.roomNo}</span>
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              {editingRoom.isAuto
                ? "This room was auto-detected from active residents. Saving will save your custom floor, type, capacity, and rent to Supabase."
                : "Update room details. Changes sync automatically to Supabase."}
            </p>
            <form onSubmit={handleSaveEditRoom} className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">PG Branch</label>
                <select
                  value={editRoomForm.branchId}
                  onChange={(e) => setEditRoomForm({ ...editRoomForm, branchId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Room No *</label>
                  <input
                    type="text"
                    required
                    value={editRoomForm.roomNo}
                    onChange={(e) => setEditRoomForm({ ...editRoomForm, roomNo: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Floor</label>
                  <input
                    type="text"
                    value={editRoomForm.floor}
                    onChange={(e) => setEditRoomForm({ ...editRoomForm, floor: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Room Type</label>
                  <select
                    value={editRoomForm.roomType}
                    onChange={(e) => setEditRoomForm({ ...editRoomForm, roomType: e.target.value as PGRoom["roomType"] })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                  >
                    <option value="Single">Single</option>
                    <option value="Twin Sharing">Twin Sharing</option>
                    <option value="Triple Sharing">Triple Sharing</option>
                    <option value="Four Sharing">Four Sharing</option>
                    <option value="Dormitory">Dormitory</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Capacity (Beds)</label>
                  <input
                    type="number"
                    min={1}
                    value={editRoomForm.capacity}
                    onChange={(e) => setEditRoomForm({ ...editRoomForm, capacity: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">Base Rent per Bed (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={editRoomForm.baseRent}
                  onChange={(e) => setEditRoomForm({ ...editRoomForm, baseRent: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={editRoomForm.notes}
                  onChange={(e) => setEditRoomForm({ ...editRoomForm, notes: e.target.value })}
                  placeholder="e.g. Attached bathroom, AC, balcony..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRoom(null)}
                  className="px-4 py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-5 py-2 rounded-xl text-sm cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Token Modal */}
      {showAddToken && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 relative">
            <button onClick={() => setShowAddToken(false)} className="absolute top-5 right-5 text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-bold text-white mb-4">Record Booking Token</h2>
            <form onSubmit={handleCreateToken} className="space-y-3">
              <select
                value={tokenForm.branchId}
                onChange={(e) => setTokenForm({ ...tokenForm, branchId: e.target.value })}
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
                  placeholder="Prospect Name"
                  value={tokenForm.prospectName}
                  onChange={(e) => setTokenForm({ ...tokenForm, prospectName: e.target.value })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
                />
                <input
                  type="tel"
                  required
                  placeholder="Phone Number"
                  value={tokenForm.phone}
                  onChange={(e) => setTokenForm({ ...tokenForm, phone: e.target.value })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Room No (Optional)"
                  value={tokenForm.roomNo}
                  onChange={(e) => setTokenForm({ ...tokenForm, roomNo: e.target.value })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
                />
                <input
                  type="number"
                  required
                  placeholder="Token Amount (₹)"
                  value={tokenForm.tokenAmount}
                  onChange={(e) => setTokenForm({ ...tokenForm, tokenAmount: Number(e.target.value) })}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-slate-400">Token Date</label>
                  <input
                    type="date"
                    value={tokenForm.tokenDate}
                    onChange={(e) => setTokenForm({ ...tokenForm, tokenDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400">Expected Move-In</label>
                  <input
                    type="date"
                    value={tokenForm.expectedMoveInDate}
                    onChange={(e) => setTokenForm({ ...tokenForm, expectedMoveInDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
              <button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 rounded-xl text-sm cursor-pointer">
                Save Token Booking
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Token Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 relative">
            <button onClick={() => setCancelTarget(null)} className="absolute top-5 right-5 text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-bold text-white mb-1">Cancel Booking Token</h2>
            <p className="text-xs text-slate-400 mb-4">
              {cancelTarget.prospectName} • Token Paid: ₹{cancelTarget.tokenAmount}
            </p>
            <form onSubmit={handleConfirmCancel} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300">Forfeited (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={cancelForm.forfeitedAmount}
                    onChange={(e) => {
                      const forfeited = Number(e.target.value);
                      setCancelForm({
                        ...cancelForm,
                        forfeitedAmount: forfeited,
                        refundedAmount: Math.max(0, cancelTarget.tokenAmount - forfeited),
                      });
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300">Refunded (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={cancelForm.refundedAmount}
                    onChange={(e) => setCancelForm({ ...cancelForm, refundedAmount: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <textarea
                rows={2}
                value={cancelForm.notes}
                onChange={(e) => setCancelForm({ ...cancelForm, notes: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
              <button type="submit" className="w-full bg-rose-600 hover:bg-rose-500 text-white font-bold py-2.5 rounded-xl text-sm cursor-pointer">
                Confirm Cancellation
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Convert Token Modal */}
      {convertTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 relative">
            <button onClick={() => setConvertTarget(null)} className="absolute top-5 right-5 text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-bold text-white mb-1">Convert to Resident</h2>
            <p className="text-xs text-slate-400 mb-4">
              {convertTarget.prospectName} • Token ₹{convertTarget.tokenAmount} will count as Advance Paid.
            </p>
            <form onSubmit={handleConfirmConvert} className="space-y-3">
              <div>
                <label className="text-xs text-slate-300">Monthly Rent (₹)</label>
                <input
                  type="number"
                  value={convertForm.monthlyRent}
                  onChange={(e) => setConvertForm({ ...convertForm, monthlyRent: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-300">Total Agreed Security Deposit (₹)</label>
                <input
                  type="number"
                  value={convertForm.securityDeposit}
                  onChange={(e) => setConvertForm({ ...convertForm, securityDeposit: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 rounded-xl text-sm cursor-pointer">
                Admit Resident
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
