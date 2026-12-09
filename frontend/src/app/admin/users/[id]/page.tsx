"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Copy,
  Loader2,
  Play,
  Search,
  Wallet as WalletIcon,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  apiFetch,
  Beneficiary,
  formatNaira,
  getToken,
  SplitRule,
  TransactionItem,
  UserProfile,
  Wallet,
} from "@/lib/api";

type TabKey = "transactions" | "split" | "wallets" | "beneficiary" | "profile";

interface InspectedUser extends UserProfile {
  created_at?: string | null;
  masked_id_number?: string | null;
  id_type?: string | null;
}

interface AdminUserDetailResponse {
  user: InspectedUser;
  wallets: Wallet[];
  beneficiaries: Beneficiary[];
  split_rules: SplitRule[];
  transactions: TransactionItem[];
}

const WALLET_THEMES = [
  {
    bg: "bg-gradient-to-b from-[#EAFBF0] to-white border-emerald-100",
    iconBg: "bg-emerald-500 text-white",
  },
  {
    bg: "bg-gradient-to-b from-[#FFF1F0] to-white border-rose-100",
    iconBg: "bg-rose-500 text-white",
  },
  {
    bg: "bg-gradient-to-b from-[#F5F0FF] to-white border-purple-100",
    iconBg: "bg-purple-600 text-white",
  },
];

