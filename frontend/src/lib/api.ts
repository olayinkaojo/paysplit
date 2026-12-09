const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";

export function formatNaira(kobo: number | null | undefined): string {
  const safeKobo = typeof kobo === "number" ? kobo : 0;
  const naira = safeKobo / 100;
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
  }).format(naira);
}

export function nairaToKobo(nairaInput: string | number): number {
  const numeric = typeof nairaInput === "string" ? parseFloat(nairaInput) : nairaInput;
  if (Number.isNaN(numeric) || numeric < 0) return 0;
  return Math.round(numeric * 100);
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("paysplit_token");
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("paysplit_token", token);
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("paysplit_token");
}

export interface PrimaryAccount {
  id: string;
  account_number: string;
  account_name: string;
  bank_name: string;
  balance_kobo: number;
}

export interface UserProfile {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  country: string;
  phone_number?: string | null;
  role: "USER" | "ADMIN";
  is_email_verified: boolean;
  kyc_status: "pending" | "approved" | "rejected";
  kyc_tier: number;
  employer_name?: string | null;
  expected_salary_kobo?: number | null;
  expected_payday?: number | null;
  primary_account?: PrimaryAccount | null;
}

export interface Wallet {
  id: string;
  name: string;
  category: string;
  target_amount_kobo?: number | null;
  description?: string | null;
  balance_kobo: number;
  created_at: string;
}

export interface Beneficiary {
  id: string;
  name: string;
  category: string;
  bank_code: string;
  bank_name: string;
  account_number: string;
  account_name: string;
  narration?: string | null;
}

export interface SplitRule {
  id: string;
  name: string;
  destination_type: "WALLET" | "BENEFICIARY";
  wallet_id?: string | null;
  beneficiary_id?: string | null;
  allocation_method: "FIXED" | "PERCENTAGE";
  fixed_amount_kobo?: number | null;
  percentage_bps?: number | null;
  priority: number;
  status: "ACTIVE" | "PAUSED";
}

export interface TransactionItem {
  id: string;
  reference: string;
  tx_type: string;
  status: string;
  description: string;
  amount_kobo: number;
  provider_transfer_ref?: string | null;
  created_at: string;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    clearToken();
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    throw new Error("Session expired. Please log in again.");
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const message =
      (data && (data.detail || data.message)) ||
      `Request failed with status ${res.status}`;
    throw new Error(typeof message === "string" ? message : JSON.stringify(message));
  }

  return data as T;
}
