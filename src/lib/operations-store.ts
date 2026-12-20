// Amanuro Operations Store & Supabase Data Layer
import {
  upsertRowAsync,
  deleteRowAsync,
  pullAllFromSupabase,
  pushAllToSupabase,
  type SyncResult,
} from "./supabase-sync";

export type UserRole = "PARTNER_OWNER" | "STAFF_CARETAKER";

export interface PortalUser {
  id: string;
  username: string; // e.g. "admin", "palayam.staff"
  email: string;
  password?: string; // Stored password / PIN
  name: string;
  role: UserRole;
  assignedBranchId?: string; // Optional for staff
}

export const DEFAULT_HOUSE_RULES = [
  "Monthly rent is payable on or before the 5th of every month via UPI / Bank Transfer / Cash.",
  "A minimum 30-day prior notice is mandatory before vacating for full security deposit refund.",
  "Valid government photo ID (Aadhaar / Passport / DL) is mandatory for Kerala Police verification.",
  "Smoking, alcohol, illegal substances, and loud disturbances inside premises are strictly prohibited.",
  "Residents are responsible for property fittings; any damage cost will be deducted from the deposit.",
  "Visitors are restricted to designated common areas during permitted hours only.",
].join("\n");

export interface PGBranch {
  id: string;
  name: string;
  locality: string;
  address?: string;
  phone?: string;
  totalBeds: number;
  status: "Active" | "Coming Soon";
  houseRules?: string; // Newline-separated list of branch-specific house rules
}

export interface TransferRecord {
  date: string;
  fromBranchId: string;
  fromRoom: string;
  fromBed: string;
  toBranchId: string;
  toRoom: string;
  toBed: string;
  notes?: string;
}

export interface Resident {
  id: string;
  branchId: string;
  name: string;
  phone: string;
  whatsapp: string;
  roomNo: string;
  bedNo: string;
  admissionDate: string; // YYYY-MM-DD
  monthlyRent: number;
  securityDeposit: number; // Agreed advance/deposit
  advancePaid: number; // Actual advance collected
  advanceStatus?: "Paid" | "Partial" | "Pending" | "Refunded" | "Adjusted";
  advanceDate?: string;
  status: "Active" | "Notice" | "On Hold" | "Checked Out";
  idProofUrl?: string; // photo/scan of ID card
  idType?: string; // e.g. "Aadhaar Card", "Driving License", "Passport", "Voter ID"
  idNumber?: string; // e.g. "9876 5432 1098"
  permanentAddress?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  workplaceOrCollege?: string;
  bloodGroup?: string;
  onNotice?: boolean;
  noticeDate?: string;
  expectedCheckoutDate?: string;
  actualCheckoutDate?: string;
  holdStartDate?: string;
  holdReason?: string;
  agreementAccepted?: boolean;
  agreementAcceptedAt?: string;
  agreementSignature?: string;
  transferHistory?: TransferRecord[];
  depositRefunded?: number;
  depositDeductions?: number;
  depositSettlementDate?: string;
  depositSettlementNotes?: string;
  notes?: string;
  lastPaymentDate?: string;
  lastPaidMonth?: string;
  paymentStatus?: "Paid" | "Partial" | "Pending" | "Overdue" | "On Hold";
}

export type TicketCategory =
  | "Wi-Fi & Internet"
  | "Plumbing & Water"
  | "Electrical & Geyser"
  | "Room & Bathroom Cleaning"
  | "Bed, Furniture & Lock"
  | "Noise, Common Area & Others";

export interface MaintenanceTicket {
  id: string; // e.g. "TKT-1042"
  branchId: string;
  roomNo: string;
  bedNo?: string;
  residentName: string;
  residentPhone: string;
  category: TicketCategory;
  urgency: "Normal" | "Urgent";
  description: string;
  photoUrl?: string;
  status: "Reported" | "In Progress" | "Resolved";
  reportedDate: string; // YYYY-MM-DD
  reportedTime?: string;
  assignedTo?: string;
  resolvedDate?: string;
  repairCost?: number;
  resolutionNotes?: string;
  expenseId?: string;
}

export interface OnboardingApplication {
  id: string; // e.g. "APP-8291"
  branchId: string;
  name: string;
  phone: string;
  whatsapp: string;
  permanentAddress: string;
  workplaceOrCollege: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  bloodGroup?: string;
  idType: "Aadhaar Card" | "Driving License" | "Passport" | "Voter ID";
  idNumber: string;
  idPhotoUrl?: string;
  roomPreference?: string;
  plannedMoveInDate: string;
  status: "Pending Review" | "Approved" | "Declined";
  submittedAt: string;
  assignedRoomNo?: string;
  assignedBedNo?: string;
  monthlyRent?: number;
  securityDeposit?: number;
  advancePaid?: number;
  rulesAccepted?: boolean;
  rulesAcceptedAt?: string;
  signatureName?: string;
  notes?: string;
}

export interface RentPayment {
  id: string;
  residentId: string;
  residentName: string;
  branchId: string;
  amount: number;
  paymentDate: string;
  monthFor: string;
  paymentMode: "UPI" | "Cash" | "Bank Transfer";
  transactionRef?: string;
  notes?: string;
  isPartial?: boolean;
  balanceRemaining?: number;
  recordedBy?: string;
}

export interface AdvanceRecord {
  id: string;
  residentId: string;
  residentName: string;
  branchId: string;
  type: "COLLECTED" | "REFUNDED" | "ADJUSTED_TO_RENT";
  amount: number;
  date: string;
  paymentMode: "UPI" | "Cash" | "Bank Transfer";
  transactionRef?: string;
  notes?: string;
  recordedBy?: string;
}

