"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Check,
  ChevronRight,
  Copy,
  Loader2,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  Wallet as WalletIcon,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  apiFetch,
  Beneficiary,
  formatNaira,
  getToken,
  nairaToKobo,
  SplitRule,
  TransactionItem,
  UserProfile,
  Wallet,
} from "@/lib/api";

type TabKey = "transactions" | "split" | "wallets" | "beneficiary" | "profile";

interface BankOption {
  name: string;
  code: string;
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

function ordinalSuffix(day: number): string {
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

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [rules, setRules] = useState<SplitRule[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [banks, setBanks] = useState<BankOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<TabKey>("transactions");
  const [searchQuery, setSearchQuery] = useState("");
  const [txFilter, setTxFilter] = useState<"ALL" | "CREDIT" | "DEBIT">("ALL");
  const [ruleFilter, setRuleFilter] = useState<"ALL" | "ACTIVE" | "PAUSED">("ALL");
  const [copied, setCopied] = useState(false);

  // Modals
  const [modal, setModal] = useState<
    null | "simulate" | "wallet" | "beneficiary" | "rule"
  >(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Simulate Payday Form
  const [simAmount, setSimAmount] = useState("850000");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Create Wallet Form
  const [wName, setWName] = useState("");
  const [wCategory, setWCategory] = useState("Savings");
  const [wTarget, setWTarget] = useState("1500000");

  // Create Beneficiary Form
  const [bName, setBName] = useState("");
  const [bCategory, setBCategory] = useState("Family Support");
  const [bBankCode, setBBankCode] = useState("058");
  const [bAccountNum, setBAccountNum] = useState("");
  const [bAccountName, setBAccountName] = useState("");
  const [resolvingBank, setResolvingBank] = useState(false);

  // Create Rule Form
  const [rName, setRName] = useState("");
  const [rDestType, setRDestType] = useState<"WALLET" | "BENEFICIARY">("WALLET");
  const [rWalletId, setRWalletId] = useState("");
  const [rBeneficiaryId, setRBeneficiaryId] = useState("");
  const [rMethod, setRMethod] = useState<"FIXED" | "PERCENTAGE">("FIXED");
  const [rFixed, setRFixed] = useState("50000");
  const [rPercent, setRPercent] = useState("15");
  const [rPriority, setRPriority] = useState("1");

  const loadAll = useCallback(async () => {
    if (!getToken()) {
      router.push("/login");
      return;
    }
    try {
      const [meData, walletsData, benData, rulesData, txData, banksData] =
        await Promise.all([
          apiFetch<UserProfile>("/me"),
          apiFetch<Wallet[]>("/wallets"),
          apiFetch<Beneficiary[]>("/beneficiaries"),
          apiFetch<SplitRule[]>("/split-rules"),
          apiFetch<TransactionItem[]>("/transactions"),
          apiFetch<BankOption[]>("/banks"),
        ]);

      if (meData.kyc_status !== "approved") {
        router.push("/kyc");
        return;
      }

      setUser(meData);
      setWallets(walletsData);
      setBeneficiaries(benData);
      setRules(rulesData);
      setTransactions(txData);
      setBanks(banksData);

      if (meData.expected_salary_kobo) {
        setSimAmount(String(Math.round(meData.expected_salary_kobo / 100)));
      }
      if (walletsData.length > 0 && !rWalletId) setRWalletId(walletsData[0].id);
      if (benData.length > 0 && !rBeneficiaryId) setRBeneficiaryId(benData[0].id);
      setRPriority(String(rulesData.length + 1));
    } finally {
      setLoading(false);
    }
  }, [router, rWalletId, rBeneficiaryId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function openModal(type: "simulate" | "wallet" | "beneficiary" | "rule") {
    setModalError(null);
    setModal(type);
  }

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  }

  async function handleSimulatePayday(e: React.FormEvent) {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);
    try {
      const kobo = nairaToKobo(simAmount);
      if (kobo <= 0) throw new Error("Enter a valid salary amount.");
      await apiFetch("/payin/simulate", {
        method: "POST",
        body: JSON.stringify({ amount_kobo: kobo }),
      });
      setModal(null);
      showToast(`Salary deposit of ${formatNaira(kobo)} processed and split!`);
      await loadAll();
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : "Failed to simulate salary");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateWallet(e: React.FormEvent) {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);
    try {
      await apiFetch("/wallets", {
        method: "POST",
        body: JSON.stringify({
          name: wName.trim(),
          category: wCategory,
          target_amount_kobo: wTarget ? nairaToKobo(wTarget) : null,
        }),
      });
      setWName("");
      setModal(null);
      showToast("New purpose wallet created.");
      await loadAll();
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : "Could not create wallet");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResolveBank() {
    if (bAccountNum.length !== 10) return;
    setModalError(null);
    setResolvingBank(true);
    try {
      const res = await apiFetch<{ account_name: string }>(
        "/beneficiaries/resolve",
        {
          method: "POST",
          body: JSON.stringify({ account_number: bAccountNum, bank_code: bBankCode }),
        }
      );
      setBAccountName(res.account_name);
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : "Could not resolve account");
    } finally {
      setResolvingBank(false);
    }
  }

  async function handleCreateBeneficiary(e: React.FormEvent) {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);
    try {
      const bank = banks.find((b) => b.code === bBankCode);
      await apiFetch("/beneficiaries", {
        method: "POST",
        body: JSON.stringify({
          name: bName.trim(),
          category: bCategory,
          bank_code: bBankCode,
          bank_name: bank?.name || "Nigerian Bank",
          account_number: bAccountNum.trim(),
          account_name: bAccountName.trim() || bName.trim(),
        }),
      });
      setBName("");
      setBAccountNum("");
      setBAccountName("");
      setModal(null);
      showToast("Beneficiary verified and saved.");
      await loadAll();
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : "Failed to add beneficiary");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);
    try {
      if (rDestType === "WALLET" && !rWalletId) {
        throw new Error("Create a wallet first.");
      }
      if (rDestType === "BENEFICIARY" && !rBeneficiaryId) {
        throw new Error("Add a beneficiary first.");
      }
      const payload: Record<string, unknown> = {
        name: rName.trim(),
        destination_type: rDestType,
        wallet_id: rDestType === "WALLET" ? rWalletId : null,
        beneficiary_id: rDestType === "BENEFICIARY" ? rBeneficiaryId : null,
        allocation_method: rMethod,
        priority: parseInt(rPriority, 10) || 1,
      };
      if (rMethod === "FIXED") {
        payload.fixed_amount_kobo = nairaToKobo(rFixed);
      } else {
        payload.percentage_bps = Math.round(parseFloat(rPercent) * 100);
      }
      await apiFetch("/split-rules", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setRName("");
      setModal(null);
      showToast("Automated split rule added.");
      await loadAll();
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : "Failed to create split rule");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleRule(rule: SplitRule) {
    await apiFetch(`/split-rules/${rule.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: rule.status === "ACTIVE" ? "PAUSED" : "ACTIVE" }),
    });
    await loadAll();
  }

  async function deleteRule(id: string) {
    await apiFetch(`/split-rules/${id}`, { method: "DELETE" });
    await loadAll();
  }

  function copyVirtualAccount() {
    if (!user?.primary_account) return;
    navigator.clipboard.writeText(user.virtual_account.account_number);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const totalWalletsKobo = wallets.reduce((sum, w) => sum + w.balance_kobo, 0);
  const primaryKobo = user?.primary_account?.balance_kobo ?? 0;
  const activeRuleCount = rules.filter((r) => (r.status === "ACTIVE")).length;
  const uniqueBenCategories = new Set(beneficiaries.map((b) => b.category)).size;
  const initials = user
    ? `${user.first_name?.[0] || ""}${user.last_name?.[0] || ""}`.toUpperCase()
    : "PS";

  const filteredTransactions = transactions.filter((tx) => {
    const matchesFilter = txFilter === "ALL" || (txFilter === "CREDIT" ? tx.tx_type === "SALARY_PAYIN" : tx.tx_type !== "SALARY_PAYIN");
    const matchesSearch =
      !searchQuery ||
      tx.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.reference.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.tx_type.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const filteredRules = rules
    .filter((r) => {
      if (ruleFilter === "ACTIVE") return (r.status === "ACTIVE");
      if (ruleFilter === "PAUSED") return !(r.status === "ACTIVE");
      return true;
    })
    .filter(
      (r) => !searchQuery || r.name.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .sort((a, b) => a.priority - b.priority);

  const filteredBeneficiaries = beneficiaries.filter(
    (b) =>
      !searchQuery ||
      b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.bank_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA]">
        <Loader2 className="h-6 w-6 animate-spin text-[#27A6FF]" />
      </div>
    );
  }

  return (
    <AppShell user={user}>
      {toastMsg && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <span>{toastMsg}</span>
          <button type="button" onClick={() => setToastMsg(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Breadcrumb & Page Title */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Salary Command Center</h1>
          <p className="mt-1 text-xs text-slate-400">
            <span className="text-[#27A6FF]">Dashboard</span> / Overview /{" "}
            <span className="text-slate-600">
              {user?.first_name} {user?.last_name}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => openModal("simulate")}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#27A6FF] px-4 py-2.5 text-xs font-medium text-white shadow-xs transition hover:bg-[#1996F0] sm:self-auto"
        >
          <Play className="h-3.5 w-3.5 fill-current" /> Pay salary (Simulate Deposit)
        </button>
      </div>

      {/* User Profile Header Card (matching Figma Samuel Osie card) */}
      <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/70 bg-white p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#E8F5FF] text-lg font-semibold text-[#0084E8]">
            {initials}
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-semibold text-slate-900">
                {user?.first_name} {user?.last_name}
              </h2>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-600">
                Verified
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span>{user?.email}</span>
              <span>Country: Nigeria</span>
              <span>Employer: {user?.employer_name || "Talent Nation"}</span>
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

      {/* 4 Ice-Blue KPI Cards (matching Figma) */}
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
          <p className="mt-4 text-2xl font-semibold text-slate-900">
            {beneficiaries.length}
          </p>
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
            {ordinalSuffix(user?.expected_payday || 25)} of month
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Expected: {formatNaira(user?.expected_salary_kobo || 0)}
          </p>
        </button>
      </div>

      {/* 5 Horizontal Pill Tabs (matching Figma) */}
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

        <div className="flex items-center gap-2">
          {activeTab === "wallets" && (
            <button
              type="button"
              onClick={() => openModal("wallet")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#27A6FF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1996F0]"
            >
              <Plus className="h-3.5 w-3.5" /> New Wallet
            </button>
          )}
          {activeTab === "beneficiary" && (
            <button
              type="button"
              onClick={() => openModal("beneficiary")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#27A6FF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1996F0]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Beneficiary
            </button>
          )}
          {activeTab === "split" && (
            <button
              type="button"
              onClick={() => openModal("rule")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#27A6FF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1996F0]"
            >
              <Plus className="h-3.5 w-3.5" /> New Split Rule
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: TRANSACTIONS (Financial Activity) */}
      {activeTab === "transactions" && (
        <div className="mt-5 rounded-2xl border border-slate-200/80 bg-white p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h3 className="text-base font-semibold text-slate-900">Financial Activity</h3>
            <div className="flex flex-wrap items-center gap-2.5">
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

              <div className="inline-flex rounded-xl border border-slate-200 p-0.5 text-xs">
                {(["ALL", "CREDIT", "DEBIT"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setTxFilter(f)}
                    className={`rounded-lg px-3 py-1 font-medium transition ${
                      txFilter === f
                        ? "bg-slate-900 text-white"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {f === "ALL" ? "All" : f === "CREDIT" ? "Money In" : "Money Out"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400">
                  <th className="pb-3 font-medium">Reference</th>
                  <th className="pb-3 font-medium">Destination / Source</th>
                  <th className="pb-3 font-medium">Category</th>
                  <th className="pb-3 font-medium">Date</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      No transactions yet. Click{" "}
                      <strong className="text-slate-700">Pay salary (Simulate Deposit)</strong>{" "}
                      above to see live double-entry postings.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => {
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

      {/* TAB 2: SPLIT (All Split Rules) */}
      {activeTab === "split" && (
        <div className="mt-5 rounded-2xl border border-slate-200/80 bg-white p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h3 className="text-base font-semibold text-slate-900">All Split Rules</h3>
            <div className="flex flex-wrap items-center gap-2.5">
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

              <div className="inline-flex rounded-xl border border-slate-200 p-0.5 text-xs">
                {(["ALL", "ACTIVE", "PAUSED"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setRuleFilter(f)}
                    className={`rounded-lg px-3 py-1 font-medium transition ${
                      ruleFilter === f
                        ? "bg-slate-900 text-white"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {f === "ALL" ? "All" : f === "ACTIVE" ? "Active" : "Paused"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400">
                  <th className="pb-3 font-medium">Priority</th>
                  <th className="pb-3 font-medium">Rule Name</th>
                  <th className="pb-3 font-medium">Destination</th>
                  <th className="pb-3 font-medium">Method</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRules.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      No split rules yet. Click{" "}
                      <strong className="text-slate-700">+ New Split Rule</strong> to automate
                      your salary routing.
                    </td>
                  </tr>
                ) : (
                  filteredRules.map((r) => {
                    const dest =
                      r.destination_type === "WALLET"
                        ? `${wallets.find((w) => w.id === r.wallet_id)?.name || "Purpose Wallet"} (wallet)`
                        : `${beneficiaries.find((b) => b.id === r.beneficiary_id)?.name || "Beneficiary"}`;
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
                              (r.status === "ACTIVE")
                                ? "bg-emerald-50 text-emerald-600"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {(r.status === "ACTIVE") ? "Active" : "Paused"}
                          </span>
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleRule(r)}
                              title={(r.status === "ACTIVE") ? "Pause rule" : "Resume rule"}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                            >
                              {(r.status === "ACTIVE") ? (
                                <Pause className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteRule(r.id)}
                              title="Delete rule"
                              className="rounded-lg border border-slate-200 p-1.5 text-rose-500 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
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

      {/* TAB 3: WALLETS (Colored Wallet Cards + Slider Progress + Activity) */}
      {activeTab === "wallets" && (
        <div className="mt-5 space-y-6">
          {wallets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <p className="text-sm font-medium text-slate-700">No purpose wallets yet</p>
              <p className="mt-1 text-xs text-slate-400">
                Create vaults like Dec Trip Fund, Emergency Buffer, or House Rent.
              </p>
              <button
                type="button"
                onClick={() => openModal("wallet")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#27A6FF] px-4 py-2 text-xs font-medium text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Create First Wallet
              </button>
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
                        <span>
                          Target: {target > 0 ? formatNaira(target) : "No cap"}
                        </span>
                        {target > 0 && (
                          <span className="font-semibold text-slate-700">{pct}%</span>
                        )}
                      </div>

                      <div className="relative mt-2 h-3 w-full rounded-full bg-slate-200/80">
                        <div
                          className="h-full rounded-full bg-slate-900 transition-all"
                          style={{ width: `${target > 0 ? pct : 100}%` }}
                        />
                        {target > 0 && (
                          <span
                            className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-400 bg-white shadow-xs"
                            style={{ left: `${Math.max(4, Math.min(96, pct))}%` }}
                          />
                        )}
                      </div>
                    </div>

                    <p className="mt-4 text-center text-[11px] text-slate-400">
                      Created:{" "}
                      {new Date(w.created_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: BENEFICIARY (All Beneficiary Table) */}
      {activeTab === "beneficiary" && (
        <div className="mt-5 rounded-2xl border border-slate-200/80 bg-white p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h3 className="text-base font-semibold text-slate-900">All Beneficiary</h3>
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
                  <th className="pb-3 font-medium">Recipient / Entity</th>
                  <th className="pb-3 font-medium">Bank Name</th>
                  <th className="pb-3 font-medium">Account Number</th>
                  <th className="pb-3 font-medium">Category</th>
                  <th className="pb-3 font-medium">Next split</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBeneficiaries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No saved beneficiaries yet. Click{" "}
                      <strong className="text-slate-700">+ Add Beneficiary</strong> to verify a
                      Nigerian bank recipient.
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
                      <td className="py-3.5 font-medium text-slate-800">
                        {ordinalSuffix(user?.expected_payday || 25)} of month
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: PROFILE & VERIFICATION (Account Details + KYC Checklist) */}
      {activeTab === "profile" && (
        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 lg:col-span-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Account Details</h3>
              <div className="mt-3 rounded-xl border border-slate-200/80 bg-[#FAFAFA] p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] text-slate-400">Account Number:</p>
                    <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-slate-900">
                      {user?.primary_account?.account_number || "Not provisioned"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={copyVirtualAccount}
                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="mt-4 space-y-2.5 text-xs">
                  <div>
                    <p className="text-[11px] text-slate-400">Account Name:</p>
                    <p className="font-medium text-slate-900">
                      {user?.primary_account?.account_name ||
                        `${user?.first_name} ${user?.last_name}`}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Bank Name:</p>
                    <p className="font-medium text-slate-900">
                      {user?.primary_account?.bank_name || "Paystack-Titan"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">Other Details</h3>
              <div className="mt-3 space-y-3 rounded-xl border border-slate-200/80 bg-[#FAFAFA] p-4 text-xs">
                <div>
                  <p className="text-[11px] text-slate-400">Expected Monthly Salary</p>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {formatNaira(user?.expected_salary_kobo || 0)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Phone Number</p>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {user?.phone_number || "+234 800 000 0000"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Government ID / BVN / NIN</p>
                  <p className="mt-0.5 font-mono font-medium text-slate-900">
                    ******{user?.primary_account?.account_number?.slice(-4) || "6789"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 lg:col-span-7">
            <h3 className="text-sm font-semibold text-slate-900">KYC Verification Checklist:</h3>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-slate-200/80 p-4">
                <div>
                  <p className="text-sm font-medium text-slate-900">Email OTP Verification</p>
                  <p className="mt-0.5 text-xs text-slate-400">Verified: {user?.email}</p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-600">
                  Approved
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200/80 p-4">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    Government ID (NIN / BVN) & Virtual Account
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Verified via Dojah & Paystack DVA
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-600">
                  Approved
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* INTERACTIVE MODALS */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {modal === "simulate" && "Pay Salary (Simulate Deposit)"}
                {modal === "wallet" && "Create Purpose Wallet"}
                {modal === "beneficiary" && "Add External Beneficiary"}
                {modal === "rule" && "New Automated Split Rule"}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalError && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-600">
                {modalError}
              </div>
            )}

            {modal === "simulate" && (
              <form onSubmit={handleSimulatePayday} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Salary Deposit Amount (₦)
                  </label>
                  <input
                    type="number"
                    required
                    min={100}
                    step="100"
                    value={simAmount}
                    onChange={(e) => setSimAmount(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center rounded-xl bg-[#27A6FF] py-2.5 text-sm font-medium text-white hover:bg-[#1996F0] disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm & Run Split"}
                </button>
              </form>
            )}

            {modal === "wallet" && (
              <form onSubmit={handleCreateWallet} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Wallet Name</label>
                  <input
                    type="text"
                    required
                    value={wName}
                    onChange={(e) => setWName(e.target.value)}
                    placeholder="Emergency Buffer"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Category</label>
                    <select
                      value={wCategory}
                      onChange={(e) => setWCategory(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    >
                      <option value="Savings">Savings</option>
                      <option value="Emergency">Emergency</option>
                      <option value="Vacation">Vacation</option>
                      <option value="Investment">Investment</option>
                      <option value="Housing">Housing</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Target (₦)</label>
                    <input
                      type="number"
                      min={0}
                      step="100"
                      value={wTarget}
                      onChange={(e) => setWTarget(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center rounded-xl bg-[#27A6FF] py-2.5 text-sm font-medium text-white hover:bg-[#1996F0] disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Wallet"}
                </button>
              </form>
            )}

            {modal === "beneficiary" && (
              <form onSubmit={handleCreateBeneficiary} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Label</label>
                    <input
                      type="text"
                      required
                      value={bName}
                      onChange={(e) => setBName(e.target.value)}
                      placeholder="Mum Allowance"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Category</label>
                    <select
                      value={bCategory}
                      onChange={(e) => setBCategory(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    >
                      <option value="Family Support">Family Support</option>
                      <option value="Food & Drinks">Food & Drinks</option>
                      <option value="Landlord">Landlord</option>
                      <option value="Vendor">Vendor</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Bank</label>
                  <select
                    value={bBankCode}
                    onChange={(e) => {
                      setBBankCode(e.target.value);
                      setBAccountName("");
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                  >
                    {banks.map((b) => (
                      <option key={`${b.code}-${b.name}`} value={b.code}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    10-Digit Account Number
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      type="text"
                      required
                      maxLength={10}
                      minLength={10}
                      value={bAccountNum}
                      onChange={(e) => {
                        setBAccountNum(e.target.value);
                        setBAccountName("");
                      }}
                      placeholder="0123456789"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleResolveBank}
                      disabled={resolvingBank || bAccountNum.length !== 10}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      {resolvingBank ? "..." : "Verify"}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Account Holder Name
                  </label>
                  <input
                    type="text"
                    required
                    value={bAccountName}
                    onChange={(e) => setBAccountName(e.target.value)}
                    placeholder="Funke Adebayo"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center rounded-xl bg-[#27A6FF] py-2.5 text-sm font-medium text-white hover:bg-[#1996F0] disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Beneficiary"}
                </button>
              </form>
            )}

            {modal === "rule" && (
              <form onSubmit={handleCreateRule} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Rule Name</label>
                  <input
                    type="text"
                    required
                    value={rName}
                    onChange={(e) => setRName(e.target.value)}
                    placeholder="Emergency Fund"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Destination</label>
                    <select
                      value={rDestType}
                      onChange={(e) =>
                        setRDestType(e.target.value as "WALLET" | "BENEFICIARY")
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    >
                      <option value="WALLET">Purpose Wallet</option>
                      <option value="BENEFICIARY">Beneficiary</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Priority</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={rPriority}
                      onChange={(e) => setRPriority(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                </div>

                {rDestType === "WALLET" ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Target Wallet</label>
                    <select
                      value={rWalletId}
                      onChange={(e) => setRWalletId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Target Beneficiary
                    </label>
                    <select
                      value={rBeneficiaryId}
                      onChange={(e) => setRBeneficiaryId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    >
                      {beneficiaries.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.bank_name})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Method</label>
                    <select
                      value={rMethod}
                      onChange={(e) =>
                        setRMethod(e.target.value as "FIXED" | "PERCENTAGE")
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    >
                      <option value="FIXED">Fixed (₦)</option>
                      <option value="PERCENTAGE">Percentage (%)</option>
                    </select>
                  </div>
                  {rMethod === "FIXED" ? (
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Amount (₦)</label>
                      <input
                        type="number"
                        min={100}
                        step="100"
                        value={rFixed}
                        onChange={(e) => setRFixed(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Percentage (%)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        step="0.5"
                        value={rPercent}
                        onChange={(e) => setRPercent(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center rounded-xl bg-[#27A6FF] py-2.5 text-sm font-medium text-white hover:bg-[#1996F0] disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add Split Rule"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
