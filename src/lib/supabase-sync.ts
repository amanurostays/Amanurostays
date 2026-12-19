import { getSupabaseClient, isSupabaseConfigured } from "./supabase";

export type SyncTableName =
  | "pg_branches"
  | "residents"
  | "rent_payments"
  | "advance_deposits"
  | "expenses"
  | "maintenance_tickets"
  | "onboarding_applications"
  | "portal_users"
  | "recurring_bills"
  | "staff_schedules"
  | "pg_rooms"
  | "booking_tokens"
  | "assets";

const TABLE_TO_KEY_MAP: Record<SyncTableName, string> = {
  pg_branches: "amanuro_branches",
  residents: "amanuro_residents",
  rent_payments: "amanuro_payments",
  advance_deposits: "amanuro_advances",
  expenses: "amanuro_expenses",
  maintenance_tickets: "amanuro_tickets",
  onboarding_applications: "amanuro_onboarding",
  portal_users: "amanuro_users_list",
  recurring_bills: "amanuro_recurring_bills",
  staff_schedules: "amanuro_staff_schedules",
  pg_rooms: "amanuro_pg_rooms",
  booking_tokens: "amanuro_booking_tokens",
  assets: "amanuro_assets",
};

function toSnakeCase(str: string): string {
  return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function toCamelCase(str: string): string {
  return str.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

export function objToSnake<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      out[toSnakeCase(key)] = value;
    }
  }
  return out;
}

export function objToCamel<T = Record<string, unknown>>(obj: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (key === "created_at" || key === "updated_at") continue;
    out[toCamelCase(key)] = value;
  }
  return out as T;
}

export const SYNC_EVENT = "amanuro-store-synced";
export const SYNC_META_KEY = "amanuro_last_sync_at";

export function dispatchSyncEvent(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  }
}

export function upsertRowAsync(
  table: SyncTableName,
  row: Record<string, unknown>
): void {
  if (typeof window === "undefined" || !isSupabaseConfigured()) return;
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const payload = objToSnake(row);
  void supabase
    .from(table)
    .upsert(payload, { onConflict: "id" })
    .then(({ error }) => {
      if (error) {
        console.warn(`[Supabase upsert ${table}]`, error.message);
      }
    });
}

export function deleteRowAsync(table: SyncTableName, id: string): void {
  if (typeof window === "undefined" || !isSupabaseConfigured()) return;
  const supabase = getSupabaseClient();
  if (!supabase) return;

  void supabase
    .from(table)
    .delete()
    .eq("id", id)
    .then(({ error }) => {
      if (error) {
        console.warn(`[Supabase delete ${table}]`, error.message);
      }
    });
}

export interface SyncResult {
  ok: boolean;
  message: string;
  counts: Partial<Record<SyncTableName, number>>;
  errors: string[];
}

export async function pullAllFromSupabase(): Promise<SyncResult> {
  const counts: Partial<Record<SyncTableName, number>> = {};
  const errors: string[] = [];

  if (typeof window === "undefined") {
    return { ok: false, message: "Client-only sync", counts, errors };
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, message: "Supabase not configured", counts, errors };
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase client unavailable", counts, errors };
  }

  const tables = Object.keys(TABLE_TO_KEY_MAP) as SyncTableName[];
  await Promise.all(
    tables.map(async (table) => {
      try {
        const { data, error } = await supabase.from(table).select("*");
        if (error) {
          errors.push(`${table}: ${error.message}`);
          return;
        }
        if (Array.isArray(data)) {
          counts[table] = data.length;
          // Avoid wiping local branches/users if cloud table is completely empty
          if ((table === "pg_branches" || table === "portal_users") && data.length === 0) {
            return;
          }
          const camelRows = data.map((row) => objToCamel(row as Record<string, unknown>));
          localStorage.setItem(TABLE_TO_KEY_MAP[table], JSON.stringify(camelRows));
        }
      } catch (err) {
        errors.push(`${table}: ${err instanceof Error ? err.message : "Unknown error"}`);
      }
    })
  );

  if (errors.length === 0) {
    localStorage.setItem(SYNC_META_KEY, new Date().toISOString());
    dispatchSyncEvent();
    return { ok: true, message: "Synced from Supabase Cloud", counts, errors };
  }

  dispatchSyncEvent();
  return {
    ok: errors.length < tables.length,
    message: `Partial sync (${errors.length} table error${errors.length > 1 ? "s" : ""})`,
    counts,
    errors,
  };
}

export async function pushAllToSupabase(): Promise<SyncResult> {
  const counts: Partial<Record<SyncTableName, number>> = {};
  const errors: string[] = [];

  if (typeof window === "undefined") {
    return { ok: false, message: "Client-only sync", counts, errors };
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, message: "Supabase not configured", counts, errors };
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase client unavailable", counts, errors };
  }

  // Push parents before children to respect foreign key constraints
  const orderedTables: SyncTableName[] = [
    "pg_branches",
    "portal_users",
    "residents",
    "rent_payments",
    "advance_deposits",
    "expenses",
    "maintenance_tickets",
    "onboarding_applications",
    "recurring_bills",
    "staff_schedules",
    "pg_rooms",
    "booking_tokens",
    "assets",
  ];

  for (const table of orderedTables) {
    try {
      const raw = localStorage.getItem(TABLE_TO_KEY_MAP[table]);
      if (!raw) {
        counts[table] = 0;
        continue;
      }
      const parsed = JSON.parse(raw) as Record<string, unknown>[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        counts[table] = 0;
        continue;
      }
      const payload = parsed.map((row) => objToSnake(row));
      const { error } = await supabase.from(table).upsert(payload, { onConflict: "id" });
      if (error) {
        errors.push(`${table}: ${error.message}`);
      } else {
        counts[table] = payload.length;
      }
    } catch (err) {
      errors.push(`${table}: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
  }

  if (errors.length === 0) {
    localStorage.setItem(SYNC_META_KEY, new Date().toISOString());
    dispatchSyncEvent();
    return { ok: true, message: "All local records pushed to Supabase Cloud!", counts, errors };
  }

  return {
    ok: errors.length < orderedTables.length,
    message: `Push finished with ${errors.length} error${errors.length > 1 ? "s" : ""}`,
    counts,
    errors,
  };
}