export const EXPENSE_CATEGORIES = [
  "Mess & Groceries",
  "Electricity (KSEB)",
  "Water & Sanitation",
  "Maintenance & Repairs",
  "Building Rent / Lease",
  "Staff Salaries",
  "WiFi & Internet",
  "Housekeeping & Waste",
  "Miscellaneous",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Expense {
  id: string;
  branchId: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  paidTo: string;
  description: string;
  receiptUrl?: string;
  recordedBy?: string;
}

export interface RecurringBill {
  id: string;
  branchId: string;
  category: ExpenseCategory;
  provider: string; // e.g. "KSEB", "Kerala Vision Wi-Fi", "KWA Water"
  accountRef?: string; // Consumer no. / Subscriber ID
  expectedAmount: number;
  dueDay: number; // 1–28 of each month
  frequency?: "monthly" | "bimonthly"; // monthly (Wi-Fi) or bimonthly (KSEB, Water)
  autoPayEnabled: boolean; // Informational flag (UPI AutoPay / bank mandate)
  paymentMode: "UPI AutoPay" | "Bank Mandate" | "Manual UPI" | "Cash" | "Bank Transfer";
  lastPaidMonth?: string; // YYYY-MM
  lastPaidDate?: string; // YYYY-MM-DD
  notes?: string;
  active: boolean;
}

export const WEEKDAYS = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

export type AttendanceStatus = "Present" | "Absent" | "Half Day" | "Leave";

export interface StaffVerificationRecord {
  verifiedBy: string;
  verifiedAt: string;
  note?: string;
  photoChecked?: boolean;
}

export interface StaffSalaryPayment {
  month: string; // YYYY-MM
  amount: number;
  paidDate: string; // YYYY-MM-DD
  mode: "UPI" | "Cash" | "Bank Transfer";
  notes?: string;
}

export interface StaffSchedule {
  id: string;
  staffName: string;
  role: string; // e.g. "Cleaning Staff", "Housekeeping", "Caretaker", "Cook"
  phone: string;
  whatsapp?: string;
  branchId: string;
  assignedBranchIds?: string[]; // ["all"] or multiple PG branch IDs
  days: Weekday[]; // e.g. ["Mon", "Wed", "Fri"]
  timeSlot: string; // e.g. "09:00 AM - 12:00 PM"
  tasks: string; // e.g. "Common area, bathrooms, corridors"
  active: boolean;
  lastCompletedDates?: string[]; // YYYY-MM-DD[]
  verifiedRecords?: Record<string, StaffVerificationRecord>;
  attendance?: Record<string, AttendanceStatus>;
  wageType?: "Monthly" | "Per Day";
  monthlySalary?: number;
  dailyRate?: number;
  salaryPayments?: StaffSalaryPayment[];
  notes?: string;
}

export interface PGRoom {
  id: string;
  branchId: string;
  roomNo: string;
  floor: string;
  roomType: "Single" | "Twin Sharing" | "Triple Sharing" | "Four Sharing" | "Dormitory";
  capacity: number;
  baseRent: number;
  notes?: string;
}

export interface BookingToken {
  id: string;
  branchId: string;
  prospectName: string;
  phone: string;
  roomNo?: string;
  bedNo?: string;
  tokenAmount: number;
  tokenDate: string; // YYYY-MM-DD
  expectedMoveInDate?: string;
  paymentMode: "UPI" | "Cash" | "Bank Transfer";
  status: "Active" | "Converted" | "Cancelled";
  forfeitedAmount?: number;
  refundedAmount?: number;
  cancellationDate?: string;
  notes?: string;
}

export const ASSET_CATEGORIES = [
  "Furniture",
  "Electrical",
  "Appliance",
  "Plumbing",
  "Network",
  "Other",
] as const;

export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export interface AssetItem {
  id: string;
  branchId: string;
  roomNo: string;
  name: string;
  category: AssetCategory;
  quantity: number;
  condition: "Good" | "Needs Repair" | "Damaged" | "Missing";
  brandOrModel?: string;
  purchaseDate?: string;
  purchaseCost?: number;
  lastCheckedDate?: string;
  notes?: string;
}

export const INITIAL_BRANCHES: PGBranch[] = [
  {
    id: "palayam-hub",
    name: "Amanuro Stays - Palayam Hub",
    locality: "Palayam Hub",
    address: "Palayam, Thiruvananthapuram, Kerala - 695034",
    phone: "+91 6282830532",
    totalBeds: 50,
    status: "Active",
  },
  {
    id: "pattom-hub",
    name: "Amanuro Stays - Pattom Hub",
    locality: "Pattom Hub",
    address: "Pattom Hub, Thiruvananthapuram, Kerala - 695004",
    phone: "+91 6282830532",
    totalBeds: 45,
    status: "Active",
  },
  {
    id: "vellayambalam-hub",
    name: "Amanuro Stays - Vellayambalam Hub",
    locality: "Vellayambalam Hub",
    address: "Vellayambalam Hub, Thiruvananthapuram - 695010",
    phone: "+91 6282830532",
    totalBeds: 45,
    status: "Active",
  },
  {
    id: "sasthamangalam-hub",
    name: "Amanuro Stays - Sasthamangalam Hub",
    locality: "Sasthamangalam Hub",
    address: "Sasthamangalam Hub, Thiruvananthapuram - 695010",
    phone: "+91 6282830532",
    totalBeds: 40,
    status: "Active",
  },
];

export const INITIAL_USERS: PortalUser[] = [
  {
    id: "user-admin",
    username: "admin",
    email: "admin@amanuro.in",
    password: "admin@amanuro",
    name: "Amanuro Managing Partner",
    role: "PARTNER_OWNER",
  },
  {
    id: "user-staff-palayam",
    username: "palayam.staff",
    email: "palayam.staff@amanuro.in",
    password: "staff123",
    name: "Sunil (Palayam Warden)",
    role: "STAFF_CARETAKER",
    assignedBranchId: "palayam-hub",
  },
  {
    id: "user-staff-pattom",
    username: "pattom.staff",
    email: "pattom.staff@amanuro.in",
    password: "staff123",
    name: "Manoj (Pattom Caretaker)",
    role: "STAFF_CARETAKER",
    assignedBranchId: "pattom-hub",
  },
  {
    id: "user-staff-vellayambalam",
    username: "vellayambalam.staff",
    email: "vellayambalam.staff@amanuro.in",
    password: "staff123",
    name: "Praveen (Vellayambalam Staff)",
    role: "STAFF_CARETAKER",
    assignedBranchId: "vellayambalam-hub",
  },
  {
    id: "user-staff-sasthamangalam",
    username: "sasthamangalam.staff",
    email: "sasthamangalam.staff@amanuro.in",
    password: "staff123",
    name: "Rajesh (Sasthamangalam Warden)",
    role: "STAFF_CARETAKER",
    assignedBranchId: "sasthamangalam-hub",
  },
];

const INITIAL_RESIDENTS: Resident[] = [];

const INITIAL_PAYMENTS: RentPayment[] = [];

const INITIAL_ADVANCES: AdvanceRecord[] = [];

const INITIAL_EXPENSES: Expense[] = [];

const STORAGE_KEYS = {
  USER: "amanuro_portal_user",
  USERS_LIST: "amanuro_users_list",
  BRANCHES: "amanuro_branches",
  RESIDENTS: "amanuro_residents",
  PAYMENTS: "amanuro_payments",
  ADVANCES: "amanuro_advances",
  EXPENSES: "amanuro_expenses",
  TICKETS: "amanuro_tickets",
  ONBOARDING: "amanuro_onboarding",
  RECURRING_BILLS: "amanuro_recurring_bills",
  STAFF_SCHEDULES: "amanuro_staff_schedules",
  PG_ROOMS: "amanuro_pg_rooms",
  BOOKING_TOKENS: "amanuro_booking_tokens",
  ASSETS: "amanuro_assets",
};

export class OperationsStore {
  static isClient(): boolean {
    return typeof window !== "undefined";
  }

  static checkStorageVersion(): void {
    if (!this.isClient()) return;
    const currentVer = localStorage.getItem("amanuro_store_version");
    if (currentVer !== "v2_empty_clean") {
      localStorage.removeItem(STORAGE_KEYS.RESIDENTS);
      localStorage.removeItem(STORAGE_KEYS.PAYMENTS);
      localStorage.removeItem(STORAGE_KEYS.ADVANCES);
      localStorage.removeItem(STORAGE_KEYS.EXPENSES);
      localStorage.setItem("amanuro_store_version", "v2_empty_clean");
    }
  }

  // --- Dynamic PG Branches Management ---
  static getBranches(): PGBranch[] {
    if (!this.isClient()) return INITIAL_BRANCHES;
    const data = localStorage.getItem(STORAGE_KEYS.BRANCHES);
    if (data) {
      try {
        return JSON.parse(data);
      } catch {
        // fallback
      }
    }
    localStorage.setItem(STORAGE_KEYS.BRANCHES, JSON.stringify(INITIAL_BRANCHES));
    return INITIAL_BRANCHES;
  }

  static addBranch(branch: Omit<PGBranch, "id"> & { id?: string }): PGBranch {
    const list = this.getBranches();
    const slug =
      branch.id ||
      branch.name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");

    const newBranch: PGBranch = {
      id: slug || `pg-${Date.now()}`,
      name: branch.name,
      locality: branch.locality,
      address: branch.address || "",
      phone: branch.phone || "+91 6282830532",
      totalBeds: Number(branch.totalBeds) || 40,
      status: branch.status || "Active",
    };

    list.push(newBranch);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.BRANCHES, JSON.stringify(list));
      upsertRowAsync("pg_branches", newBranch as unknown as Record<string, unknown>);
    }
    return newBranch;
  }

  static updateBranch(id: string, updates: Partial<PGBranch>): PGBranch | null {
    const list = this.getBranches();
    const index = list.findIndex((b) => b.id === id);
    if (index !== -1) {
      list[index] = { ...list[index], ...updates };
      if (this.isClient()) {
        localStorage.setItem(STORAGE_KEYS.BRANCHES, JSON.stringify(list));
        upsertRowAsync("pg_branches", list[index] as unknown as Record<string, unknown>);
      }
      return list[index];
    }
    return null;
  }

  static deleteBranch(id: string): void {
    const list = this.getBranches().filter((b) => b.id !== id);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.BRANCHES, JSON.stringify(list));
      deleteRowAsync("pg_branches", id);
    }
  }

  // --- User Accounts & Authentication ---
  static getUsers(): PortalUser[] {
    if (!this.isClient()) return INITIAL_USERS;
    const data = localStorage.getItem(STORAGE_KEYS.USERS_LIST);
    if (data) {
      try {
        return JSON.parse(data);
      } catch {
        // fallback
      }
    }
    localStorage.setItem(STORAGE_KEYS.USERS_LIST, JSON.stringify(INITIAL_USERS));
    return INITIAL_USERS;
  }

  static authenticate(loginId: string, passwordAttempt: string): PortalUser | null {
    const cleanId = loginId.trim().toLowerCase();
    const cleanPass = passwordAttempt.trim();

    const users = this.getUsers();
    const matched = users.find(
      (u) =>
        u.username.toLowerCase() === cleanId ||
        u.email.toLowerCase() === cleanId
    );

    if (matched) {
      // If password matches or is default
      if (!matched.password || matched.password === cleanPass) {
        this.setCurrentUser(matched);
        return matched;
      }
    }
    return null;
  }

  static addUser(user: Omit<PortalUser, "id">): PortalUser {
    const list = this.getUsers();
    const newUser: PortalUser = {
      ...user,
      id: "user-" + Date.now(),
      username: user.username.trim().toLowerCase(),
    };
    list.push(newUser);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.USERS_LIST, JSON.stringify(list));
      upsertRowAsync("portal_users", newUser as unknown as Record<string, unknown>);
    }
    return newUser;
  }

  static updateUser(id: string, updates: Partial<PortalUser>): void {
    const list = this.getUsers();
    const index = list.findIndex((u) => u.id === id);
    if (index !== -1) {
      list[index] = { ...list[index], ...updates };
      if (this.isClient()) {
        localStorage.setItem(STORAGE_KEYS.USERS_LIST, JSON.stringify(list));
        upsertRowAsync("portal_users", list[index] as unknown as Record<string, unknown>);
      }
    }
  }

  static deleteUser(id: string): void {
    const list = this.getUsers().filter((u) => u.id !== id);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.USERS_LIST, JSON.stringify(list));
      deleteRowAsync("portal_users", id);
    }
  }

  static getCurrentUser(): PortalUser {
    if (!this.isClient()) return INITIAL_USERS[0];
    const saved = localStorage.getItem(STORAGE_KEYS.USER);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // fallback
      }
    }
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(INITIAL_USERS[0]));
    return INITIAL_USERS[0];
  }

  static setCurrentUser(user: PortalUser): void {
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    }
  }

  // --- Residents ---
  static getResidents(branchId?: string): Resident[] {
    if (!this.isClient()) return INITIAL_RESIDENTS;
    this.checkStorageVersion();
    const data = localStorage.getItem(STORAGE_KEYS.RESIDENTS);
    let list: Resident[] = INITIAL_RESIDENTS;
    if (data) {
      try {
        list = JSON.parse(data);
      } catch {
        list = INITIAL_RESIDENTS;
      }
    } else {
      localStorage.setItem(STORAGE_KEYS.RESIDENTS, JSON.stringify(INITIAL_RESIDENTS));
    }
    if (branchId && branchId !== "all") {
      return list.filter((r) => r.branchId === branchId);
    }
    return list;
  }

  static addResident(resident: Omit<Resident, "id">): Resident {
    const list = this.getResidents();
    const advancePaid = Number(resident.advancePaid || 0);
    const securityDeposit = Number(resident.securityDeposit || 0);

    let advanceStatus: Resident["advanceStatus"] = "Pending";
    if (advancePaid >= securityDeposit && securityDeposit > 0) {
      advanceStatus = "Paid";
    } else if (advancePaid > 0) {
      advanceStatus = "Partial";
    }

    const newResident: Resident = {
      ...resident,
      id: "res-" + Date.now(),
      securityDeposit,
      // Set to 0 initially when an advance ledger record is created below,
      // otherwise recordAdvance() would double-count the opening advance.
      advancePaid: advancePaid > 0 && this.isClient() ? 0 : advancePaid,
      advanceStatus: resident.advanceStatus || advanceStatus,
      status: resident.status || "Active",
      paymentStatus: resident.paymentStatus || "Pending",
    };
    list.unshift(newResident);

    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.RESIDENTS, JSON.stringify(list));
      upsertRowAsync("residents", newResident as unknown as Record<string, unknown>);

      // If advance was paid at admission, automatically log advance record
      if (advancePaid > 0) {
        this.recordAdvance({
          residentId: newResident.id,
          residentName: newResident.name,
          branchId: newResident.branchId,
          type: "COLLECTED",
          amount: advancePaid,
          date: newResident.admissionDate || new Date().toISOString().slice(0, 10),
          paymentMode: "UPI",
          notes: "Advance deposit collected at admission",
          recordedBy: "Staff / Admission Desk",
        });
      }
    }
    return newResident;
  }

  static updateResident(id: string, updates: Partial<Resident>): void {
    const list = this.getResidents();
    const index = list.findIndex((r) => r.id === id);
    if (index !== -1) {
      list[index] = { ...list[index], ...updates };
      if (this.isClient()) {
        localStorage.setItem(STORAGE_KEYS.RESIDENTS, JSON.stringify(list));
        upsertRowAsync("residents", list[index] as unknown as Record<string, unknown>);
      }
    }
  }

  static deleteResident(id: string): void {
    const list = this.getResidents().filter((r) => r.id !== id);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.RESIDENTS, JSON.stringify(list));
      deleteRowAsync("residents", id);
    }
  }

  // --- Advance / Security Deposit Ledger ---
  static getAdvanceRecords(branchId?: string): AdvanceRecord[] {
    if (!this.isClient()) return INITIAL_ADVANCES;
    this.checkStorageVersion();
    const data = localStorage.getItem(STORAGE_KEYS.ADVANCES);
    let list: AdvanceRecord[] = INITIAL_ADVANCES;
    if (data) {
      try {
        list = JSON.parse(data);
      } catch {
        list = INITIAL_ADVANCES;
      }
    } else {
      localStorage.setItem(STORAGE_KEYS.ADVANCES, JSON.stringify(INITIAL_ADVANCES));
    }
    if (branchId && branchId !== "all") {
      return list.filter((a) => a.branchId === branchId);
    }
    return list;
  }

  static recordAdvance(record: Omit<AdvanceRecord, "id">): AdvanceRecord {
    const list = this.getAdvanceRecords();
    const newRecord: AdvanceRecord = {
      ...record,
      id: "adv-" + Date.now(),
    };
    list.unshift(newRecord);

    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.ADVANCES, JSON.stringify(list));
      upsertRowAsync("advance_deposits", newRecord as unknown as Record<string, unknown>);

      // Update resident's advance status and total paid
      const resident = this.getResidents().find((r) => r.id === record.residentId);
      if (resident) {
        let currentAdvance = Number(resident.advancePaid || 0);
        if (record.type === "COLLECTED") {
          currentAdvance += Number(record.amount);
        } else if (record.type === "REFUNDED" || record.type === "ADJUSTED_TO_RENT") {
          currentAdvance = Math.max(0, currentAdvance - Number(record.amount));
        }

        const depositGoal = Number(resident.securityDeposit || 0);
        let newStatus: Resident["advanceStatus"] = "Pending";
        if (currentAdvance >= depositGoal && depositGoal > 0) {
          newStatus = "Paid";
        } else if (currentAdvance > 0) {
          newStatus = "Partial";
        } else if (record.type === "REFUNDED") {
          newStatus = "Refunded";
        } else if (record.type === "ADJUSTED_TO_RENT") {
          newStatus = "Adjusted";
        }

        this.updateResident(record.residentId, {
          advancePaid: currentAdvance,
          advanceStatus: newStatus,
          advanceDate: record.date,
        });
      }
    }
    return newRecord;
  }

  // --- Payments ---
  static getPayments(branchId?: string): RentPayment[] {
    if (!this.isClient()) return INITIAL_PAYMENTS;
    this.checkStorageVersion();
    const data = localStorage.getItem(STORAGE_KEYS.PAYMENTS);
    let list: RentPayment[] = INITIAL_PAYMENTS;
    if (data) {
      try {
        list = JSON.parse(data);
      } catch {
        list = INITIAL_PAYMENTS;
      }
    } else {
      localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(INITIAL_PAYMENTS));
    }
    if (branchId && branchId !== "all") {
      return list.filter((p) => p.branchId === branchId);
    }
    return list;
  }

  static getPendingBalanceForMonth(residentId: string, monthFor: string): {
    monthlyRent: number;
    paidAmount: number;
    balanceRemaining: number;
  } {
    const resident = this.getResidents().find((r) => r.id === residentId);
    const monthlyRent = Number(resident?.monthlyRent || 0);
    const paidAmount = this.getPayments()
      .filter((p) => p.residentId === residentId && p.monthFor === monthFor)
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    return {
      monthlyRent,
      paidAmount,
      balanceRemaining: Math.max(0, monthlyRent - paidAmount),
    };
  }

  static recordPayment(payment: Omit<RentPayment, "id">): RentPayment {
    const list = this.getPayments();
    const resident = this.getResidents().find((r) => r.id === payment.residentId);
    const monthlyRent = Number(resident?.monthlyRent || payment.amount || 0);
    const previouslyPaid = list
      .filter((p) => p.residentId === payment.residentId && p.monthFor === payment.monthFor)
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const totalPaidForMonth = previouslyPaid + Number(payment.amount || 0);
    const balanceRemaining = Math.max(0, monthlyRent - totalPaidForMonth);
    const isPartial = balanceRemaining > 0;

    const newPayment: RentPayment = {
      ...payment,
      id: "pay-" + Date.now() + "-" + Math.floor(Math.random() * 100),
      isPartial,
      balanceRemaining,
    };
    list.unshift(newPayment);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(list));
      upsertRowAsync("rent_payments", newPayment as unknown as Record<string, unknown>);
      this.updateResident(payment.residentId, {
        paymentStatus: isPartial ? "Partial" : "Paid",
        lastPaymentDate: payment.paymentDate,
        lastPaidMonth: payment.monthFor,
      });
    }
    return newPayment;
  }

  static updatePayment(
    id: string,
    updates: Partial<RentPayment>
  ): RentPayment | null {
    const list = this.getPayments();
    const index = list.findIndex((p) => p.id === id);
    if (index === -1) return null;
    const updated: RentPayment = {
      ...list[index],
      ...updates,
      amount: updates.amount !== undefined ? Number(updates.amount) : list[index].amount,
    };
    list[index] = updated;
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(list));
      upsertRowAsync("rent_payments", updated as unknown as Record<string, unknown>);
    }
    return updated;
  }

  static deletePayment(id: string): void {
    const list = this.getPayments().filter((p) => p.id !== id);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(list));
      deleteRowAsync("rent_payments", id);
    }
  }

  // --- Expenses ---
  static getExpenses(branchId?: string): Expense[] {
    if (!this.isClient()) return INITIAL_EXPENSES;
    this.checkStorageVersion();
    const data = localStorage.getItem(STORAGE_KEYS.EXPENSES);
    let list: Expense[] = INITIAL_EXPENSES;
    if (data) {
      try {
        list = JSON.parse(data);
      } catch {
        list = INITIAL_EXPENSES;
      }
    } else {
      localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(INITIAL_EXPENSES));
    }
    if (branchId && branchId !== "all") {
      return list.filter((e) => e.branchId === branchId);
    }
    return list;
  }

  static addExpense(expense: Omit<Expense, "id">): Expense {
    const list = this.getExpenses();
    const newExpense: Expense = {
      ...expense,
      id: "exp-" + Date.now(),
    };
    list.unshift(newExpense);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(list));
      upsertRowAsync("expenses", newExpense as unknown as Record<string, unknown>);
    }
    return newExpense;
  }

  // --- Analytics & Aggregates ---
  static getBranchStats(branchId?: string) {
    const branches = this.getBranches();
    const residents = this.getResidents(branchId);
    const payments = this.getPayments(branchId);
    const expenses = this.getExpenses(branchId);
    const advances = this.getAdvanceRecords(branchId);

    // Bed capacity from dynamic branches
    const relevantBranches =
      branchId && branchId !== "all"
        ? branches.filter((b) => b.id === branchId)
        : branches;
    const totalCapacity = relevantBranches.reduce((sum, b) => sum + Number(b.totalBeds), 0);

    const activeResidents = residents.filter((r) => r.status === "Active");
    const noticeResidents = residents.filter((r) => r.status === "Notice");
    const occupiedBeds = activeResidents.length + noticeResidents.length;
    const vacantBeds = Math.max(0, totalCapacity - occupiedBeds);
    const occupancyRate = totalCapacity > 0 ? Math.round((occupiedBeds / totalCapacity) * 100) : 0;

    // Financials
    const totalCollected = payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const netOperating = totalCollected - totalExpenses;

    // Total Advance / Security Deposit Held across residents
    const totalAdvanceHeld = residents
      .filter((r) => r.status === "Active" || r.status === "Notice")
      .reduce((sum, r) => sum + Number(r.advancePaid || 0), 0);

    const totalAdvanceAgreed = residents
      .filter((r) => r.status === "Active" || r.status === "Notice")
      .reduce((sum, r) => sum + Number(r.securityDeposit || 0), 0);

    // Overdue & Pending Rent (excludes "On Hold" residents)
    const overdueResidents = residents.filter(
      (r) =>
        r.status === "Active" &&
        (r.paymentStatus === "Overdue" ||
          r.paymentStatus === "Pending" ||
          r.paymentStatus === "Partial")
    );
    const totalPendingRent = overdueResidents.reduce((sum, r) => sum + Number(r.monthlyRent), 0);

    // Expenses by Category
    const categoryTotals: Record<string, number> = {};
    EXPENSE_CATEGORIES.forEach((cat) => {
      categoryTotals[cat] = 0;
    });
    expenses.forEach((e) => {
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + Number(e.amount);
    });

    return {
      totalCapacity,
      occupiedBeds,
      vacantBeds,
      occupancyRate,
      totalCollected,
      totalExpenses,
      netOperating,
      totalAdvanceHeld,
      totalAdvanceAgreed,
      totalPendingRent,
      overdueResidents,
      categoryTotals,
      advancesCount: advances.length,
    };
  }

  // --- Export Utilities ---
  static exportResidentsCSV(branchId?: string): string {
    const list = this.getResidents(branchId);
    const headers = [
      "ID",
      "Name",
      "Phone",
      "PG Branch",
      "Room",
      "Bed",
      "Admission Date",
      "Monthly Rent (₹)",
      "Agreed Advance Deposit (₹)",
      "Advance Collected (₹)",
      "Advance Status",
      "Status",
      "Payment Status",
      "Last Paid Month",
    ];
    const rows = list.map((r) => [
      r.id,
      `"${r.name}"`,
      r.phone,
      r.branchId,
      r.roomNo,
      r.bedNo,
      r.admissionDate,
      r.monthlyRent,
      r.securityDeposit,
      r.advancePaid || 0,
      r.advanceStatus || "Pending",
      r.status,
      r.paymentStatus || "Pending",
      r.lastPaidMonth || "N/A",
    ]);
    return [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
  }

  // --- Notice Period & Vacating Forecast (Feature B) ---
  static markResidentNotice(id: string, expectedCheckoutDate: string): void {
    const list = this.getResidents();
    const index = list.findIndex((r) => r.id === id);
    if (index !== -1) {
      list[index] = {
        ...list[index],
        status: "Notice",
        onNotice: true,
        noticeDate: new Date().toISOString().slice(0, 10),
        expectedCheckoutDate,
      };
      if (this.isClient()) {
        localStorage.setItem(STORAGE_KEYS.RESIDENTS, JSON.stringify(list));
        upsertRowAsync("residents", list[index] as unknown as Record<string, unknown>);
      }
    }
  }

  static cancelResidentNotice(id: string): void {
    const list = this.getResidents();
    const index = list.findIndex((r) => r.id === id);
    if (index !== -1) {
      list[index] = {
        ...list[index],
        status: "Active",
        onNotice: false,
        noticeDate: undefined,
        expectedCheckoutDate: undefined,
      };
      if (this.isClient()) {
        localStorage.setItem(STORAGE_KEYS.RESIDENTS, JSON.stringify(list));
        upsertRowAsync("residents", list[index] as unknown as Record<string, unknown>);
      }
    }
  }

  static getUpcomingVacancies(): Array<{ resident: Resident; branch?: PGBranch; daysLeft: number }> {
    if (!this.isClient()) return [];
    const residents = this.getResidents();
    const branches = this.getBranches();
    const noticeResidents = residents.filter((r) => r.onNotice && r.expectedCheckoutDate);
    const today = new Date().toISOString().slice(0, 10);

    return noticeResidents
      .map((r) => {
        const branch = branches.find((b) => b.id === r.branchId);
        const diffMs = new Date(r.expectedCheckoutDate!).getTime() - new Date(today).getTime();
        const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        return { resident: r, branch, daysLeft };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }

  // --- Deposit Settlement & Refund Calculator (Feature C) ---
  static settleResidentDeposit(params: {
    residentId: string;
    refundAmount: number;
    deductionAmount: number;
    notes?: string;
    paymentMode: "UPI" | "Cash" | "Bank Transfer";
    recordedBy?: string;
  }): AdvanceRecord | null {
    const residents = this.getResidents();
    const resident = residents.find((r) => r.id === params.residentId);
    if (!resident) return null;

    const dateToday = new Date().toISOString().slice(0, 10);

    // Record refund transaction in advance ledger
    const refundRecord = this.recordAdvance({
      residentId: resident.id,
      residentName: resident.name,
      branchId: resident.branchId,
      type: "REFUNDED",
      amount: params.refundAmount,
      date: dateToday,
      paymentMode: params.paymentMode,
      notes: `Deposit settlement: Refund ₹${params.refundAmount} (Deductions: ₹${params.deductionAmount}). ${params.notes || ""}`,
      recordedBy: params.recordedBy || "Admin / Settlement Desk",
    });

    // Update resident profile
    this.updateResident(resident.id, {
      status: "Checked Out",
      onNotice: false,
      actualCheckoutDate: dateToday,
      advanceStatus: "Refunded",
      depositRefunded: params.refundAmount,
      depositDeductions: params.deductionAmount,
      depositSettlementDate: dateToday,
      depositSettlementNotes: params.notes,
    });

    return refundRecord;
  }

  // --- Maintenance & Complaints Desk (Feature D) ---
  static getTickets(branchId?: string, statusFilter?: string): MaintenanceTicket[] {
    if (!this.isClient()) return [];
    const data = localStorage.getItem(STORAGE_KEYS.TICKETS);
    let list: MaintenanceTicket[] = [];
    if (data) {
      try {
        list = JSON.parse(data);
      } catch {
        list = [];
      }
    }
    if (branchId && branchId !== "all") {
      list = list.filter((t) => t.branchId === branchId);
    }
    if (statusFilter && statusFilter !== "all") {
      list = list.filter((t) => t.status === statusFilter);
    }
    return list;
  }

  static createTicket(ticket: Omit<MaintenanceTicket, "id" | "reportedDate" | "status"> & { id?: string; status?: MaintenanceTicket["status"] }): MaintenanceTicket {
    const list = this.getTickets();
    const ticketSeq = Math.floor(1000 + Math.random() * 9000);
    const newTicket: MaintenanceTicket = {
      ...ticket,
      id: ticket.id || `TKT-${ticketSeq}`,
      reportedDate: new Date().toISOString().slice(0, 10),
      reportedTime: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
      status: ticket.status || "Reported",
    };
    list.unshift(newTicket);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.TICKETS, JSON.stringify(list));
      upsertRowAsync("maintenance_tickets", newTicket as unknown as Record<string, unknown>);
    }
    return newTicket;
  }

  static updateTicket(id: string, updates: Partial<MaintenanceTicket>): MaintenanceTicket | null {
    const list = this.getTickets();
    const index = list.findIndex((t) => t.id === id);
    if (index !== -1) {
      list[index] = { ...list[index], ...updates };
      if (this.isClient()) {
        localStorage.setItem(STORAGE_KEYS.TICKETS, JSON.stringify(list));
        upsertRowAsync("maintenance_tickets", list[index] as unknown as Record<string, unknown>);
      }
      return list[index];
    }
    return null;
  }

  static deleteTicket(id: string): void {
    const list = this.getTickets().filter((t) => t.id !== id);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.TICKETS, JSON.stringify(list));
      deleteRowAsync("maintenance_tickets", id);
    }
  }

  static convertTicketToExpense(params: {
    ticketId: string;
    cost: number;
    paidTo: string;
    description: string;
    recordedBy?: string;
  }): Expense | null {
    const tickets = this.getTickets();
    const ticket = tickets.find((t) => t.id === params.ticketId);
    if (!ticket) return null;

    // Create Maintenance & Repair expense
    const expense = this.addExpense({
      branchId: ticket.branchId,
      category: "Maintenance & Repairs",
      amount: Number(params.cost),
      expenseDate: new Date().toISOString().slice(0, 10),
      paidTo: params.paidTo || "Technician / Repair Vendor",
      description: `[Ticket #${ticket.id}] Room ${ticket.roomNo} (${ticket.category}): ${params.description || ticket.description}`,
      recordedBy: params.recordedBy || "Staff / Tickets Desk",
    });

    // Update ticket with expense reference and marked as Resolved
    this.updateTicket(ticket.id, {
      status: "Resolved",
      resolvedDate: new Date().toISOString().slice(0, 10),
      repairCost: Number(params.cost),
      resolutionNotes: `Repaired by ${params.paidTo}. Cost: ₹${params.cost}.`,
      expenseId: expense.id,
    });

    return expense;
  }

  // --- Self-Onboarding Applications (New Joinees) ---
  static getOnboardingApplications(branchId?: string, statusFilter?: string): OnboardingApplication[] {
    if (!this.isClient()) return [];
    const data = localStorage.getItem(STORAGE_KEYS.ONBOARDING);
    let list: OnboardingApplication[] = [];
    if (data) {
      try {
        list = JSON.parse(data);
      } catch {
        list = [];
      }
    }
    if (branchId && branchId !== "all") {
      list = list.filter((a) => a.branchId === branchId);
    }
    if (statusFilter && statusFilter !== "all") {
      list = list.filter((a) => a.status === statusFilter);
    }
    return list;
  }

  static submitOnboarding(app: Omit<OnboardingApplication, "id" | "status" | "submittedAt">): OnboardingApplication {
    const list = this.getOnboardingApplications();
    const appSeq = Math.floor(1000 + Math.random() * 9000);
    const newApp: OnboardingApplication = {
      ...app,
      id: `APP-${appSeq}`,
      status: "Pending Review",
      submittedAt: new Date().toISOString().slice(0, 19).replace("T", " "),
    };
    list.unshift(newApp);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.ONBOARDING, JSON.stringify(list));
      upsertRowAsync("onboarding_applications", newApp as unknown as Record<string, unknown>);
    }
    return newApp;
  }

  static updateOnboarding(id: string, updates: Partial<OnboardingApplication>): void {
    const list = this.getOnboardingApplications();
    const index = list.findIndex((a) => a.id === id);
    if (index !== -1) {
      list[index] = { ...list[index], ...updates };
      if (this.isClient()) {
        localStorage.setItem(STORAGE_KEYS.ONBOARDING, JSON.stringify(list));
        upsertRowAsync("onboarding_applications", list[index] as unknown as Record<string, unknown>);
      }
    }
  }

  static approveOnboarding(
    appId: string,
    allocation: {
      roomNo: string;
      bedNo: string;
      monthlyRent: number;
      securityDeposit: number;
      advancePaid: number;
      notes?: string;
    }
  ): Resident | null {
    const apps = this.getOnboardingApplications();
    const app = apps.find((a) => a.id === appId);
    if (!app) return null;

    // Create active resident record
    const newResident = this.addResident({
      branchId: app.branchId,
      name: app.name,
      phone: app.phone,
      whatsapp: app.whatsapp || app.phone,
      roomNo: allocation.roomNo,
      bedNo: allocation.bedNo,
      admissionDate: new Date().toISOString().slice(0, 10),
      monthlyRent: Number(allocation.monthlyRent),
      securityDeposit: Number(allocation.securityDeposit),
      advancePaid: Number(allocation.advancePaid),
      idType: app.idType,
      idNumber: app.idNumber,
      idProofUrl: app.idPhotoUrl,
      permanentAddress: app.permanentAddress,
      emergencyContactName: app.emergencyContactName,
      emergencyContactPhone: app.emergencyContactPhone,
      workplaceOrCollege: app.workplaceOrCollege,
      bloodGroup: app.bloodGroup,
      agreementAccepted: Boolean(app.rulesAccepted),
      agreementAcceptedAt: app.rulesAcceptedAt,
      agreementSignature: app.signatureName,
      notes: allocation.notes || `Admitted via Self-Onboarding Form (${app.id})`,
      status: "Active",
      paymentStatus: allocation.advancePaid > 0 ? "Paid" : "Pending",
    });

    // Mark application as Approved
    this.updateOnboarding(app.id, {
      status: "Approved",
      assignedRoomNo: allocation.roomNo,
      assignedBedNo: allocation.bedNo,
      monthlyRent: allocation.monthlyRent,
      securityDeposit: allocation.securityDeposit,
      advancePaid: allocation.advancePaid,
    });

    return newResident;
  }

  // --- Branch-Wise Monthly Profit & Loss Statement (Feature F) ---
  static getBranchPnL(monthFor?: string): Array<{
    branchId: string;
    branchName: string;
    locality: string;
    activeResidents: number;
    totalRentCollected: number;
    totalAdvanceCollected: number;
    totalInflow: number;
    totalExpenses: number;
    netOperatingProfit: number;
    profitMargin: number;
    categoryExpenses: Record<string, number>;
  }> {
    if (!this.isClient()) return [];
    const branches = this.getBranches();
    const residents = this.getResidents();
    const payments = this.getPayments();
    const advances = this.getAdvanceRecords();
    const expenses = this.getExpenses();

    // Default to current month if not specified
    const currentMonthLabel =
      monthFor ||
      new Date().toLocaleString("en-IN", { month: "long", year: "numeric" });

    return branches.map((branch) => {
      const branchResidents = residents.filter((r) => r.branchId === branch.id && r.status === "Active");
      
      // Rent collected for this branch (matching month if specified)
      const branchPayments = payments.filter((p) => {
        if (p.branchId !== branch.id) return false;
        if (monthFor && p.monthFor !== monthFor) return false;
        return true;
      });
      const totalRentCollected = branchPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

      // Advances collected
      const branchAdvances = advances.filter((a) => a.branchId === branch.id && a.type === "COLLECTED");
      const totalAdvanceCollected = branchAdvances.reduce((sum, a) => sum + Number(a.amount || 0), 0);

      const totalInflow = totalRentCollected + totalAdvanceCollected;

      // Expenses for this branch
      const branchExpenses = expenses.filter((e) => e.branchId === branch.id);
      const totalExpenses = branchExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);

      const categoryExpenses: Record<string, number> = {};
      branchExpenses.forEach((e) => {
        categoryExpenses[e.category] = (categoryExpenses[e.category] || 0) + Number(e.amount || 0);
      });

      const netOperatingProfit = totalInflow - totalExpenses;
      const profitMargin = totalInflow > 0 ? Math.round((netOperatingProfit / totalInflow) * 100) : 0;

      return {
        branchId: branch.id,
        branchName: branch.name,
        locality: branch.locality,
        activeResidents: branchResidents.length,
        totalRentCollected,
        totalAdvanceCollected,
        totalInflow,
        totalExpenses,
        netOperatingProfit,
        profitMargin,
        categoryExpenses,
      };
    });
  }

  static exportExpensesCSV(branchId?: string): string {
    const list = this.getExpenses(branchId);
    const headers = ["ID", "Date", "PG Branch", "Category", "Amount (₹)", "Paid To", "Description", "Recorded By"];
    const rows = list.map((e) => [
      e.id,
      e.expenseDate,
      e.branchId,
      `"${e.category}"`,
      e.amount,
      `"${e.paidTo || ""}"`,
      `"${e.description || ""}"`,
      `"${e.recordedBy || ""}"`,
    ]);
    return [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
  }

  // --- Police Verification & Stay Register ---
  static calculateStayDays(
    admissionDate: string,
    checkoutDate?: string,
    asOfDate?: string
  ): number {
    if (!admissionDate) return 0;
    const start = new Date(admissionDate + "T00:00:00");
    const endStr = checkoutDate || asOfDate || new Date().toISOString().slice(0, 10);
    const end = new Date(endStr + "T00:00:00");
    const diffMs = end.getTime() - start.getTime();
    return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1);
  }

  static getResidentsInDateRange(
    fromDate: string,
    toDate: string,
    branchId?: string
  ): Resident[] {
    const list = this.getResidents(branchId);
    const today = new Date().toISOString().slice(0, 10);
    return list
      .filter((r) => {
        if (!r.admissionDate) return false;
        const entry = r.admissionDate;
        const exit =
          r.actualCheckoutDate ||
          r.depositSettlementDate ||
          (r.status === "Checked Out" ? r.expectedCheckoutDate || today : today);
        // Stay overlaps [fromDate, toDate] if entry <= toDate && exit >= fromDate
        return entry <= toDate && exit >= fromDate;
      })
      .sort((a, b) => a.admissionDate.localeCompare(b.admissionDate));
  }

  static exportPoliceVerificationCSV(
    fromDate: string,
    toDate: string,
    branchId?: string
  ): string {
    const branches = this.getBranches();
    const list = this.getResidentsInDateRange(fromDate, toDate, branchId);
    const headers = [
      "Sl No",
      "Full Name",
      "Permanent Address",
      "ID Type",
      "ID / Aadhaar Number",
      "Contact Number",
      "PG Branch",
      "Room",
      "Date of Entry",
      "Date of Exit",
      "Status",
    ];
    const rows = list.map((r, idx) => {
      const branchName =
        branches.find((b) => b.id === r.branchId)?.locality || r.branchId;
      const exitDate =
        r.actualCheckoutDate ||
        r.depositSettlementDate ||
        (r.status === "Checked Out" ? r.expectedCheckoutDate || "Checked Out" : "Currently Staying");
      return [
        idx + 1,
        `"${(r.name || "").replace(/"/g, '""')}"`,
        `"${(r.permanentAddress || "Not Recorded").replace(/"/g, '""')}"`,
        `"${r.idType || "Aadhaar Card"}"`,
        `"${r.idNumber || "Pending"}"`,
        `"${r.phone || ""}"`,
        `"${branchName}"`,
        `"${r.roomNo || ""}${r.bedNo ? ` / ${r.bedNo}` : ""}"`,
        r.admissionDate || "",
        `"${exitDate}"`,
        r.status,
      ];
    });
    return [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
  }

  static exportBillingRegisterCSV(
    fromDate: string,
    toDate: string,
    branchId?: string
  ): string {
    const branches = this.getBranches();
    const list = this.getResidentsInDateRange(fromDate, toDate, branchId);
    const headers = [
      "Sl No",
      "Full Name",
      "Contact Number",
      "PG Branch",
      "Room",
      "Date of Entry",
      "Date of Exit",
      "Days Stayed",
      "Monthly Rent (₹)",
      "Security Deposit (₹)",
      "Advance Paid (₹)",
      "Status",
      "Payment Status",
      "Last Paid Month",
    ];
    const rows = list.map((r, idx) => {
      const branchName =
        branches.find((b) => b.id === r.branchId)?.locality || r.branchId;
      const exitDate =
        r.actualCheckoutDate ||
        r.depositSettlementDate ||
        (r.status === "Checked Out" ? r.expectedCheckoutDate || "" : "");
      const daysStayed = this.calculateStayDays(
        r.admissionDate,
        exitDate || undefined,
        toDate
      );
      return [
        idx + 1,
        `"${(r.name || "").replace(/"/g, '""')}"`,
        `"${r.phone || ""}"`,
        `"${branchName}"`,
        `"${r.roomNo || ""}${r.bedNo ? ` / ${r.bedNo}` : ""}"`,
        r.admissionDate || "",
        `"${exitDate || "Active"}"`,
        daysStayed,
        r.monthlyRent || 0,
        r.securityDeposit || 0,
        r.advancePaid || 0,
        r.status,
        r.paymentStatus || "Pending",
        `"${r.lastPaidMonth || "N/A"}"`,
      ];
    });
    return [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
  }

  // --- Recurring Utility Bills & Expense Automation ---
  static getRecurringBills(branchId?: string): RecurringBill[] {
    if (!this.isClient()) return [];
    const data = localStorage.getItem(STORAGE_KEYS.RECURRING_BILLS);
    let list: RecurringBill[] = [];
    if (data) {
      try {
        list = JSON.parse(data);
      } catch {
        list = [];
      }
    }
    if (branchId && branchId !== "all") {
      return list.filter((b) => b.branchId === branchId);
    }
    return list;
  }

  static addRecurringBill(bill: Omit<RecurringBill, "id">): RecurringBill {
    const list = this.getRecurringBills();
    const newBill: RecurringBill = {
      ...bill,
      id: "rec-" + Date.now(),
      expectedAmount: Number(bill.expectedAmount) || 0,
      dueDay: Math.min(28, Math.max(1, Number(bill.dueDay) || 1)),
    };
    list.unshift(newBill);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.RECURRING_BILLS, JSON.stringify(list));
      upsertRowAsync("recurring_bills", newBill as unknown as Record<string, unknown>);
    }
    return newBill;
  }

  static updateRecurringBill(
    id: string,
    updates: Partial<RecurringBill>
  ): RecurringBill | null {
    const list = this.getRecurringBills();
    const index = list.findIndex((b) => b.id === id);
    if (index !== -1) {
      list[index] = { ...list[index], ...updates };
      if (this.isClient()) {
        localStorage.setItem(STORAGE_KEYS.RECURRING_BILLS, JSON.stringify(list));
        upsertRowAsync("recurring_bills", list[index] as unknown as Record<string, unknown>);
      }
      return list[index];
    }
    return null;
  }

  static deleteRecurringBill(id: string): void {
    const list = this.getRecurringBills().filter((b) => b.id !== id);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.RECURRING_BILLS, JSON.stringify(list));
      deleteRowAsync("recurring_bills", id);
    }
  }

  static getRecurringBillStatus(
    bill: RecurringBill,
    refDate?: Date
  ): "Paid" | "Overdue" | "Due Soon" | "Upcoming" | "Paused" {
    if (!bill.active) return "Paused";
    const now = refDate || new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    if (bill.lastPaidMonth) {
      if (bill.lastPaidMonth === currentMonth) return "Paid";
      if (bill.frequency === "bimonthly") {
        const [py, pm] = bill.lastPaidMonth.split("-").map(Number);
        if (py && pm) {
          const monthsElapsed = (now.getFullYear() - py) * 12 + (now.getMonth() + 1 - pm);
          if (monthsElapsed >= 0 && monthsElapsed < 2) {
            return "Paid";
          }
        }
      }
    }
    const dayOfMonth = now.getDate();
    if (dayOfMonth > bill.dueDay) return "Overdue";
    if (bill.dueDay - dayOfMonth <= 5) return "Due Soon";
    return "Upcoming";
  }

  static markRecurringBillPaid(params: {
    billId: string;
    amount?: number;
    paidDate?: string;
    recordedBy?: string;
    notes?: string;
  }): Expense | null {
    const list = this.getRecurringBills();
    const bill = list.find((b) => b.id === params.billId);
    if (!bill) return null;

    const paidDate = params.paidDate || new Date().toISOString().slice(0, 10);
    const paidMonth = paidDate.slice(0, 7); // YYYY-MM
    const amount = Number(params.amount ?? bill.expectedAmount) || 0;

    const expense = this.addExpense({
      branchId: bill.branchId,
      category: bill.category,
      amount,
      expenseDate: paidDate,
      paidTo: bill.provider,
      description: `[Recurring] ${bill.provider}${bill.accountRef ? ` (${bill.accountRef})` : ""} — ${paidMonth}${params.notes ? ` • ${params.notes}` : ""}`,
      recordedBy: params.recordedBy || "Auto-Tracker / Admin",
    });

    this.updateRecurringBill(bill.id, {
      lastPaidMonth: paidMonth,
      lastPaidDate: paidDate,
    });

    return expense;
  }

  // --- Cleaning Staff & Employee Roster / Reminders ---
  static getStaffSchedules(branchId?: string): StaffSchedule[] {
    if (!this.isClient()) return [];
    const data = localStorage.getItem(STORAGE_KEYS.STAFF_SCHEDULES);
    let list: StaffSchedule[] = [];
    if (data) {
      try {
        list = JSON.parse(data);
      } catch {
        list = [];
      }
    }
    if (branchId && branchId !== "all") {
      return list.filter((s) => {
        if (s.branchId === branchId) return true;
        const multi = s.assignedBranchIds || [];
        return multi.includes("all") || multi.includes(branchId);
      });
    }
    return list;
  }

  static addStaffSchedule(
    schedule: Omit<StaffSchedule, "id">
  ): StaffSchedule {
    const list = this.getStaffSchedules();
    const newSchedule: StaffSchedule = {
      ...schedule,
      id: "stf-" + Date.now(),
      lastCompletedDates: schedule.lastCompletedDates || [],
    };
    list.unshift(newSchedule);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.STAFF_SCHEDULES, JSON.stringify(list));
      upsertRowAsync("staff_schedules", newSchedule as unknown as Record<string, unknown>);
    }
    return newSchedule;
  }

  static updateStaffSchedule(
    id: string,
    updates: Partial<StaffSchedule>
  ): StaffSchedule | null {
    const list = this.getStaffSchedules();
    const index = list.findIndex((s) => s.id === id);
    if (index !== -1) {
      list[index] = { ...list[index], ...updates };
      if (this.isClient()) {
        localStorage.setItem(STORAGE_KEYS.STAFF_SCHEDULES, JSON.stringify(list));
        upsertRowAsync("staff_schedules", list[index] as unknown as Record<string, unknown>);
      }
      return list[index];
    }
    return null;
  }

  static deleteStaffSchedule(id: string): void {
    const list = this.getStaffSchedules().filter((s) => s.id !== id);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.STAFF_SCHEDULES, JSON.stringify(list));
      deleteRowAsync("staff_schedules", id);
    }
  }

  static toggleStaffDutyDone(id: string, dateStr?: string): StaffSchedule | null {
    const targetDate = dateStr || new Date().toISOString().slice(0, 10);
    const list = this.getStaffSchedules();
    const schedule = list.find((s) => s.id === id);
    if (!schedule) return null;

    const existing = schedule.lastCompletedDates || [];
    const updatedDates = existing.includes(targetDate)
      ? existing.filter((d) => d !== targetDate)
      : [...existing, targetDate];

    return this.updateStaffSchedule(id, { lastCompletedDates: updatedDates });
  }

  static getTodayStaffSchedules(branchId?: string): StaffSchedule[] {
    const todayWeekday = WEEKDAYS[new Date().getDay()];
    return this.getStaffSchedules(branchId).filter(
      (s) => s.active && s.days.includes(todayWeekday)
    );
  }

  // --- Warden Verification on Cleaning Register ---
  static verifyStaffDuty(
    id: string,
    dateStr: string,
    verifiedBy: string,
    note?: string,
    photoChecked?: boolean
  ): StaffSchedule | null {
    const schedule = this.getStaffSchedules().find((s) => s.id === id);
    if (!schedule) return null;
    const existingCompleted = schedule.lastCompletedDates || [];
    const updatedCompleted = existingCompleted.includes(dateStr)
      ? existingCompleted
      : [...existingCompleted, dateStr];
    const verifiedRecords = {
      ...(schedule.verifiedRecords || {}),
      [dateStr]: {
        verifiedBy,
        verifiedAt: new Date().toISOString(),
        note: note?.trim() || "",
        photoChecked: Boolean(photoChecked),
      },
    };
    return this.updateStaffSchedule(id, {
      lastCompletedDates: updatedCompleted,
      verifiedRecords,
    });
  }

  // --- Staff Attendance & Monthly Payroll Register ---
  static markStaffAttendance(
    id: string,
    dateStr: string,
    status: AttendanceStatus
  ): StaffSchedule | null {
    const schedule = this.getStaffSchedules().find((s) => s.id === id);
    if (!schedule) return null;
    const attendance = { ...(schedule.attendance || {}), [dateStr]: status };
    return this.updateStaffSchedule(id, { attendance });
  }

  static calculateStaffMonthlyPayroll(
    schedule: StaffSchedule,
    monthYYYYMM: string
  ): {
    presentDays: number;
    halfDays: number;
    leaveDays: number;
    absentDays: number;
    effectiveDays: number;
    calculatedPay: number;
    isPaid: boolean;
    paidRecord?: StaffSalaryPayment;
  } {
    const attendance = schedule.attendance || {};
    let presentDays = 0;
    let halfDays = 0;
    let leaveDays = 0;
    let absentDays = 0;
    for (const [date, status] of Object.entries(attendance)) {
      if (!date.startsWith(monthYYYYMM)) continue;
      if (status === "Present") presentDays += 1;
      else if (status === "Half Day") halfDays += 1;
      else if (status === "Leave") leaveDays += 1;
      else if (status === "Absent") absentDays += 1;
    }
    const effectiveDays = presentDays + halfDays * 0.5;
    let calculatedPay = 0;
    if (schedule.wageType === "Per Day") {
      calculatedPay = Math.round(effectiveDays * Number(schedule.dailyRate || 0));
    } else {
      const base = Number(schedule.monthlySalary || 0);
      if (base > 0 && absentDays > 0) {
        calculatedPay = Math.max(0, Math.round(base - absentDays * (base / 30)));
      } else {
        calculatedPay = base;
      }
    }
    const paidRecord = (schedule.salaryPayments || []).find(
      (p) => p.month === monthYYYYMM
    );
    return {
      presentDays,
      halfDays,
      leaveDays,
      absentDays,
      effectiveDays,
      calculatedPay,
      isPaid: Boolean(paidRecord),
      paidRecord,
    };
  }

  static recordStaffSalaryPayment(params: {
    scheduleId: string;
    month: string; // YYYY-MM
    amount: number;
    mode: "UPI" | "Cash" | "Bank Transfer";
    notes?: string;
    recordedBy?: string;
  }): Expense | null {
    const schedule = this.getStaffSchedules().find((s) => s.id === params.scheduleId);
    if (!schedule) return null;
    const paidDate = new Date().toISOString().slice(0, 10);
    const paymentEntry: StaffSalaryPayment = {
      month: params.month,
      amount: Number(params.amount),
      paidDate,
      mode: params.mode,
      notes: params.notes,
    };
    const salaryPayments = [
      ...(schedule.salaryPayments || []).filter((p) => p.month !== params.month),
      paymentEntry,
    ];
    this.updateStaffSchedule(schedule.id, { salaryPayments });
    return this.addExpense({
      branchId: schedule.branchId,
      category: "Staff Salaries",
      amount: Number(params.amount),
      expenseDate: paidDate,
      paidTo: `${schedule.staffName} (${schedule.role})`,
      description: `[Payroll] ${schedule.staffName} — ${params.month} (${params.mode})${params.notes ? ` • ${params.notes}` : ""}`,
      recordedBy: params.recordedBy || "Payroll Register",
    });
  }

  // --- Room / Branch Transfer (preserves history) ---
  static transferResident(params: {
    residentId: string;
    toBranchId: string;
    toRoom: string;
    toBed: string;
    notes?: string;
  }): Resident | null {
    const list = this.getResidents();
    const index = list.findIndex((r) => r.id === params.residentId);
    if (index === -1) return null;
    const r = list[index];
    const transferEntry: TransferRecord = {
      date: new Date().toISOString().slice(0, 10),
      fromBranchId: r.branchId,
      fromRoom: r.roomNo,
      fromBed: r.bedNo,
      toBranchId: params.toBranchId,
      toRoom: params.toRoom.trim(),
      toBed: params.toBed.trim() || "Bed A",
      notes: params.notes?.trim() || "",
    };
    const updated: Resident = {
      ...r,
      branchId: params.toBranchId,
      roomNo: params.toRoom.trim(),
      bedNo: params.toBed.trim() || "Bed A",
      transferHistory: [transferEntry, ...(r.transferHistory || [])],
    };
    list[index] = updated;
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.RESIDENTS, JSON.stringify(list));
      upsertRowAsync("residents", updated as unknown as Record<string, unknown>);
    }
    return updated;
  }

  // --- Inactive / Hold Status (pauses rent generation) ---
  static toggleResidentHold(id: string, reason?: string): Resident | null {
    const list = this.getResidents();
    const index = list.findIndex((r) => r.id === id);
    if (index === -1) return null;
    const r = list[index];
    const isCurrentlyHeld = r.status === "On Hold";
    const updated: Resident = isCurrentlyHeld
      ? {
          ...r,
          status: "Active",
          paymentStatus: r.paymentStatus === "On Hold" ? "Pending" : r.paymentStatus,
          holdStartDate: undefined,
          holdReason: undefined,
        }
      : {
          ...r,
          status: "On Hold",
          paymentStatus: "On Hold",
          holdStartDate: new Date().toISOString().slice(0, 10),
          holdReason: reason?.trim() || "Temporarily away",
        };
    list[index] = updated;
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.RESIDENTS, JSON.stringify(list));
      upsertRowAsync("residents", updated as unknown as Record<string, unknown>);
    }
    return updated;
  }

  // --- Rent Agreement Digital Acceptance ---
  static acceptResidentAgreement(id: string, signatureName: string): Resident | null {
    const list = this.getResidents();
    const index = list.findIndex((r) => r.id === id);
    if (index === -1) return null;
    const updated: Resident = {
      ...list[index],
      agreementAccepted: true,
      agreementAcceptedAt: new Date().toISOString(),
      agreementSignature: signatureName.trim(),
    };
    list[index] = updated;
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.RESIDENTS, JSON.stringify(list));
      upsertRowAsync("residents", updated as unknown as Record<string, unknown>);
    }
    return updated;
  }

  // --- Bulk Resident Import (CSV) ---
  static bulkImportResidents(
    csvText: string,
    defaultBranchId: string
  ): { imported: number; skipped: number; errors: string[] } {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      return { imported: 0, skipped: 0, errors: ["CSV must have a header row and at least 1 data row."] };
    }

    const parseCSVLine = (line: string): string[] => {
      const result: string[] = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === "," && !inQuotes) {
          result.push(current.trim());
          current = "";
        } else {
          current += ch;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseCSVLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
    const colIndex = (aliases: string[]): number =>
      headers.findIndex((h) => aliases.some((a) => h.includes(a)));

    const iName = colIndex(["name", "fullname"]);
    const iPhone = colIndex(["phone", "mobile", "contact"]);
    const iBranch = colIndex(["branch", "hub", "location"]);
    const iRoom = colIndex(["room"]);
    const iBed = colIndex(["bed"]);
    const iAdmission = colIndex(["admission", "joindate", "entry"]);
    const iRent = colIndex(["rent"]);
    const iDeposit = colIndex(["deposit", "security"]);
    const iAdvance = colIndex(["advance"]);
    const iIdType = colIndex(["idtype"]);
    const iIdNo = colIndex(["idnumber", "aadhaar", "idno"]);
    const iAddress = colIndex(["address"]);

    if (iName === -1 || iPhone === -1) {
      return {
        imported: 0,
        skipped: lines.length - 1,
        errors: ["CSV header must include at least 'name' and 'phone' columns."],
      };
    }

    const branches = this.getBranches();
    const today = new Date().toISOString().slice(0, 10);
    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let idx = 1; idx < lines.length; idx++) {
      const cols = parseCSVLine(lines[idx]);
      const name = cols[iName]?.trim();
      const phone = cols[iPhone]?.trim();
      if (!name || !phone) {
        skipped++;
        errors.push(`Row ${idx + 1}: Missing name or phone.`);
        continue;
      }

      const rawBranch = iBranch !== -1 ? cols[iBranch]?.trim() || "" : "";
      const matchedBranch =
        branches.find(
          (b) =>
            b.id.toLowerCase() === rawBranch.toLowerCase() ||
            b.locality.toLowerCase().includes(rawBranch.toLowerCase()) ||
            b.name.toLowerCase().includes(rawBranch.toLowerCase())
        )?.id ||
        (defaultBranchId && defaultBranchId !== "all" ? defaultBranchId : branches[0]?.id || "palayam-hub");

      const cleanDigits = phone.replace(/\D/g, "");
      const whatsapp = cleanDigits.startsWith("91") ? cleanDigits : `91${cleanDigits}`;
      const monthlyRent = Number(iRent !== -1 ? cols[iRent] : 6500) || 6500;
      const securityDeposit = Number(iDeposit !== -1 ? cols[iDeposit] : 5000) || 5000;
      const advancePaid = Number(iAdvance !== -1 ? cols[iAdvance] : securityDeposit) || 0;

      this.addResident({
        branchId: matchedBranch,
        name,
        phone,
        whatsapp,
        roomNo: (iRoom !== -1 ? cols[iRoom] : "") || "TBD",
        bedNo: (iBed !== -1 ? cols[iBed] : "") || "Bed A",
        admissionDate: (iAdmission !== -1 ? cols[iAdmission] : "") || today,
        monthlyRent,
        securityDeposit,
        advancePaid,
        idType: (iIdType !== -1 ? cols[iIdType] : "") || "Aadhaar Card",
        idNumber: iIdNo !== -1 ? cols[iIdNo] : "",
        permanentAddress: iAddress !== -1 ? cols[iAddress] : "",
        status: "Active",
        paymentStatus: "Pending",
        notes: "Imported via Bulk CSV",
      });
      imported++;
    }

    return { imported, skipped, errors };
  }

  // --- PG Rooms Catalog (Visual Room / Bed Availability Grid) ---
  static getRooms(branchId?: string): PGRoom[] {
    if (!this.isClient()) return [];
    const data = localStorage.getItem(STORAGE_KEYS.PG_ROOMS);
    let list: PGRoom[] = [];
    if (data) {
      try {
        list = JSON.parse(data);
      } catch {
        list = [];
      }
    }
    if (branchId && branchId !== "all") {
      return list.filter((r) => r.branchId === branchId);
    }
    return list;
  }

  static addRoom(room: Omit<PGRoom, "id">): PGRoom {
    const list = this.getRooms();
    const newRoom: PGRoom = {
      ...room,
      id: `room-${room.branchId}-${room.roomNo.replace(/[^a-zA-Z0-9]/g, "")}-${Date.now()}`,
      capacity: Math.max(1, Number(room.capacity) || 1),
      baseRent: Number(room.baseRent) || 6500,
    };
    list.push(newRoom);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.PG_ROOMS, JSON.stringify(list));
      upsertRowAsync("pg_rooms", newRoom as unknown as Record<string, unknown>);
    }
    return newRoom;
  }

  static updateRoom(id: string, updates: Partial<PGRoom>): PGRoom | null {
    const list = this.getRooms();
    const index = list.findIndex((r) => r.id === id);
    if (index === -1) return null;
    list[index] = { ...list[index], ...updates };
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.PG_ROOMS, JSON.stringify(list));
      upsertRowAsync("pg_rooms", list[index] as unknown as Record<string, unknown>);
    }
    return list[index];
  }

  static deleteRoom(id: string): void {
    const list = this.getRooms().filter((r) => r.id !== id);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.PG_ROOMS, JSON.stringify(list));
      deleteRowAsync("pg_rooms", id);
    }
  }

  // --- Booking Tokens & Cancellation Tracking ---
  static getBookingTokens(branchId?: string): BookingToken[] {
    if (!this.isClient()) return [];
    const data = localStorage.getItem(STORAGE_KEYS.BOOKING_TOKENS);
    let list: BookingToken[] = [];
    if (data) {
      try {
        list = JSON.parse(data);
      } catch {
        list = [];
      }
    }
    if (branchId && branchId !== "all") {
      return list.filter((t) => t.branchId === branchId);
    }
    return list;
  }

  static addBookingToken(token: Omit<BookingToken, "id">): BookingToken {
    const list = this.getBookingTokens();
    const newToken: BookingToken = {
      ...token,
      id: "tok-" + Date.now(),
      tokenAmount: Number(token.tokenAmount) || 0,
      status: token.status || "Active",
    };
    list.unshift(newToken);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.BOOKING_TOKENS, JSON.stringify(list));
      upsertRowAsync("booking_tokens", newToken as unknown as Record<string, unknown>);
    }
    return newToken;
  }

  static updateBookingToken(id: string, updates: Partial<BookingToken>): BookingToken | null {
    const list = this.getBookingTokens();
    const index = list.findIndex((t) => t.id === id);
    if (index === -1) return null;
    list[index] = { ...list[index], ...updates };
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.BOOKING_TOKENS, JSON.stringify(list));
      upsertRowAsync("booking_tokens", list[index] as unknown as Record<string, unknown>);
    }
    return list[index];
  }

  static cancelBookingToken(
    id: string,
    forfeitedAmount: number,
    refundedAmount: number,
    notes?: string
  ): BookingToken | null {
    return this.updateBookingToken(id, {
      status: "Cancelled",
      forfeitedAmount: Number(forfeitedAmount) || 0,
      refundedAmount: Number(refundedAmount) || 0,
      cancellationDate: new Date().toISOString().slice(0, 10),
      notes: notes?.trim() || "Booking cancelled",
    });
  }

  static convertTokenToResident(id: string, monthlyRent: number, securityDeposit: number): Resident | null {
    const token = this.getBookingTokens().find((t) => t.id === id);
    if (!token) return null;
    const cleanDigits = token.phone.replace(/\D/g, "");
    const resident = this.addResident({
      branchId: token.branchId,
      name: token.prospectName,
      phone: token.phone,
      whatsapp: cleanDigits.startsWith("91") ? cleanDigits : `91${cleanDigits}`,
      roomNo: token.roomNo || "TBD",
      bedNo: token.bedNo || "Bed A",
      admissionDate: token.expectedMoveInDate || new Date().toISOString().slice(0, 10),
      monthlyRent: Number(monthlyRent) || 6500,
      securityDeposit: Number(securityDeposit) || 5000,
      advancePaid: Number(token.tokenAmount) || 0,
      status: "Active",
      paymentStatus: "Pending",
      notes: `Converted from Booking Token (${token.id})`,
    });
    this.updateBookingToken(id, { status: "Converted" });
    return resident;
  }

  static deleteBookingToken(id: string): void {
    const list = this.getBookingTokens().filter((t) => t.id !== id);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.BOOKING_TOKENS, JSON.stringify(list));
      deleteRowAsync("booking_tokens", id);
    }
  }

  // --- Room-wise Asset Inventory ---
  static getAssets(branchId?: string): AssetItem[] {
    if (!this.isClient()) return [];
    const data = localStorage.getItem(STORAGE_KEYS.ASSETS);
    let list: AssetItem[] = [];
    if (data) {
      try {
        list = JSON.parse(data);
      } catch {
        list = [];
      }
    }
    if (branchId && branchId !== "all") {
      return list.filter((a) => a.branchId === branchId);
    }
    return list;
  }

  static addAsset(asset: Omit<AssetItem, "id">): AssetItem {
    const list = this.getAssets();
    const newAsset: AssetItem = {
      ...asset,
      id: "ast-" + Date.now() + "-" + Math.floor(Math.random() * 100),
      quantity: Math.max(1, Number(asset.quantity) || 1),
      purchaseCost: Number(asset.purchaseCost) || 0,
    };
    list.unshift(newAsset);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.ASSETS, JSON.stringify(list));
      upsertRowAsync("assets", newAsset as unknown as Record<string, unknown>);
    }
    return newAsset;
  }

  static updateAsset(id: string, updates: Partial<AssetItem>): AssetItem | null {
    const list = this.getAssets();
    const index = list.findIndex((a) => a.id === id);
    if (index === -1) return null;
    list[index] = { ...list[index], ...updates };
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.ASSETS, JSON.stringify(list));
      upsertRowAsync("assets", list[index] as unknown as Record<string, unknown>);
    }
    return list[index];
  }

  static deleteAsset(id: string): void {
    const list = this.getAssets().filter((a) => a.id !== id);
    if (this.isClient()) {
      localStorage.setItem(STORAGE_KEYS.ASSETS, JSON.stringify(list));
      deleteRowAsync("assets", id);
    }
  }

  static exportAssetsCSV(branchId?: string): string {
    const list = this.getAssets(branchId);
    const headers = [
      "ID",
      "Branch",
      "Room",
      "Asset Name",
      "Category",
      "Quantity",
      "Condition",
      "Brand/Model",
      "Purchase Cost (₹)",
      "Last Checked",
      "Notes",
    ];
    const rows = list.map((a) => [
      a.id,
      a.branchId,
      `"${a.roomNo}"`,
      `"${a.name.replace(/"/g, '""')}"`,
      a.category,
      a.quantity,
      a.condition,
      `"${(a.brandOrModel || "").replace(/"/g, '""')}"`,
      a.purchaseCost || 0,
      a.lastCheckedDate || "",
      `"${(a.notes || "").replace(/"/g, '""')}"`,
    ]);
    return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  }

  // --- Supabase Cloud Sync Bridges ---
  static async hydrateFromSupabase(): Promise<SyncResult> {
    return pullAllFromSupabase();
  }

  static async pushLocalToSupabase(): Promise<SyncResult> {
    return pushAllToSupabase();
  }
}