function ordinal(day: number): string {
  if (day > 3 && day < 21) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

function AdminUserDetailContent() {
  const params = useParams<{ id: string }>();
  const userId = params?.id;
  const router = useRouter();

  const [adminUser, setAdminUser] = useState<UserProfile | null>(null);
  const [detail, setDetail] = useState<AdminUserDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>("transactions");
  const [searchQuery, setSearchQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [paying, setPaying] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!getToken()) {
      router.push("/admin/login");
      return;
    }
    if (!userId) return;

    try {
      const me = await apiFetch<UserProfile>("/me");
      if (me.role !== "ADMIN") {
        router.push("/admin/login");
        return;
      }
      setAdminUser(me);
      const data = await apiFetch<AdminUserDetailResponse>(`/admin/users/${userId}`);
      setDetail(data);
    } catch {
      router.push("/admin/users");
    } finally {
      setLoading(false);
    }
  }, [router, userId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handlePaySalary() {
    if (!detail) return;
    setPaying(true);
    try {
      await apiFetch(`/admin/users/${detail.user.id}/pay-salary`, { method: "POST" });
      setToast(
        `Disbursed ${formatNaira(detail.user.expected_salary_kobo || 0)} to ${detail.user.first_name} ${detail.user.last_name} and executed their split rules.`
      );
      await loadDetail();
    } catch (err: unknown) {
      setToast(err instanceof Error ? err.message : "Salary disbursement failed");
    } finally {
      setPaying(false);
    }
  }

  function copyAccountNumber() {
    if (!detail?.user.primary_account) return;
    navigator.clipboard.writeText(detail.user.primary_account.account_number);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading || !detail) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA]">
        <Loader2 className="h-6 w-6 animate-spin text-[#27A6FF]" />
      </div>
    );
  }

  const { user: emp, wallets, beneficiaries, split_rules: rules, transactions } = detail;
  const totalWalletsKobo = wallets.reduce((sum, w) => sum + w.balance_kobo, 0);
  const primaryKobo = emp.primary_account?.balance_kobo ?? 0;
  const activeRuleCount = rules.filter((r) => r.status === "ACTIVE").length;
  const uniqueBenCategories = new Set(beneficiaries.map((b) => b.category)).size;
  const initials = `${emp.first_name?.[0] || ""}${emp.last_name?.[0] || ""}`.toUpperCase();
  const isVerified = emp.kyc_status === "approved";

  const filteredTx = transactions.filter(
    (tx) =>
      !searchQuery ||
      tx.reference.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredRules = rules.filter(
    (r) => !searchQuery || r.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredBeneficiaries = beneficiaries.filter(
    (b) =>
      !searchQuery ||
      b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.bank_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <AppShell user={adminUser}>
      {toast && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Header & Breadcrumbs */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/admin/users"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <h1 className="text-xl font-semibold text-slate-900">Employee Inspection</h1>
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            <Link href="/admin" className="text-[#27A6FF] hover:underline">
              Dashboard
            </Link>{" "}
            /{" "}
            <Link href="/admin/users" className="text-[#27A6FF] hover:underline">
              Manage Users
            </Link>{" "}
            / <span className="text-slate-600">{emp.first_name} {emp.last_name}</span>
          </p>
        </div>

        <button
          type="button"
          disabled={!isVerified || paying}
          onClick={handlePaySalary}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#27A6FF] px-4 py-2.5 text-xs font-medium text-white shadow-xs transition hover:bg-[#1996F0] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 sm:self-auto"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          {paying
            ? "Disbursing..."
            : `Pay salary (${formatNaira(emp.expected_salary_kobo || 0)})`}
        </button>
      </div>

      {/* Employee Profile Header Card */}
      <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/70 bg-white p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#E8F5FF] text-lg font-semibold text-[#0084E8]">
            {initials}
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-semibold text-slate-900">
                {emp.first_name} {emp.last_name}
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  isVerified
                    ? "bg-emerald-50 text-emerald-600"
                    : "bg-amber-50 text-amber-600"
                }`}
              >
                {isVerified ? "Verified" : "Pending KYC"}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span>{emp.email}</span>
              <span>Country: {emp.country}</span>
              <span>Employer: {emp.employer_name || "Talent Nation"}</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-[#F2F8FF] px-4 py-2.5 text-right">
          <p className="text-[11px] text-slate-500">Primary Salary Remainder</p>
          <p className="mt-0.5 text-lg font-semibold text-slate-900">
            {formatNaira(primaryKobo)}
          </p>
        </div>
      </div>

      {/* 4 Ice-Blue KPI Cards */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("wallets")}
          className="group rounded-2xl bg-[#F2F8FF] p-5 text-left transition hover:bg-[#E7F3FF]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Active Wallet</span>
            <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
          </div>
          <p className="mt-4 text-2xl font-semibold text-slate-900">{wallets.length}</p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Cumulative balance: {formatNaira(totalWalletsKobo)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("beneficiary")}
          className="group rounded-2xl bg-[#F2F8FF] p-5 text-left transition hover:bg-[#E7F3FF]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Saved Beneficiaries</span>
            <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
          </div>
          <p className="mt-4 text-2xl font-semibold text-slate-900">{beneficiaries.length}</p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Across {uniqueBenCategories || 1} {uniqueBenCategories === 1 ? "category" : "categories"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("split")}
          className="group rounded-2xl bg-[#F2F8FF] p-5 text-left transition hover:bg-[#E7F3FF]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Active Split Rule</span>
            <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
          </div>
          <p className="mt-4 text-2xl font-semibold text-slate-900">{activeRuleCount}</p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            {rules.length} total rules configured
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          className="group rounded-2xl bg-[#F2F8FF] p-5 text-left transition hover:bg-[#E7F3FF]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Expected Salary Date</span>
            <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
          </div>
          <p className="mt-4 text-2xl font-semibold text-slate-900">
            {ordinal(emp.expected_payday || 25)} of month
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Expected: {formatNaira(emp.expected_salary_kobo || 0)}
          </p>
        </button>
      </div>

      {/* 5 Pill Tabs */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-white p-1">
          {(
            [
              { key: "transactions", label: "Transactions" },
              { key: "split", label: "Split" },
              { key: "wallets", label: "Wallets" },
              { key: "beneficiary", label: "Beneficiary" },
              { key: "profile", label: "Profile & Verification" },
            ] as Array<{ key: TabKey; label: string }>
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setSearchQuery("");
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === tab.key
                  ? "bg-slate-100 text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: TRANSACTIONS */}
      {activeTab === "transactions" && (
        <div className="mt-5 rounded-2xl border border-slate-200/80 bg-white p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h3 className="text-base font-semibold text-slate-900">Financial Activity</h3>
            <div className="relative">
              <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search"
                className="rounded-xl border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-800 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400">
                  <th className="pb-3 font-medium">Reference</th>
                  <th className="pb-3 font-medium">Description</th>
                  <th className="pb-3 font-medium">Type</th>
                  <th className="pb-3 font-medium">Date</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTx.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      No ledger transactions for this employee yet.
                    </td>
                  </tr>
                ) : (
                  filteredTx.map((tx) => {
                    const isCredit = tx.tx_type === "SALARY_PAYIN";
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 font-mono text-slate-700">{tx.reference}</td>
                        <td className="py-3.5 font-medium text-slate-800">
                          {tx.description || tx.tx_type}
                        </td>
                        <td className="py-3.5">
                          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600">
                            {tx.tx_type.replace("_", " ")}
                          </span>
                        </td>
                        <td className="py-3.5 text-slate-500">
                          {new Date(tx.created_at).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </td>
                        <td className="py-3.5">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-600">
                            Success
                          </span>
                        </td>
                        <td
                          className={`py-3.5 text-right font-semibold ${
                            isCredit ? "text-emerald-600" : "text-slate-700"
                          }`}
                        >
                          {isCredit ? "" : "-"}
                          {formatNaira(tx.amount_kobo)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: SPLIT */}
      {activeTab === "split" && (
        <div className="mt-5 rounded-2xl border border-slate-200/80 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">Configured Split Rules</h3>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400">
                  <th className="pb-3 font-medium">Priority</th>
                  <th className="pb-3 font-medium">Rule Name</th>
                  <th className="pb-3 font-medium">Destination</th>
                  <th className="pb-3 font-medium">Allocation</th>
                  <th className="pb-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRules.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No split rules configured by this employee.
                    </td>
                  </tr>
                ) : (
                  filteredRules.map((r) => {
                    const dest =
                      r.destination_type === "WALLET"
                        ? `${wallets.find((w) => w.id === r.wallet_id)?.name || "Wallet"} (Wallet)`
                        : `${beneficiaries.find((b) => b.id === r.beneficiary_id)?.name || "Beneficiary"} (Bank)`;
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 font-mono font-semibold text-[#0084E8]">
                          #{r.priority}
                        </td>
                        <td className="py-3.5 font-medium text-slate-800">{r.name}</td>
                        <td className="py-3.5 text-slate-600">{dest}</td>
                        <td className="py-3.5 font-semibold text-slate-900">
                          {r.allocation_method === "FIXED"
                            ? formatNaira(r.fixed_amount_kobo)
                            : `${((r.percentage_bps || 0) / 100).toFixed(0)}%`}
                        </td>
                        <td className="py-3.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              r.status === "ACTIVE"
                                ? "bg-emerald-50 text-emerald-600"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {r.status === "ACTIVE" ? "Active" : "Paused"}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: WALLETS */}
      {activeTab === "wallets" && (
        <div className="mt-5">
          {wallets.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-400">
              No purpose wallets created by this employee.
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-3">
              {wallets.map((w, idx) => {
                const theme = WALLET_THEMES[idx % WALLET_THEMES.length];
                const target = w.target_amount_kobo || 0;
                const pct =
                  target > 0
                    ? Math.min(100, Math.round((w.balance_kobo / target) * 100))
                    : 0;
                return (
                  <div
                    key={w.id}
                    className={`rounded-2xl border p-5 shadow-2xs ${theme.bg}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-xl ${theme.iconBg}`}
                        >
                          <WalletIcon className="h-4 w-4" />
                        </div>
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900">{w.name}</h4>
                          <p className="text-[11px] text-slate-500">{w.category}</p>
                        </div>
                      </div>
                      <p className="text-base font-bold text-slate-900">
                        {formatNaira(w.balance_kobo)}
                      </p>
                    </div>

                    <div className="mt-5">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Target: {target > 0 ? formatNaira(target) : "No cap"}</span>
                        {target > 0 && (
                          <span className="font-semibold text-slate-700">{pct}%</span>
                        )}
                      </div>
                      <div className="relative mt-2 h-3 w-full rounded-full bg-slate-200/80">
                        <div
                          className="h-full rounded-full bg-slate-900"
                          style={{ width: `${target > 0 ? pct : 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: BENEFICIARY */}
      {activeTab === "beneficiary" && (
        <div className="mt-5 rounded-2xl border border-slate-200/80 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">Saved Beneficiaries</h3>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400">
                  <th className="pb-3 font-medium">Recipient</th>
                  <th className="pb-3 font-medium">Bank Name</th>
                  <th className="pb-3 font-medium">Account Number</th>
                  <th className="pb-3 font-medium">Category</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBeneficiaries.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-400">
                      No external beneficiaries saved by this employee.
                    </td>
                  </tr>
                ) : (
                  filteredBeneficiaries.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 font-medium text-slate-800">
                        {b.account_name || b.name}
                      </td>
                      <td className="py-3.5 text-slate-600">{b.bank_name}</td>
                      <td className="py-3.5 font-mono text-slate-600">
                        *****{b.account_number.slice(-4)}
                      </td>
                      <td className="py-3.5">
                        <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600">
                          {b.category}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: PROFILE & VERIFICATION */}
      {activeTab === "profile" && (
        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 lg:col-span-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Virtual Salary Account</h3>
              <div className="mt-3 rounded-xl border border-slate-200/80 bg-[#FAFAFA] p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] text-slate-400">Account Number:</p>
                    <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-slate-900">
                      {emp.primary_account?.account_number || "Not provisioned"}
                    </p>
                  </div>
                  {emp.primary_account && (
                    <button
                      type="button"
                      onClick={copyAccountNumber}
                      className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
                    >
                      {copied ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>

                <div className="mt-4 space-y-2 text-xs">
                  <div>
                    <p className="text-[11px] text-slate-400">Bank Name:</p>
                    <p className="font-medium text-slate-900">
                      {emp.primary_account?.bank_name || "Paystack-Titan"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Government ID:</p>
                    <p className="font-mono font-medium text-slate-900">
                      {emp.id_type ? `${emp.id_type}: ${emp.masked_id_number}` : "Pending"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 lg:col-span-7">
            <h3 className="text-sm font-semibold text-slate-900">Compliance & KYC Status</h3>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-slate-200/80 p-4">
                <div>
                  <p className="text-sm font-medium text-slate-900">Email Verification</p>
                  <p className="mt-0.5 text-xs text-slate-400">{emp.email}</p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    emp.is_email_verified
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-amber-50 text-amber-600"
                  }`}
                >
                  {emp.is_email_verified ? "Verified" : "Unverified"}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200/80 p-4">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    Identity Verification & DVA
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Tier {emp.kyc_tier} • {emp.employer_name || "No employer set"}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                    isVerified
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-amber-50 text-amber-600"
                  }`}
                >
                  {emp.kyc_status}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}


export default function AdminUserDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
          Loading user profile...
        </div>
      }
    >
      <AdminUserDetailContent />
    </Suspense>
  );
}
