-- ====================================================================
-- AMANURO STAYS - COMPLETE MULTI-PG OPERATIONS SCHEMA (v3)
-- Includes: Branches, Residents (Hold, Transfer History, Agreement),
-- Payments (Partial), Advances, Expenses, Recurring Bills, Tickets,
-- Onboarding (Digital Rules), Users, Staff Roster (Verification & Payroll),
-- Rooms Grid, Booking Tokens, and Asset Inventory.
--
-- Run this in your Supabase SQL Editor.
-- Note: Uses TEXT primary keys so both app-generated IDs and UUIDs work seamlessly.
-- ====================================================================

-- ====================================================================
-- SAFE / IDEMPOTENT: No DROP TABLE statements! Re-running this script
-- will NOT delete or overwrite any existing live data.
-- ====================================================================

-- 1. PG Branches Table
CREATE TABLE IF NOT EXISTS public.pg_branches (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  locality TEXT NOT NULL,
  city TEXT DEFAULT 'Trivandrum',
  address TEXT,
  phone TEXT DEFAULT '+91 6282830532',
  total_beds INT NOT NULL DEFAULT 45,
  status TEXT DEFAULT 'Active',
  house_rules TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Safely ensure new columns exist on older databases
ALTER TABLE public.pg_branches ADD COLUMN IF NOT EXISTS house_rules TEXT;
ALTER TABLE public.staff_schedules ADD COLUMN IF NOT EXISTS assigned_branch_ids JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.recurring_bills ADD COLUMN IF NOT EXISTS frequency TEXT DEFAULT 'monthly';

-- Seed Initial PG Branches
INSERT INTO public.pg_branches (id, name, locality, address, total_beds, status)
VALUES
  ('palayam-hub', 'Amanuro Stays - Palayam Hub', 'Palayam Hub', 'Palayam, Thiruvananthapuram, Kerala - 695034', 50, 'Active'),
  ('pattom-hub', 'Amanuro Stays - Pattom Hub', 'Pattom Hub', 'Pattom Hub, Thiruvananthapuram, Kerala - 695004', 45, 'Active'),
  ('vellayambalam-hub', 'Amanuro Stays - Vellayambalam Hub', 'Vellayambalam Hub', 'Vellayambalam Hub, Thiruvananthapuram - 695010', 45, 'Active'),
  ('sasthamangalam-hub', 'Amanuro Stays - Sasthamangalam Hub', 'Sasthamangalam Hub', 'Sasthamangalam Hub, Thiruvananthapuram - 695010', 40, 'Active')
ON CONFLICT (id) DO NOTHING;

-- 2. Residents Table (with Hold, Checkout, Agreement & Transfer History)
CREATE TABLE IF NOT EXISTS public.residents (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES public.pg_branches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  whatsapp TEXT,
  room_no TEXT NOT NULL,
  bed_no TEXT,
  admission_date TEXT,
  monthly_rent NUMERIC(10, 2) NOT NULL DEFAULT 6500,
  security_deposit NUMERIC(10, 2) NOT NULL DEFAULT 5000,
  advance_paid NUMERIC(10, 2) NOT NULL DEFAULT 0,
  advance_status TEXT DEFAULT 'Pending',
  advance_date TEXT,
  status TEXT DEFAULT 'Active', -- 'Active', 'Notice', 'On Hold', 'Checked Out'
  id_type TEXT DEFAULT 'Aadhaar Card',
  id_number TEXT,
  id_proof_url TEXT,
  permanent_address TEXT,
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  workplace_or_college TEXT,
  blood_group TEXT,
  on_notice BOOLEAN DEFAULT FALSE,
  notice_date TEXT,
  expected_checkout_date TEXT,
  actual_checkout_date TEXT,
  hold_start_date TEXT,
  hold_reason TEXT,
  agreement_accepted BOOLEAN DEFAULT FALSE,
  agreement_accepted_at TEXT,
  agreement_signature TEXT,
  transfer_history JSONB DEFAULT '[]'::jsonb,
  deposit_refunded NUMERIC(10, 2),
  deposit_deductions NUMERIC(10, 2),
  deposit_settlement_date TEXT,
  deposit_settlement_notes TEXT,
  notes TEXT,
  last_payment_date TEXT,
  last_paid_month TEXT,
  payment_status TEXT DEFAULT 'Pending', -- 'Paid', 'Partial', 'Pending', 'Overdue', 'On Hold'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Rent Payments Table (Supports Partial Payments)
CREATE TABLE IF NOT EXISTS public.rent_payments (
  id TEXT PRIMARY KEY,
  resident_id TEXT,
  resident_name TEXT NOT NULL,
  branch_id TEXT NOT NULL REFERENCES public.pg_branches(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL,
  payment_date TEXT NOT NULL,
  month_for TEXT NOT NULL,
  payment_mode TEXT NOT NULL DEFAULT 'UPI',
  transaction_ref TEXT,
  notes TEXT,
  is_partial BOOLEAN DEFAULT FALSE,
  balance_remaining NUMERIC(10, 2) DEFAULT 0,
  recorded_by TEXT DEFAULT 'Staff',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Advance / Security Deposits Ledger
CREATE TABLE IF NOT EXISTS public.advance_deposits (
  id TEXT PRIMARY KEY,
  resident_id TEXT,
  resident_name TEXT NOT NULL,
  branch_id TEXT NOT NULL REFERENCES public.pg_branches(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'COLLECTED', -- 'COLLECTED', 'REFUNDED', 'ADJUSTED_TO_RENT'
  amount NUMERIC(10, 2) NOT NULL,
  date TEXT NOT NULL,
  payment_mode TEXT NOT NULL DEFAULT 'UPI',
  transaction_ref TEXT,
  notes TEXT,
  recorded_by TEXT DEFAULT 'Staff',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Expenses Table
CREATE TABLE IF NOT EXISTS public.expenses (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES public.pg_branches(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  expense_date TEXT NOT NULL,
  paid_to TEXT,
  description TEXT,
  receipt_url TEXT,
  recorded_by TEXT DEFAULT 'Staff',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Maintenance Tickets Table
CREATE TABLE IF NOT EXISTS public.maintenance_tickets (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES public.pg_branches(id) ON DELETE CASCADE,
  room_no TEXT NOT NULL,
  bed_no TEXT,
  resident_name TEXT NOT NULL,
  resident_phone TEXT NOT NULL,
  category TEXT NOT NULL,
  urgency TEXT DEFAULT 'Normal',
  description TEXT NOT NULL,
  photo_url TEXT,
  status TEXT DEFAULT 'Reported', -- 'Reported', 'In Progress', 'Resolved'
  reported_date TEXT,
  reported_time TEXT,
  assigned_to TEXT,
  resolved_date TEXT,
  repair_cost NUMERIC(10, 2),
  resolution_notes TEXT,
  expense_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Digital Onboarding Applications (with Rule Acceptance & Signature)
CREATE TABLE IF NOT EXISTS public.onboarding_applications (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES public.pg_branches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  whatsapp TEXT,
  permanent_address TEXT NOT NULL,
  workplace_or_college TEXT,
  emergency_contact_name TEXT NOT NULL,
  emergency_contact_phone TEXT NOT NULL,
  blood_group TEXT,
  id_type TEXT DEFAULT 'Aadhaar Card',
  id_number TEXT NOT NULL,
  id_photo_url TEXT,
  room_preference TEXT,
  planned_move_in_date TEXT,
  status TEXT DEFAULT 'Pending Review', -- 'Pending Review', 'Approved', 'Declined'
  assigned_room_no TEXT,
  assigned_bed_no TEXT,
  monthly_rent NUMERIC(10, 2),
  security_deposit NUMERIC(10, 2),
  advance_paid NUMERIC(10, 2),
  rules_accepted BOOLEAN DEFAULT FALSE,
  rules_accepted_at TEXT,
  signature_name TEXT,
  notes TEXT,
  submitted_at TEXT
);

-- 8. Portal Users & Staff Credentials
CREATE TABLE IF NOT EXISTS public.portal_users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  email TEXT,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'STAFF_CARETAKER',
  assigned_branch_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO public.portal_users (id, username, password, email, name, role, assigned_branch_id)
VALUES
  ('user-admin', 'admin', 'admin@amanuro', 'admin@amanuro.in', 'Amanuro Managing Partner', 'PARTNER_OWNER', NULL),
  ('user-staff-palayam', 'palayam.staff', 'staff123', 'palayam.staff@amanuro.in', 'Sunil (Palayam Warden)', 'STAFF_CARETAKER', 'palayam-hub'),
  ('user-staff-pattom', 'pattom.staff', 'staff123', 'pattom.staff@amanuro.in', 'Manoj (Pattom Caretaker)', 'STAFF_CARETAKER', 'pattom-hub'),
  ('user-staff-vellayambalam', 'vellayambalam.staff', 'staff123', 'vellayambalam.staff@amanuro.in', 'Praveen (Vellayambalam Staff)', 'STAFF_CARETAKER', 'vellayambalam-hub'),
  ('user-staff-sasthamangalam', 'sasthamangalam.staff', 'staff123', 'sasthamangalam.staff@amanuro.in', 'Rajesh (Sasthamangalam Warden)', 'STAFF_CARETAKER', 'sasthamangalam-hub')
ON CONFLICT (id) DO NOTHING;

-- 9. Recurring Utility Bills (Wi-Fi, KSEB, Water)
CREATE TABLE IF NOT EXISTS public.recurring_bills (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES public.pg_branches(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  provider TEXT NOT NULL,
  account_ref TEXT,
  expected_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  due_day INT NOT NULL DEFAULT 5,
  frequency TEXT DEFAULT 'monthly', -- 'monthly', 'bimonthly'
  auto_pay_enabled BOOLEAN DEFAULT FALSE,
  payment_mode TEXT DEFAULT 'Manual UPI',
  last_paid_month TEXT,
  last_paid_date TEXT,
  notes TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Staff Roster, Cleaning Verification & Payroll Register
CREATE TABLE IF NOT EXISTS public.staff_schedules (
  id TEXT PRIMARY KEY,
  staff_name TEXT NOT NULL,
  role TEXT NOT NULL,
  phone TEXT NOT NULL,
  whatsapp TEXT,
  branch_id TEXT NOT NULL REFERENCES public.pg_branches(id) ON DELETE CASCADE,
  assigned_branch_ids JSONB DEFAULT '[]'::jsonb,
  days JSONB DEFAULT '[]'::jsonb,
  time_slot TEXT,
  tasks TEXT,
  active BOOLEAN DEFAULT TRUE,
  last_completed_dates JSONB DEFAULT '[]'::jsonb,
  verified_records JSONB DEFAULT '{}'::jsonb,
  attendance JSONB DEFAULT '{}'::jsonb,
  wage_type TEXT DEFAULT 'Monthly', -- 'Monthly', 'Per Day'
  monthly_salary NUMERIC(10, 2) DEFAULT 0,
  daily_rate NUMERIC(10, 2) DEFAULT 0,
  salary_payments JSONB DEFAULT '[]'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. PG Rooms Catalog (for Visual Room / Bed Availability Grid)
CREATE TABLE IF NOT EXISTS public.pg_rooms (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES public.pg_branches(id) ON DELETE CASCADE,
  room_no TEXT NOT NULL,
  floor TEXT DEFAULT 'Ground Floor',
  room_type TEXT DEFAULT 'Twin Sharing',
  capacity INT NOT NULL DEFAULT 2,
  base_rent NUMERIC(10, 2) DEFAULT 6500,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. Booking Tokens & Cancellation Tracking
CREATE TABLE IF NOT EXISTS public.booking_tokens (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES public.pg_branches(id) ON DELETE CASCADE,
  prospect_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  room_no TEXT,
  bed_no TEXT,
  token_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  token_date TEXT NOT NULL,
  expected_move_in_date TEXT,
  payment_mode TEXT DEFAULT 'UPI',
  status TEXT DEFAULT 'Active', -- 'Active', 'Converted', 'Cancelled'
  forfeited_amount NUMERIC(10, 2) DEFAULT 0,
  refunded_amount NUMERIC(10, 2) DEFAULT 0,
  cancellation_date TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. Room-wise Asset Inventory
CREATE TABLE IF NOT EXISTS public.assets (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES public.pg_branches(id) ON DELETE CASCADE,
  room_no TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL, -- 'Furniture', 'Electrical', 'Appliance', 'Plumbing', 'Network', 'Other'
  quantity INT NOT NULL DEFAULT 1,
  condition TEXT DEFAULT 'Good', -- 'Good', 'Needs Repair', 'Damaged', 'Missing'
  brand_or_model TEXT,
  purchase_date TEXT,
  purchase_cost NUMERIC(10, 2) DEFAULT 0,
  last_checked_date TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. Row Level Security & Access Policies
ALTER TABLE public.pg_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.residents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rent_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advance_deposits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.onboarding_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pg_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access pg_branches" ON public.pg_branches;
CREATE POLICY "Public access pg_branches" ON public.pg_branches FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public access residents" ON public.residents;
CREATE POLICY "Public access residents" ON public.residents FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public access rent_payments" ON public.rent_payments;
CREATE POLICY "Public access rent_payments" ON public.rent_payments FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public access advance_deposits" ON public.advance_deposits;
CREATE POLICY "Public access advance_deposits" ON public.advance_deposits FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public access expenses" ON public.expenses;
CREATE POLICY "Public access expenses" ON public.expenses FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public access maintenance_tickets" ON public.maintenance_tickets;
CREATE POLICY "Public access maintenance_tickets" ON public.maintenance_tickets FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public access onboarding_applications" ON public.onboarding_applications;
CREATE POLICY "Public access onboarding_applications" ON public.onboarding_applications FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public access portal_users" ON public.portal_users;
CREATE POLICY "Public access portal_users" ON public.portal_users FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public access recurring_bills" ON public.recurring_bills;
CREATE POLICY "Public access recurring_bills" ON public.recurring_bills FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public access staff_schedules" ON public.staff_schedules;
CREATE POLICY "Public access staff_schedules" ON public.staff_schedules FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public access pg_rooms" ON public.pg_rooms;
CREATE POLICY "Public access pg_rooms" ON public.pg_rooms FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public access booking_tokens" ON public.booking_tokens;
CREATE POLICY "Public access booking_tokens" ON public.booking_tokens FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Public access assets" ON public.assets;
CREATE POLICY "Public access assets" ON public.assets FOR ALL USING (true) WITH CHECK (true);
