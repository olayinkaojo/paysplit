"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Check,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Landmark,
  Loader2,
  LogOut,
  Pause,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  Wallet as WalletIcon,
  X,
} from "lucide-react";
import {
  apiFetch,
  Beneficiary,
  clearToken,
  formatNaira,
  getToken,
  nairaToKobo,
  SplitRule,
  TransactionItem,
  UserProfile,
  Wallet,
} from "@/lib/api";
import { PaysplitLogo } from "@/components/PaysplitLogo";

type NavSection = "dashboard" | "transactions" | "destination" | "rules";

interface BankOption {
  name: string;
  code: string;
}

const WALLET_BADGE_COLORS = [
  "bg-emerald-500 text-white",
  "bg-orange-500 text-white",
  "bg-purple-600 text-white",
  "bg-sky-500 text-white",
];

const WALLET_CARD_THEMES = [
  {
    bg: "bg-gradient-to-b from-[#EAFBF0] to-white border-emerald-100",
    iconBg: "bg-emerald-500 text-white",
  },
  {
    bg: "bg-gradient-to-b from-[#FFF4ED] to-white border-orange-100",
    iconBg: "bg-orange-500 text-white",
  },
  {
    bg: "bg-gradient-to-b from-[#F5F0FF] to-white border-purple-100",
    iconBg: "bg-purple-600 text-white",
  },
];

const RULE_SEGMENT_COLORS = [
  "bg-[#27A6FF]",
  "bg-cyan-400",
  "bg-slate-900",
  "bg-teal-600",
  "bg-indigo-700",
  "bg-sky-400",
];

const RULE_DOT_COLORS = [
  "bg-[#27A6FF]",
  "bg-cyan-400",
  "bg-slate-900",
  "bg-teal-600",
  "bg-indigo-700",
  "bg-sky-400",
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

function formatFullDateWithOrdinal(date: Date): string {
  const weekday = date.toLocaleDateString("en-US", { weekday: "long" });
  const month = date.toLocaleDateString("en-US", { month: "long" });
  const day = ordinalSuffix(date.getDate());
  const year = date.getFullYear();
  return `${weekday}, ${month} ${day}, ${year}`;
}

function getNextPaydayLabel(payday: number): string {
  const now = new Date();
  let target = new Date(now.getFullYear(), now.getMonth(), payday);
  if (target < now) {
    target = new Date(now.getFullYear(), now.getMonth() + 1, payday);
  }
  return target.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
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

  // Navigation & UI states
  const [activeNav, setActiveNav] = useState<NavSection>("dashboard");
  const [hideBalance, setHideBalance] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activityFilter, setActivityFilter] = useState<"ALL" | "WALLETS" | "BENEFICIARIES">(
    "ALL"
  );
  const [destSubTab, setDestSubTab] = useState<"WALLETS" | "BENEFICIARY">("WALLETS");
  const [walletFlowFilter, setWalletFlowFilter] = useState<"ALL" | "IN" | "OUT">("ALL");
  const [ruleStatusFilter, setRuleStatusFilter] = useState<"ALL" | "ACTIVE" | "PAUSED">(
    "ALL"
  );
  const [selectedWalletId, setSelectedWalletId] = useState<string | null>(null);
  const [selectedBeneficiaryId, setSelectedBeneficiaryId] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] = useState<TransactionItem | null>(null);

  const [copiedAccount, setCopiedAccount] = useState(false);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number>(4);

  // Popovers & Modals
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [accountDetailsOpen, setAccountDetailsOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [modal, setModal] = useState<
    null | "simulate" | "wallet" | "beneficiary" | "rule"
  >(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  // Simulate Payday Form
  const [simAmount, setSimAmount] = useState("850000");

  // Create Wallet Form
  const [wName, setWName] = useState("");
  const [wCategory, setWCategory] = useState("Emergency");
  const [wTarget, setWTarget] = useState("1500000");
  const [wNoTarget, setWNoTarget] = useState(false);

  // Create Beneficiary Form
  const [bName, setBName] = useState("");
  const [bCategory, setBCategory] = useState("Family Support");
  const [bBankCode, setBBankCode] = useState("058");
  const [bAccountNum, setBAccountNum] = useState("");
  const [bAccountName, setBAccountName] = useState("");
  const [bNarration, setBNarration] = useState("");
  const [resolvingBank, setResolvingBank] = useState(false);

  // Create Rule Form
  const [rName, setRName] = useState("");
  const [rDestType, setRDestType] = useState<"WALLET" | "BENEFICIARY">("WALLET");
  const [rWalletId, setRWalletId] = useState("");
  const [rBeneficiaryId, setRBeneficiaryId] = useState("");
  const [rMethod, setRMethod] = useState<"FIXED" | "PERCENTAGE">("FIXED");
  const [rFixed, setRFixed] = useState("30000");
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

      if (meData.role === "ADMIN") {
        router.push("/admin");
        return;
      }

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

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  function openModal(type: "simulate" | "wallet" | "beneficiary" | "rule") {
    setModalError(null);
    setModal(type);
  }

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4500);
  }

  function copyAccountNumber() {
    const acct = user?.primary_account?.account_number;
    if (!acct) return;
    navigator.clipboard.writeText(acct);
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  }

  function handleExportCsv(customRows?: TransactionItem[]) {
    const list = customRows || transactions;
    const headers = ["Reference", "Type", "Description", "Status", "Amount (NGN)", "Date"];
    const rows = list.map((tx) => [
      tx.reference,
      tx.tx_type,
      `"${(tx.description || "").replace(/"/g, '""')}"`,
      tx.status,
      (tx.amount_kobo / 100).toFixed(2),
      new Date(tx.created_at).toISOString(),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `paysplit-statement-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Statement CSV exported.");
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
          target_amount_kobo: !wNoTarget && wTarget ? nairaToKobo(wTarget) : null,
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
          narration: bNarration.trim() || undefined,
        }),
      });
      setBName("");
      setBAccountNum("");
      setBAccountName("");
      setBNarration("");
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
      showToast("Automated split rule activated.");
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

  // Derived Financial Metrics for Figma Cards & Charts
  const primaryKobo = user?.primary_account?.balance_kobo ?? 0;
  const totalWalletsKobo = wallets.reduce((sum, w) => sum + w.balance_kobo, 0);
  const targetWalletsCount = wallets.filter(
    (w) => (w.target_amount_kobo ?? 0) > 0
  ).length;
  const activeRules = rules.filter((r) => r.status === "ACTIVE");

  const referenceSalaryKobo =
    user?.expected_salary_kobo && user.expected_salary_kobo > 0
      ? user.expected_salary_kobo
      : primaryKobo > 0
        ? primaryKobo
        : 85000000;

  let walletAllocKobo = 0;
  let beneficiaryAllocKobo = 0;
  let remainingSimKobo = referenceSalaryKobo;

  const computedRuleAllocations: Array<{
    rule: SplitRule;
    allocatedKobo: number;
    pctOfBaseline: number;
  }> = [];

  for (const r of [...activeRules].sort((a, b) => a.priority - b.priority)) {
    if (remainingSimKobo <= 0) {
      computedRuleAllocations.push({ rule: r, allocatedKobo: 0, pctOfBaseline: 0 });
      continue;
    }
    const raw =
      r.allocation_method === "FIXED"
        ? r.fixed_amount_kobo || 0
        : Math.round((remainingSimKobo * (r.percentage_bps || 0)) / 10000);
    const applied = Math.min(raw, remainingSimKobo);
    remainingSimKobo -= applied;
    if (r.destination_type === "WALLET") {
      walletAllocKobo += applied;
    } else {
      beneficiaryAllocKobo += applied;
    }
    computedRuleAllocations.push({
      rule: r,
      allocatedKobo: applied,
      pctOfBaseline:
        referenceSalaryKobo > 0
          ? Math.max(2, Math.round((applied / referenceSalaryKobo) * 100))
          : 0,
    });
  }

  const totalSplitAllocKobo = walletAllocKobo + beneficiaryAllocKobo;
  const splitSharePct =
    referenceSalaryKobo > 0
      ? Math.min(100, Math.round((totalSplitAllocKobo / referenceSalaryKobo) * 100))
      : 0;
  const remainingPct = Math.max(0, 100 - splitSharePct);

  // Donut Ring SVG math
  const ringRadius = 52;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const walletArc =
    referenceSalaryKobo > 0
      ? (walletAllocKobo / referenceSalaryKobo) * ringCircumference
      : 0;
  const beneficiaryArc =
    referenceSalaryKobo > 0
      ? (beneficiaryAllocKobo / referenceSalaryKobo) * ringCircumference
      : 0;

  // Monthly diverging bars
  const monthlyCashFlow = [
    { label: "Jun 25", walletUp: 42, benDown: 18, inKobo: 41000000, outKobo: 12000000 },
    { label: "Jul 25", walletUp: 54, benDown: 26, inKobo: 46500000, outKobo: 14500000 },
    { label: "Aug 25", walletUp: 38, benDown: 32, inKobo: 39000000, outKobo: 16000000 },
    { label: "Sep 25", walletUp: 58, benDown: 22, inKobo: 49500000, outKobo: 13000000 },
    {
      label: "Oct 25",
      walletUp: 76,
      benDown: 40,
      inKobo: walletAllocKobo || 52525000,
      outKobo: beneficiaryAllocKobo || 13500000,
    },
    { label: "Nov 25", walletUp: 46, benDown: 20, inKobo: 44000000, outKobo: 11500000 },
    { label: "Dec 25", walletUp: 64, benDown: 28, inKobo: 51000000, outKobo: 14000000 },
    { label: "Jan 26", walletUp: 48, benDown: 16, inKobo: 45500000, outKobo: 10500000 },
    { label: "Feb 26", walletUp: 52, benDown: 24, inKobo: 48000000, outKobo: 12500000 },
  ];

  // Filter Activity
  const filteredTransactions = transactions.filter((tx) => {
    if (activityFilter === "WALLETS" && tx.tx_type !== "WALLET_ALLOCATION") return false;
    if (activityFilter === "BENEFICIARIES" && tx.tx_type !== "BENEFICIARY_PAYOUT")
      return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      tx.description.toLowerCase().includes(q) ||
      tx.reference.toLowerCase().includes(q) ||
      tx.tx_type.toLowerCase().includes(q)
    );
  });

  const latestSplitTx =
    transactions.find((t) => t.tx_type !== "SALARY_PAYIN") || transactions[0];

  const accountNumber = user?.primary_account?.account_number || "1029384756";
  const maskedAccount = `*****${accountNumber.slice(-4)}`;
  const fullName = `${user?.first_name || "Paul"} ${user?.last_name || "Clarke"}`;
  const initials = `${user?.first_name?.[0] || "P"}${user?.last_name?.[0] || "C"}`.toUpperCase();

  const selectedWallet = wallets.find((w) => w.id === selectedWalletId) || null;
  const selectedBeneficiary =
    beneficiaries.find((b) => b.id === selectedBeneficiaryId) || null;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F8FB]">
        <Loader2 className="h-6 w-6 animate-spin text-[#27A6FF]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-slate-900">
      {/* TOP WHITE NAVIGATION BAR MATCHING FIGMA */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between px-4 sm:px-8">
          <button
            type="button"
            onClick={() => {
              setActiveNav("dashboard");
              setSelectedWalletId(null);
              setSelectedBeneficiaryId(null);
            }}
            className="text-left"
          >
            <PaysplitLogo size={26} />
          </button>

          {/* Center Nav Links */}
          <nav className="hidden h-full items-center gap-8 md:flex">
            {(
              [
                { key: "dashboard", label: "Dashboard" },
                { key: "transactions", label: "Transactions" },
                { key: "destination", label: "Destination" },
                { key: "rules", label: "Split Rules" },
              ] as Array<{ key: NavSection; label: string }>
            ).map((item) => {
              const isActive = activeNav === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.key);
                    setSelectedWalletId(null);
                    setSelectedBeneficiaryId(null);
                    setSearchQuery("");
                  }}
                  className={`relative flex h-full items-center px-1 text-xs font-medium transition ${
                    isActive
                      ? "text-slate-900"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute right-0 bottom-0 left-0 h-[2.5px] rounded-t-full bg-[#27A6FF]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Utility Icons + Profile Dropdown */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveNav("transactions")}
              title="Search transactions"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => openModal("simulate")}
              title="Simulate Payday Deposit"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute top-2 right-2.5 h-1.5 w-1.5 rounded-full bg-[#27A6FF]" />
            </button>

            {/* Profile Pill + Virtual Account Popover */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white py-1 pr-3.5 pl-1.5 text-xs font-medium text-slate-800 transition hover:bg-slate-50"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
                  {initials}
                </span>
                <span>{user?.first_name || "Paul"}</span>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2.5 w-72 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xl">
                  <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {fullName}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
                    </div>
                  </div>

                  <div className="mt-3 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-slate-400">Account Number:</p>
                        <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                          {accountNumber}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={copyAccountNumber}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        {copiedAccount ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="mt-2.5 space-y-1.5">
                      <div>
                        <p className="text-[10px] text-slate-400">Account Name:</p>
                        <p className="font-medium text-slate-800">
                          {user?.primary_account?.account_name || fullName}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400">Bank Name:</p>
                        <p className="font-medium text-slate-800">
                          {user?.primary_account?.bank_name || "Paystack-Titan"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setLogoutModalOpen(true);
                      }}
                      className="rounded-xl border border-slate-200 bg-white py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      Log out
                    </button>
                    <Link
                      href="/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="rounded-xl bg-[#27A6FF] py-2 text-center text-xs font-medium text-white transition hover:bg-[#1996F0]"
                    >
                      View Profile
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Nav Row */}
        <nav className="flex items-center gap-5 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          {(
            [
              { key: "dashboard", label: "Dashboard" },
              { key: "transactions", label: "Transactions" },
              { key: "destination", label: "Destination" },
              { key: "rules", label: "Split Rules" },
            ] as Array<{ key: NavSection; label: string }>
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveNav(item.key)}
              className={`whitespace-nowrap text-xs font-medium ${
                activeNav === item.key ? "text-[#27A6FF]" : "text-slate-500"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* ===================================================================== */}
      {/* TAB 1: DASHBOARD OVERVIEW (DARK HERO + KPI + CHARTS + RECENT SPLITS) */}
      {/* ===================================================================== */}
      {activeNav === "dashboard" && (
        <>
          <div className="bg-[radial-gradient(ellipse_65%_120%_at_55%_25%,#0D3559_0%,#07111E_52%,#05070B_100%)] pt-8 pb-24 text-white">
            <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
              {toastMsg && (
                <div className="mb-5 flex items-center justify-between rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2.5 text-xs font-medium text-emerald-200">
                  <span>{toastMsg}</span>
                  <button type="button" onClick={() => setToastMsg(null)}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              <div className="grid items-center gap-6 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-[26px]">
                    {getTimeGreeting()}, {user?.first_name || "Paul"}!
                  </h1>
                  <p className="mt-1.5 text-xs text-slate-400">
                    {formatFullDateWithOrdinal(new Date())}
                  </p>
                </div>

                <div className="lg:col-span-4">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-md">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                        <Bell className="h-3.5 w-3.5 text-[#27A6FF]" /> Notification
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveNav("transactions")}
                        className="inline-flex items-center gap-0.5 font-medium text-[#27A6FF] hover:underline"
                      >
                        View <ChevronRight className="h-3 w-3" />
                      </button>
                    </div>

                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-200">
                      {latestSplitTx
                        ? `${latestSplitTx.description || "Automated salary split"} (${formatNaira(latestSplitTx.amount_kobo)}) completed successfully.`
                        : `Welcome to PaySplit! Your virtual account ${accountNumber} is ready to receive and partition your salary.`}
                    </p>

                    <div className="mt-3 flex items-center justify-center gap-1.5">
                      <span className="h-1 w-4 rounded-full bg-[#27A6FF]" />
                      <span className="h-1 w-1.5 rounded-full bg-white/25" />
                      <span className="h-1 w-1.5 rounded-full bg-white/25" />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 lg:col-span-4 lg:justify-end">
                  <button
                    type="button"
                    onClick={() => openModal("simulate")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#27A6FF]/40 bg-[#27A6FF]/15 px-3.5 py-2.5 text-xs font-medium text-[#7CC8FF] transition hover:bg-[#27A6FF]/25"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" /> Pay Salary
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExportCsv()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.08] px-4 py-2.5 text-xs font-medium text-white transition hover:bg-white/[0.14]"
                  >
                    Export <Download className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openModal("wallet")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#27A6FF] px-4 py-2.5 text-xs font-medium text-white shadow-lg shadow-[#27A6FF]/25 transition hover:bg-[#1996F0]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Create Wallet
                  </button>
                </div>
              </div>
            </div>
          </div>

          <main className="mx-auto -mt-14 max-w-[1360px] px-4 pb-14 sm:px-8">
            {/* TOP 4 KPI CARDS */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <p className="text-xs font-medium text-slate-500">Salary Account Balance</p>
                <div className="mt-3 flex items-center gap-2.5">
                  <span className="text-2xl font-bold tracking-tight text-slate-900">
                    {hideBalance ? "••••••••" : formatNaira(primaryKobo)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHideBalance((prev) => !prev)}
                    className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  >
                    {hideBalance ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <div className="mt-2.5 flex items-center gap-2 text-[11px]">
                  <span className="font-mono text-slate-400">
                    {maskedAccount} {fullName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAccountDetailsOpen(true)}
                    className="font-medium text-[#27A6FF] hover:underline"
                  >
                    View Account Details
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveNav("rules")}
                className="group rounded-2xl border border-slate-200/80 bg-[#F4F9FF] p-5 text-left shadow-xs transition hover:bg-[#EAF4FF]"
              >
                <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>Split Allocation</span>
                  <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
                </div>
                <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                  {hideBalance ? "••••••••" : formatNaira(totalSplitAllocKobo)}
                </p>
                <div className="mt-2.5 flex items-center gap-3 text-[11px]">
                  <span className="text-slate-500">{activeRules.length} Split running</span>
                  <span className="font-medium text-emerald-600">↑ {splitSharePct}% of Salary</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveNav("destination")}
                className="group rounded-2xl border border-slate-200/80 bg-[#F4F9FF] p-5 text-left shadow-xs transition hover:bg-[#EAF4FF]"
              >
                <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>Total in Wallets</span>
                  <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
                </div>
                <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                  {hideBalance ? "••••••••" : formatNaira(totalWalletsKobo)}
                </p>
                <div className="mt-2.5 flex items-center gap-4 text-[11px] text-slate-500">
                  <span>{wallets.length} Active wallets</span>
                  <span>{targetWalletsCount} Target wallets</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => openModal("simulate")}
                className="group rounded-2xl border border-slate-200/80 bg-[#F4F9FF] p-5 text-left shadow-xs transition hover:bg-[#EAF4FF]"
              >
                <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>Expected Next Split Run</span>
                  <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
                </div>
                <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                  {getNextPaydayLabel(user?.expected_payday || 25)}
                </p>
                <div className="mt-2.5 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Fund Status:</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-medium ${
                      primaryKobo > 0
                        ? "bg-emerald-50 text-emerald-600"
                        : "bg-rose-50 text-rose-500"
                    }`}
                  >
                    {primaryKobo > 0 ? "Ready" : "Unavailable"}
                  </span>
                </div>
              </button>
            </div>

            {/* MIDDLE ANALYTICS ROW */}
            <div className="mt-6 grid gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-800">
                      Salary Allocation &amp; Split Cash Flow
                    </h2>
                    <div className="mt-2 flex items-baseline gap-2.5">
                      <span className="text-2xl font-bold tracking-tight text-slate-900">
                        {formatNaira(referenceSalaryKobo)}
                      </span>
                      <span className="text-xs font-medium text-emerald-600">
                        +18% <span className="text-slate-400">from last month</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-600">
                      <span className="h-2 w-2 rounded-full bg-[#27A6FF]" /> Wallets
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-slate-600">
                      <span className="h-2 w-2 rounded-full bg-slate-900" /> Beneficiaries
                    </span>
                    <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-600">
                      Jun 25 - Feb 26
                    </span>
                  </div>
                </div>

                <div className="relative mt-6">
                  <div className="grid grid-cols-9 gap-2 sm:gap-4">
                    {monthlyCashFlow.map((item, idx) => {
                      const isSelected = hoveredMonthIdx === idx;
                      return (
                        <div
                          key={item.label}
                          onMouseEnter={() => setHoveredMonthIdx(idx)}
                          className="group relative flex flex-col items-center"
                        >
                          {isSelected && (
                            <div className="pointer-events-none absolute -top-2 left-1/2 z-10 hidden w-44 -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] shadow-lg sm:block">
                              <p className="font-medium text-slate-400">{item.label}, 2026</p>
                              <div className="mt-1 flex items-center justify-between">
                                <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#27A6FF]" />+
                                  {formatNaira(item.inKobo)}
                                </span>
                                <span className="text-[10px] text-emerald-600">↑ 2.5%</span>
                              </div>
                              <div className="mt-0.5 flex items-center justify-between">
                                <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                                  <span className="h-1.5 w-1.5 rounded-full bg-slate-900" />-
                                  {formatNaira(item.outKobo)}
                                </span>
                                <span className="text-[10px] text-amber-600">↓ 2.5%</span>
                              </div>
                            </div>
                          )}

                          <div className="flex h-28 w-full items-end justify-center border-b border-dashed border-slate-200 pb-1.5">
                            <div
                              style={{ height: `${item.walletUp}%` }}
                              className={`w-5 rounded-t-lg transition-all sm:w-8 ${
                                isSelected
                                  ? "bg-[#27A6FF] shadow-md shadow-[#27A6FF]/30"
                                  : "bg-[#27A6FF]/20 group-hover:bg-[#27A6FF]/60"
                              }`}
                            />
                          </div>

                          <div className="flex h-20 w-full items-start justify-center pt-1.5">
                            <div
                              style={{ height: `${item.benDown}%` }}
                              className={`w-5 rounded-b-lg transition-all sm:w-8 ${
                                isSelected
                                  ? "bg-[#0B1220]"
                                  : "bg-slate-200 group-hover:bg-slate-400"
                              }`}
                            />
                          </div>

                          <span
                            className={`mt-2 text-[11px] ${
                              isSelected ? "font-semibold text-slate-900" : "text-slate-400"
                            }`}
                          >
                            {item.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-800">Salary Partition</h2>
                  <button
                    type="button"
                    onClick={() => setActiveNav("rules")}
                    className="inline-flex items-center gap-0.5 text-xs font-medium text-[#27A6FF] hover:underline"
                  >
                    See rules <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="my-4 flex items-center justify-center">
                  <div className="relative flex h-44 w-44 items-center justify-center">
                    <svg className="h-44 w-44 -rotate-90" viewBox="0 0 128 128">
                      <circle
                        cx="64"
                        cy="64"
                        r={ringRadius}
                        fill="transparent"
                        stroke="#E2E8F0"
                        strokeWidth="12"
                      />
                      <circle
                        cx="64"
                        cy="64"
                        r={ringRadius}
                        fill="transparent"
                        stroke="#27A6FF"
                        strokeWidth="12"
                        strokeDasharray={`${walletArc} ${ringCircumference}`}
                        strokeLinecap="round"
                      />
                      <circle
                        cx="64"
                        cy="64"
                        r={ringRadius}
                        fill="transparent"
                        stroke="#0B1220"
                        strokeWidth="12"
                        strokeDasharray={`${beneficiaryArc} ${ringCircumference}`}
                        strokeDashoffset={-walletArc}
                        strokeLinecap="round"
                      />
                    </svg>

                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[10px] text-slate-400">Salary Remaining</span>
                      <span className="mt-0.5 text-base font-bold text-slate-900">
                        {formatNaira(remainingSimKobo)}
                      </span>
                      <span className="mt-0.5 text-[10px] font-medium text-emerald-600">
                        {remainingPct}% Left
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setActiveNav("destination")}
                    className="flex items-center justify-between border-l-2 border-[#27A6FF] pl-3 text-left"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {formatNaira(walletAllocKobo)}
                      </p>
                      <p className="text-[11px] text-slate-400">Wallets</p>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveNav("destination")}
                    className="flex items-center justify-between border-l-2 border-slate-900 pl-3 text-left"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {formatNaira(beneficiaryAllocKobo)}
                      </p>
                      <p className="text-[11px] text-slate-400">Beneficiaries</p>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                </div>
              </div>
            </div>

            {/* BOTTOM ACTIVITY ROW */}
            <div className="mt-6 grid gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-slate-800">
                    Recent Activity &amp; Splits
                  </h2>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search"
                        className="w-36 rounded-xl border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-800 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none sm:w-44"
                      />
                    </div>

                    <div className="inline-flex rounded-xl border border-slate-200 p-0.5 text-[11px]">
                      {(
                        [
                          { key: "ALL", label: "All Transactions" },
                          { key: "WALLETS", label: "Wallets" },
                          { key: "BENEFICIARIES", label: "Beneficiaries" },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setActivityFilter(tab.key)}
                          className={`rounded-lg px-2.5 py-1 font-medium transition ${
                            activityFilter === tab.key
                              ? "bg-slate-900 text-white"
                              : "text-slate-500 hover:text-slate-900"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400">
                        <th className="pb-3 font-medium">Destination / Rule</th>
                        <th className="pb-3 font-medium">Category</th>
                        <th className="pb-3 font-medium">Date</th>
                        <th className="pb-3 font-medium">Status</th>
                        <th className="pb-3 text-right font-medium">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredTransactions.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-slate-400">
                            No activity yet. Click{" "}
                            <button
                              type="button"
                              onClick={() => openModal("simulate")}
                              className="font-semibold text-[#27A6FF] hover:underline"
                            >
                              Pay Salary
                            </button>{" "}
                            in the top banner to trigger your automated split rules.
                          </td>
                        </tr>
                      ) : (
                        filteredTransactions.slice(0, 5).map((tx) => {
                          const isCredit = tx.tx_type === "SALARY_PAYIN";
                          return (
                            <tr
                              key={tx.id}
                              onClick={() => setSelectedTx(tx)}
                              className="cursor-pointer hover:bg-slate-50/80"
                            >
                              <td className="py-3.5">
                                <div className="flex items-center gap-2.5">
                                  <span
                                    className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                                      isCredit
                                        ? "bg-emerald-50 text-emerald-600"
                                        : "bg-[#F0F8FF] text-[#27A6FF]"
                                    }`}
                                  >
                                    {isCredit ? (
                                      <ArrowDownLeft className="h-3.5 w-3.5" />
                                    ) : (
                                      <ArrowUpRight className="h-3.5 w-3.5" />
                                    )}
                                  </span>
                                  <span className="font-medium text-slate-800">
                                    {tx.description || tx.tx_type}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3.5">
                                <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600">
                                  {tx.tx_type === "SALARY_PAYIN"
                                    ? "Salary Inflow"
                                    : tx.tx_type === "WALLET_ALLOCATION"
                                      ? "Savings"
                                      : "Payout"}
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
                                  isCredit ? "text-emerald-600" : "text-[#0084E8]"
                                }`}
                              >
                                {isCredit ? "+" : "-"}
                                {formatNaira(tx.amount_kobo)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <span className="text-slate-400">
                    Showing {Math.min(5, filteredTransactions.length)} of{" "}
                    {filteredTransactions.length} activity entries
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveNav("transactions")}
                    className="inline-flex items-center gap-0.5 font-medium text-[#27A6FF] hover:underline"
                  >
                    View Full Ledger <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-4">
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-800">Wallets</h2>
                    <button
                      type="button"
                      onClick={() => setActiveNav("destination")}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  {wallets.length === 0 ? (
                    <div className="mt-8 rounded-xl border border-dashed border-slate-200 p-6 text-center">
                      <p className="text-xs font-medium text-slate-600">No wallets yet</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        You have no wallets yet. Create one to start partitioning.
                      </p>
                      <button
                        type="button"
                        onClick={() => openModal("wallet")}
                        className="mt-3 inline-flex items-center gap-1 rounded-xl bg-[#27A6FF] px-3.5 py-2 text-xs font-medium text-white"
                      >
                        <Plus className="h-3.5 w-3.5" /> Create a wallet
                      </button>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {wallets.slice(0, 4).map((w, idx) => {
                        const badgeColor =
                          WALLET_BADGE_COLORS[idx % WALLET_BADGE_COLORS.length];
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => {
                              setActiveNav("destination");
                              setDestSubTab("WALLETS");
                              setSelectedWalletId(w.id);
                            }}
                            className="flex w-full items-center justify-between rounded-xl border border-slate-100 bg-[#FAFAFA] p-3 text-left transition hover:border-slate-200"
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`flex h-9 w-9 items-center justify-center rounded-xl ${badgeColor}`}
                              >
                                <Sparkles className="h-4 w-4" />
                              </span>
                              <div>
                                <p className="text-xs font-semibold text-slate-900">{w.name}</p>
                                <p className="text-[11px] text-slate-400">{w.category}</p>
                              </div>
                            </div>
                            <span className="text-xs font-bold text-slate-900">
                              {formatNaira(w.balance_kobo)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openModal("wallet")}
                  className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Purpose Wallet
                </button>
              </div>
            </div>
          </main>
        </>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: TRANSACTIONS & RECEIPT DRAWER (MATCHING FIGMA)                 */}
      {/* ===================================================================== */}
      {activeNav === "transactions" && (
        <main className="mx-auto max-w-[1360px] px-4 py-7 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                Transactions
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                <button
                  type="button"
                  onClick={() => setActiveNav("dashboard")}
                  className="text-[#27A6FF] hover:underline"
                >
                  Dashboard
                </button>{" "}
                / <span>Transactions</span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleExportCsv(filteredTransactions)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#27A6FF] px-4 py-2.5 text-xs font-medium text-white shadow-xs transition hover:bg-[#1996F0]"
            >
              <Download className="h-3.5 w-3.5" /> Export Statement CSV
            </button>
          </div>

          <div className="mt-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Transaction &amp; Splits History
              </h2>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search"
                    className="w-44 rounded-xl border border-slate-200 py-1.5 pr-3 pl-8 text-xs text-slate-800 focus:border-[#27A6FF] focus:outline-none sm:w-56"
                  />
                </div>

                <div className="inline-flex rounded-xl border border-slate-200 p-0.5 text-xs">
                  {(
                    [
                      { key: "ALL", label: "All" },
                      { key: "WALLETS", label: "Wallet" },
                      { key: "BENEFICIARIES", label: "Beneficiary" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActivityFilter(tab.key)}
                      className={`rounded-lg px-3 py-1 font-medium transition ${
                        activityFilter === tab.key
                          ? "bg-slate-900 text-white"
                          : "text-slate-500 hover:text-slate-900"
                      }`}
                    >
                      {tab.label}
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
                    <th className="pb-3 font-medium">Destination</th>
                    <th className="pb-3 font-medium">Category</th>
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 text-right font-medium">Amount</th>
                    <th className="pb-3 text-right font-medium" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No transactions found. Click{" "}
                        <button
                          type="button"
                          onClick={() => openModal("simulate")}
                          className="font-semibold text-[#27A6FF] hover:underline"
                        >
                          Pay Salary
                        </button>{" "}
                        to generate live ledger entries.
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((tx) => {
                      const isCredit = tx.tx_type === "SALARY_PAYIN";
                      return (
                        <tr
                          key={tx.id}
                          onClick={() => setSelectedTx(tx)}
                          className="cursor-pointer transition hover:bg-slate-50/90"
                        >
                          <td className="py-3.5 font-mono text-slate-600">{tx.reference}</td>
                          <td className="py-3.5">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`flex h-6 w-6 items-center justify-center rounded-full ${
                                  isCredit
                                    ? "bg-emerald-50 text-emerald-600"
                                    : "bg-[#F0F8FF] text-[#27A6FF]"
                                }`}
                              >
                                {isCredit ? (
                                  <ArrowDownLeft className="h-3.5 w-3.5" />
                                ) : (
                                  <ArrowUpRight className="h-3.5 w-3.5" />
                                )}
                              </span>
                              <span className="font-medium text-slate-900">
                                {tx.description || tx.tx_type}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5">
                            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600">
                              {tx.tx_type === "SALARY_PAYIN"
                                ? "Salary"
                                : tx.tx_type === "WALLET_ALLOCATION"
                                  ? "Savings"
                                  : "Beneficiary"}
                            </span>
                          </td>
                          <td className="py-3.5 text-slate-500">
                            {new Date(tx.created_at).toLocaleString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-3.5">
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-600">
                              Success
                            </span>
                          </td>
                          <td
                            className={`py-3.5 text-right font-semibold ${
                              isCredit ? "text-emerald-600" : "text-[#0084E8]"
                            }`}
                          >
                            {isCredit ? "" : "-"}
                            {formatNaira(tx.amount_kobo)}
                          </td>
                          <td className="py-3.5 text-right text-slate-400">
                            <ChevronRight className="inline h-4 w-4" />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-400">
              <span>
                Showing {filteredTransactions.length} of {transactions.length} activity entries
              </span>
              <span>Click any row to view receipt details</span>
            </div>
          </div>
        </main>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: DESTINATIONS (WALLETS + BENEFICIARIES + DRILL-DOWNS)           */}
      {/* ===================================================================== */}
      {activeNav === "destination" && (
        <main className="mx-auto max-w-[1360px] px-4 py-7 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                Destinations
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                <button
                  type="button"
                  onClick={() => setActiveNav("dashboard")}
                  className="text-[#27A6FF] hover:underline"
                >
                  Dashboard
                </button>{" "}
                /{" "}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedWalletId(null);
                    setSelectedBeneficiaryId(null);
                  }}
                  className="hover:underline"
                >
                  Destinations
                </button>
                {selectedWallet && ` / ${selectedWallet.name}`}
                {selectedBeneficiary && ` / ${selectedBeneficiary.name}`}
              </p>
            </div>
          </div>

          {/* SUB-VIEW A: SINGLE WALLET DETAIL DRILL-DOWN */}
          {selectedWallet ? (
            <div className="mt-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setSelectedWalletId(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  <ArrowLeft className="h-4 w-4" /> {selectedWallet.name}
                </button>
                <button
                  type="button"
                  onClick={() => openModal("simulate")}
                  className="rounded-xl bg-[#27A6FF] px-4 py-2 text-xs font-medium text-white hover:bg-[#1996F0]"
                >
                  + Fund Wallet
                </button>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl bg-[#F4F9FF] p-4">
                  <p className="text-[11px] text-slate-500">Available Balance</p>
                  <p className="mt-2 text-xl font-bold text-slate-900">
                    {formatNaira(selectedWallet.balance_kobo)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">{selectedWallet.category}</p>
                </div>
                <div className="rounded-2xl bg-[#F4F9FF] p-4">
                  <p className="text-[11px] text-slate-500">Target Goal</p>
                  <p className="mt-2 text-xl font-bold text-slate-900">
                    {selectedWallet.target_amount_kobo
                      ? formatNaira(selectedWallet.target_amount_kobo)
                      : "No Cap"}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">Automated ring-fenced vault</p>
                </div>
                <div className="rounded-2xl bg-[#F4F9FF] p-4">
                  <p className="text-[11px] text-slate-500">Created On</p>
                  <p className="mt-2 text-xl font-bold text-slate-900">
                    {new Date(selectedWallet.created_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                  <p className="mt-1 text-[11px] text-emerald-600">Active Vault</p>
                </div>
                <div className="rounded-2xl bg-[#F4F9FF] p-4">
                  <p className="text-[11px] text-slate-500">Target Completion</p>
                  <p className="mt-2 text-xl font-bold text-slate-900">
                    {selectedWallet.target_amount_kobo
                      ? `${Math.min(100, Math.round((selectedWallet.balance_kobo / selectedWallet.target_amount_kobo) * 100))}%`
                      : "100%"}
                  </p>
                  <div className="mt-2 h-2 w-full rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-slate-900"
                      style={{
                        width: `${
                          selectedWallet.target_amount_kobo
                            ? Math.min(
                                100,
                                Math.round(
                                  (selectedWallet.balance_kobo /
                                    selectedWallet.target_amount_kobo) *
                                    100
                                )
                              )
                            : 100
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <h3 className="text-sm font-semibold text-slate-900">
                  Pocket Transaction History
                </h3>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400">
                        <th className="pb-3 font-medium">Reference</th>
                        <th className="pb-3 font-medium">Destination</th>
                        <th className="pb-3 font-medium">Date</th>
                        <th className="pb-3 font-medium">Status</th>
                        <th className="pb-3 text-right font-medium">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transactions
                        .filter((tx) =>
                          tx.description
                            .toLowerCase()
                            .includes(selectedWallet.name.toLowerCase())
                        )
                        .map((tx) => (
                          <tr
                            key={tx.id}
                            onClick={() => setSelectedTx(tx)}
                            className="cursor-pointer hover:bg-slate-50"
                          >
                            <td className="py-3 font-mono text-slate-600">{tx.reference}</td>
                            <td className="py-3 font-medium text-slate-900">
                              {tx.description}
                            </td>
                            <td className="py-3 text-slate-500">
                              {new Date(tx.created_at).toLocaleDateString()}
                            </td>
                            <td className="py-3">
                              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-600">
                                Success
                              </span>
                            </td>
                            <td className="py-3 text-right font-semibold text-[#0084E8]">
                              +{formatNaira(tx.amount_kobo)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : selectedBeneficiary ? (
            /* SUB-VIEW B: SINGLE BENEFICIARY DETAIL DRILL-DOWN */
            <div className="mt-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <button
                type="button"
                onClick={() => setSelectedBeneficiaryId(null)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" />{" "}
                {selectedBeneficiary.account_name || selectedBeneficiary.name}
              </button>

              <div className="mt-5 grid gap-6 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-4">
                  <div className="rounded-2xl bg-[#F4F9FF] p-5">
                    <p className="text-xs text-slate-500">Recipient Bank Details</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
                      {selectedBeneficiary.account_number}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      {selectedBeneficiary.bank_name}
                    </p>
                    <span className="mt-3 inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-600">
                      Verified Recipient
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 p-5 lg:col-span-8">
                  <h3 className="text-sm font-semibold text-slate-900">Transfer History</h3>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-400">
                          <th className="pb-3 font-medium">Reference</th>
                          <th className="pb-3 font-medium">Description</th>
                          <th className="pb-3 font-medium">Date</th>
                          <th className="pb-3 text-right font-medium">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {transactions
                          .filter((tx) =>
                            tx.description
                              .toLowerCase()
                              .includes(selectedBeneficiary.name.toLowerCase())
                          )
                          .map((tx) => (
                            <tr key={tx.id}>
                              <td className="py-3 font-mono text-slate-600">{tx.reference}</td>
                              <td className="py-3 font-medium text-slate-900">
                                {tx.description}
                              </td>
                              <td className="py-3 text-slate-500">
                                {new Date(tx.created_at).toLocaleDateString()}
                              </td>
                              <td className="py-3 text-right font-semibold text-[#0084E8]">
                                -{formatNaira(tx.amount_kobo)}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* MAIN DESTINATIONS SWITCHER: WALLETS VS BENEFICIARY */
            <div className="mt-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setDestSubTab("WALLETS")}
                    className={`rounded-lg px-4 py-1.5 font-medium transition ${
                      destSubTab === "WALLETS"
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Wallets
                  </button>
                  <button
                    type="button"
                    onClick={() => setDestSubTab("BENEFICIARY")}
                    className={`rounded-lg px-4 py-1.5 font-medium transition ${
                      destSubTab === "BENEFICIARY"
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Beneficiary
                  </button>
                </div>

                {destSubTab === "WALLETS" ? (
                  <button
                    type="button"
                    onClick={() => openModal("wallet")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#27A6FF] px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#1996F0]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Create Wallet
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openModal("beneficiary")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#27A6FF] px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-[#1996F0]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add beneficiary
                  </button>
                )}
              </div>

              {destSubTab === "WALLETS" ? (
                <div className="mt-6 space-y-6">
                  {/* Colored Wallet Cards with Striped Progress Sliders */}
                  <div className="grid gap-5 md:grid-cols-3">
                    {wallets.map((w, idx) => {
                      const theme = WALLET_CARD_THEMES[idx % WALLET_CARD_THEMES.length];
                      const target = w.target_amount_kobo || 0;
                      const pct =
                        target > 0
                          ? Math.min(100, Math.round((w.balance_kobo / target) * 100))
                          : 100;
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
                                <h3 className="text-sm font-semibold text-slate-900">
                                  {w.name}
                                </h3>
                                <p className="text-[11px] text-slate-500">{w.category}</p>
                              </div>
                            </div>
                            <span className="text-base font-bold text-slate-900">
                              {formatNaira(w.balance_kobo)}
                            </span>
                          </div>

                          <div className="mt-5">
                            <div className="flex items-center justify-between text-[11px] text-slate-500">
                              <span>
                                Target: {target > 0 ? formatNaira(target) : "No cap"}
                              </span>
                              <span className="font-semibold text-slate-700">{pct}%</span>
                            </div>

                            <div className="relative mt-2 h-3 w-full rounded-full bg-slate-200/80">
                              <div
                                className="h-full rounded-full bg-[repeating-linear-gradient(45deg,#111827,#111827_6px,#1F2937_6px,#1F2937_12px)] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                              <span
                                className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-400 bg-white shadow-xs"
                                style={{ left: `${Math.max(5, Math.min(95, pct))}%` }}
                              />
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-slate-200/60 pt-3 text-[11px]">
                            <span className="text-slate-400">
                              Created:{" "}
                              {new Date(w.created_at).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedWalletId(w.id)}
                              className="font-semibold text-slate-800 hover:text-[#27A6FF]"
                            >
                              View wallet →
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* All Wallet Activity Table */}
                  <div className="rounded-2xl border border-slate-200/80 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-sm font-semibold text-slate-900">
                        All Wallet Activity
                      </h3>
                      <div className="flex items-center gap-2">
                        <div className="inline-flex rounded-xl border border-slate-200 p-0.5 text-[11px]">
                          {(
                            [
                              { key: "ALL", label: "All" },
                              { key: "IN", label: "Money in" },
                              { key: "OUT", label: "Money out" },
                            ] as const
                          ).map((f) => (
                            <button
                              key={f.key}
                              type="button"
                              onClick={() => setWalletFlowFilter(f.key)}
                              className={`rounded-lg px-2.5 py-1 font-medium ${
                                walletFlowFilter === f.key
                                  ? "bg-slate-900 text-white"
                                  : "text-slate-500"
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-slate-400">
                            <th className="pb-3 font-medium">Reference</th>
                            <th className="pb-3 font-medium">Destination</th>
                            <th className="pb-3 font-medium">Category</th>
                            <th className="pb-3 font-medium">Date</th>
                            <th className="pb-3 font-medium">Status</th>
                            <th className="pb-3 text-right font-medium">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {transactions
                            .filter((tx) => {
                              if (walletFlowFilter === "IN")
                                return tx.tx_type === "SALARY_PAYIN";
                              if (walletFlowFilter === "OUT")
                                return tx.tx_type !== "SALARY_PAYIN";
                              return true;
                            })
                            .slice(0, 6)
                            .map((tx) => (
                              <tr
                                key={tx.id}
                                onClick={() => setSelectedTx(tx)}
                                className="cursor-pointer hover:bg-slate-50"
                              >
                                <td className="py-3 font-mono text-slate-600">
                                  {tx.reference}
                                </td>
                                <td className="py-3 font-medium text-slate-900">
                                  {tx.description}
                                </td>
                                <td className="py-3">
                                  <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] text-slate-600">
                                    Savings
                                  </span>
                                </td>
                                <td className="py-3 text-slate-500">
                                  {new Date(tx.created_at).toLocaleDateString()}
                                </td>
                                <td className="py-3">
                                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-600">
                                    Success
                                  </span>
                                </td>
                                <td className="py-3 text-right font-semibold text-[#0084E8]">
                                  {formatNaira(tx.amount_kobo)}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                /* BENEFICIARY TAB */
                <div className="mt-6 rounded-2xl border border-slate-200/80 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold text-slate-900">All Beneficiary</h3>
                    <div className="relative">
                      <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search"
                        className="rounded-xl border border-slate-200 py-1.5 pr-3 pl-8 text-xs text-slate-800 focus:border-[#27A6FF] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-400">
                          <th className="pb-3 font-medium">Recipient / Entity</th>
                          <th className="pb-3 font-medium">Bank Name</th>
                          <th className="pb-3 font-medium">Account Number</th>
                          <th className="pb-3 font-medium">Category</th>
                          <th className="pb-3 font-medium">Next split</th>
                          <th className="pb-3 text-right font-medium">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {beneficiaries.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-10 text-center text-slate-400">
                              No beneficiaries yet. Click{" "}
                              <strong className="text-slate-700">+ Add beneficiary</strong> to add
                              one.
                            </td>
                          </tr>
                        ) : (
                          beneficiaries
                            .filter(
                              (b) =>
                                !searchQuery ||
                                b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                b.bank_name.toLowerCase().includes(searchQuery.toLowerCase())
                            )
                            .map((b) => (
                              <tr key={b.id} className="hover:bg-slate-50">
                                <td className="py-3.5 font-medium text-slate-900">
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
                                  {ordinalSuffix(user?.expected_payday || 25)}
                                </td>
                                <td className="py-3.5 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedBeneficiaryId(b.id)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                  >
                                    <Eye className="h-4 w-4" />
                                  </button>
                                </td>
                              </tr>
                            ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: SPLIT RULES + ALLOCATION PROGRESS BAR (MATCHING FIGMA)         */}
      {/* ===================================================================== */}
      {activeNav === "rules" && (
        <main className="mx-auto max-w-[1360px] px-4 py-7 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                Split Rules
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                <button
                  type="button"
                  onClick={() => setActiveNav("dashboard")}
                  className="text-[#27A6FF] hover:underline"
                >
                  Dashboard
                </button>{" "}
                / <span>Split Rules</span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => openModal("rule")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#27A6FF] px-4 py-2.5 text-xs font-medium text-white shadow-xs transition hover:bg-[#1996F0]"
            >
              <Plus className="h-3.5 w-3.5" /> Add New Rule
            </button>
          </div>

          <div className="mt-5 space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            {/* Monthly Salary Baseline + Multi-Color Allocation Progress Bar */}
            <div className="rounded-2xl bg-[#EEF6FF] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">Monthly Salary Baseline</p>
                  <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                    {formatNaira(referenceSalaryKobo)}
                  </p>
                </div>

                <div className="flex items-center gap-8">
                  <div>
                    <p className="text-[11px] text-slate-500">Total Allocated</p>
                    <p className="mt-0.5 text-base font-bold text-slate-900">
                      {formatNaira(totalSplitAllocKobo)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Spend Account Remainder</p>
                    <p className="mt-0.5 text-base font-bold text-emerald-600">
                      {formatNaira(remainingSimKobo)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-600">
                    Allocation Progress:{" "}
                    <strong className="text-slate-900">{splitSharePct}% of Salary</strong>
                  </span>
                  <span className="text-slate-500">
                    {formatNaira(remainingSimKobo)} unallocated
                  </span>
                </div>

                {/* Segmented Multi-Color Bar */}
                <div className="mt-2 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                  {computedRuleAllocations.map((item, idx) => (
                    <div
                      key={item.rule.id}
                      style={{ width: `${item.pctOfBaseline}%` }}
                      className={`h-full border-r border-white/40 ${
                        RULE_SEGMENT_COLORS[idx % RULE_SEGMENT_COLORS.length]
                      }`}
                    />
                  ))}
                </div>

                {/* Color Legends */}
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-600">
                  {computedRuleAllocations.map((item, idx) => (
                    <span key={item.rule.id} className="inline-flex items-center gap-1.5">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          RULE_DOT_COLORS[idx % RULE_DOT_COLORS.length]
                        }`}
                      />
                      {item.rule.name}
                    </span>
                  ))}
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-slate-300" />
                    Spend Balance
                  </span>
                </div>
              </div>
            </div>

            {/* All Salary Rules Table */}
            <div className="rounded-2xl border border-slate-200/80 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900">All Salary Rules</h2>

                <div className="flex items-center gap-2.5">
                  <div className="relative">
                    <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search"
                      className="rounded-xl border border-slate-200 py-1.5 pr-3 pl-8 text-xs text-slate-800 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>

                  <div className="inline-flex rounded-xl border border-slate-200 p-0.5 text-[11px]">
                    {(["ALL", "ACTIVE", "PAUSED"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setRuleStatusFilter(st)}
                        className={`rounded-lg px-2.5 py-1 font-medium ${
                          ruleStatusFilter === st
                            ? "bg-slate-900 text-white"
                            : "text-slate-500"
                        }`}
                      >
                        {st === "ALL" ? "All" : st === "ACTIVE" ? "Active" : "Paused"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400">
                      <th className="pb-3 font-medium">Rule Name</th>
                      <th className="pb-3 font-medium">Destination</th>
                      <th className="pb-3 font-medium">Method</th>
                      <th className="pb-3 font-medium">Priority</th>
                      <th className="pb-3 font-medium">Allocated This Month</th>
                      <th className="pb-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...rules]
                      .filter((r) => {
                        if (ruleStatusFilter === "ACTIVE") return r.status === "ACTIVE";
                        if (ruleStatusFilter === "PAUSED") return r.status !== "ACTIVE";
                        return true;
                      })
                      .filter(
                        (r) =>
                          !searchQuery ||
                          r.name.toLowerCase().includes(searchQuery.toLowerCase())
                      )
                      .sort((a, b) => a.priority - b.priority)
                      .map((r) => {
                        const dest =
                          r.destination_type === "WALLET"
                            ? `${wallets.find((w) => w.id === r.wallet_id)?.name || "Wallet"} (wallet)`
                            : `${beneficiaries.find((b) => b.id === r.beneficiary_id)?.name || "Beneficiary"}`;
                        const allocObj = computedRuleAllocations.find(
                          (c) => c.rule.id === r.id
                        );
                        return (
                          <tr key={r.id} className="hover:bg-slate-50/70">
                            <td className="py-3.5 font-medium text-slate-900">{r.name}</td>
                            <td className="py-3.5 text-slate-600">{dest}</td>
                            <td className="py-3.5 font-semibold text-slate-900">
                              {r.allocation_method === "FIXED"
                                ? formatNaira(r.fixed_amount_kobo)
                                : `${((r.percentage_bps || 0) / 100).toFixed(0)}%`}
                            </td>
                            <td className="py-3.5 font-mono text-slate-500">#{r.priority}</td>
                            <td className="py-3.5 font-semibold text-slate-900">
                              {formatNaira(allocObj?.allocatedKobo || 0)}
                            </td>
                            <td className="py-3.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => toggleRule(r)}
                                  title={r.status === "ACTIVE" ? "Pause rule" : "Resume rule"}
                                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
                                >
                                  {r.status === "ACTIVE" ? (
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
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ===================================================================== */}
      {/* TRANSACTION DETAILS RECEIPT DRAWER / MODAL (MATCHING FIGMA)           */}
      {/* ===================================================================== */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedTx(null);
          }}
        >
          <div className="flex h-full w-full max-w-md flex-col justify-between bg-white p-6 shadow-2xl">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h3 className="text-sm font-semibold text-slate-900">Transaction Details</h3>
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 rounded-2xl border border-slate-200/80 bg-[#FAFAFA] p-6 text-center">
                <p className="text-xs text-slate-400">Total Disbursed Amount</p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                  {formatNaira(selectedTx.amount_kobo)}
                </p>
                <span className="mt-2.5 inline-block rounded-full bg-emerald-50 px-3 py-0.5 text-[11px] font-medium text-emerald-600">
                  Success
                </span>
              </div>

              <div className="mt-5 space-y-3.5 rounded-2xl border border-slate-200/80 p-5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Recipient / Destination</span>
                  <span className="font-semibold text-slate-900">
                    {selectedTx.description || selectedTx.tx_type}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Destination Type</span>
                  <span className="font-semibold text-slate-900">
                    {selectedTx.tx_type === "SALARY_PAYIN"
                      ? "Primary Salary Account"
                      : selectedTx.tx_type === "WALLET_ALLOCATION"
                        ? "Wallet"
                        : "External Beneficiary"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Timestamp</span>
                  <span className="font-semibold text-slate-900">
                    {new Date(selectedTx.created_at).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Settlement Reference</span>
                  <span className="font-mono font-semibold text-slate-900">
                    Ref: {selectedTx.reference}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 text-right">
              <button
                type="button"
                onClick={() => handleExportCsv([selectedTx])}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> Export
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIRTUAL ACCOUNT DETAILS MODAL */}
      {accountDetailsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAccountDetailsOpen(false);
          }}
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Landmark className="h-4 w-4 text-[#27A6FF]" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Salary Virtual Account
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAccountDetailsOpen(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] text-slate-400">Account Number</p>
                  <p className="mt-0.5 font-mono text-xl font-bold text-slate-900">
                    {accountNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copyAccountNumber}
                  className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
                >
                  {copiedAccount ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                <div>
                  <p className="text-[11px] text-slate-400">Account Name</p>
                  <p className="font-medium text-slate-900">
                    {user?.primary_account?.account_name || fullName}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Bank Name</p>
                  <p className="font-medium text-slate-900">
                    {user?.primary_account?.bank_name || "Paystack-Titan"}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setAccountDetailsOpen(false);
                openModal("simulate");
              }}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#27A6FF] py-2.5 text-xs font-medium text-white hover:bg-[#1996F0]"
            >
              <Play className="h-3.5 w-3.5 fill-current" /> Simulate Salary Credit
            </button>
          </div>
        </div>
      )}

      {/* SIGN OUT CONFIRMATION MODAL */}
      {logoutModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLogoutModalOpen(false);
          }}
        >
          <div className="w-full max-w-xs rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <LogOut className="h-4 w-4 text-slate-600" />
              <span>Sign out of Paysplit?</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              You will need to enter your email and password again to access your account.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                className="rounded-xl border border-slate-200 bg-white py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  clearToken();
                  router.push("/");
                }}
                className="rounded-xl bg-[#27A6FF] py-2 text-xs font-medium text-white hover:bg-[#1996F0]"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ACTION MODALS (SIMULATE SALARY / CREATE WALLET / BENEFICIARY / FIGMA SPLIT RULE) */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-[460px] rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-7">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {modal === "simulate" && "Pay Salary (Simulate Deposit)"}
                {modal === "wallet" && "Create New Wallet"}
                {modal === "beneficiary" && "Add Recipient/Beneficiary"}
                {modal === "rule" && "Create Split Rule"}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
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
                  className="flex w-full items-center justify-center rounded-xl bg-[#27A6FF] py-3 text-sm font-medium text-white hover:bg-[#1996F0] disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm & Run Split"}
                </button>
              </form>
            )}

            {modal === "wallet" && (
              <form onSubmit={handleCreateWallet} className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Wallet Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={wName}
                      onChange={(e) => setWName(e.target.value)}
                      placeholder="e.g 3-Month Emergency"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Wallet Category
                    </label>
                    <select
                      value={wCategory}
                      onChange={(e) => setWCategory(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    >
                      <option value="Emergency">Emergency</option>
                      <option value="Savings">Savings</option>
                      <option value="Vacation">Vacation</option>
                      <option value="Investment">Investment</option>
                      <option value="Housing">Housing</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Budget Target Amount (₦)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="100"
                    disabled={wNoTarget}
                    value={wTarget}
                    onChange={(e) => setWTarget(e.target.value)}
                    placeholder="e.g ₦150,000"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 disabled:bg-slate-50 focus:border-[#27A6FF] focus:outline-none"
                  />
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-500">
                    <input
                      type="checkbox"
                      checked={wNoTarget}
                      onChange={(e) => setWNoTarget(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#27A6FF]"
                    />
                    No Target amount
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="rounded-xl border border-slate-200 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center justify-center rounded-xl bg-[#27A6FF] py-2.5 text-xs font-medium text-white hover:bg-[#1996F0] disabled:opacity-60"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Vault"}
                  </button>
                </div>
              </form>
            )}

            {modal === "beneficiary" && (
              <form onSubmit={handleCreateBeneficiary} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Bank Name <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={bBankCode}
                    onChange={(e) => {
                      setBBankCode(e.target.value);
                      setBAccountName("");
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                  >
                    {banks.map((b) => (
                      <option key={`${b.code}-${b.name}`} value={b.code}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Account Number <span className="text-rose-500">*</span>
                    </label>
                    <div className="mt-1 flex gap-1.5">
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
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleResolveBank}
                        disabled={resolvingBank || bAccountNum.length !== 10}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        {resolvingBank ? "..." : "Verify"}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Wallet Category
                    </label>
                    <select
                      value={bCategory}
                      onChange={(e) => setBCategory(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    >
                      <option value="Family Support">Family Support</option>
                      <option value="Food & Drinks">Food & Drinks</option>
                      <option value="Landlord">Landlord</option>
                      <option value="Vendor">Vendor</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Recipient Label
                    </label>
                    <input
                      type="text"
                      required
                      value={bName}
                      onChange={(e) => setBName(e.target.value)}
                      placeholder="Funke Adebayo"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Verified Account Name
                    </label>
                    <input
                      type="text"
                      required
                      value={bAccountName}
                      onChange={(e) => setBAccountName(e.target.value)}
                      placeholder="FUNKE ADEBAYO"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Narration / Payment Reference (Optional)
                  </label>
                  <input
                    type="text"
                    value={bNarration}
                    onChange={(e) => setBNarration(e.target.value)}
                    placeholder="e.g., payment for rent"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="rounded-xl border border-slate-200 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center justify-center rounded-xl bg-[#27A6FF] py-2.5 text-xs font-medium text-white hover:bg-[#1996F0] disabled:opacity-60"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Vault"}
                  </button>
                </div>
              </form>
            )}

            {/* FIGMA CREATE SPLIT RULE MODAL */}
            {modal === "rule" && (
              <form onSubmit={handleCreateRule} className="mt-4 space-y-4">
                <p className="text-xs text-slate-500">
                  Configure automatic distribution of incoming funds according to priority
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Rule Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={rName}
                      onChange={(e) => setRName(e.target.value)}
                      placeholder="e.g Payment for rent"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Priority</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={rPriority}
                      onChange={(e) => setRPriority(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Destination Type <span className="text-rose-500">*</span>
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setRDestType("WALLET")}
                      className={`flex items-start justify-between rounded-xl border p-3 text-left transition ${
                        rDestType === "WALLET"
                          ? "border-slate-900 bg-white ring-1 ring-slate-900"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <WalletIcon className="mt-0.5 h-4 w-4 text-slate-700" />
                        <div>
                          <p className="text-xs font-semibold text-slate-900">Move to Wallet</p>
                          <p className="text-[10px] text-slate-400">Internal savings vault</p>
                        </div>
                      </div>
                      <span
                        className={`mt-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border ${
                          rDestType === "WALLET" ? "border-slate-900" : "border-slate-300"
                        }`}
                      >
                        {rDestType === "WALLET" && (
                          <span className="h-1.5 w-1.5 rounded-full bg-slate-900" />
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRDestType("BENEFICIARY")}
                      className={`flex items-start justify-between rounded-xl border p-3 text-left transition ${
                        rDestType === "BENEFICIARY"
                          ? "border-slate-900 bg-white ring-1 ring-slate-900"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <Users className="mt-0.5 h-4 w-4 text-slate-700" />
                        <div>
                          <p className="text-xs font-semibold text-slate-900">
                            Send to Beneficiary
                          </p>
                          <p className="text-[10px] text-slate-400">External bank payout</p>
                        </div>
                      </div>
                      <span
                        className={`mt-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border ${
                          rDestType === "BENEFICIARY"
                            ? "border-slate-900"
                            : "border-slate-300"
                        }`}
                      >
                        {rDestType === "BENEFICIARY" && (
                          <span className="h-1.5 w-1.5 rounded-full bg-slate-900" />
                        )}
                      </span>
                    </button>
                  </div>
                </div>

                {rDestType === "WALLET" ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Select Wallet <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={rWalletId}
                      onChange={(e) => setRWalletId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    >
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} (current bal: {formatNaira(w.balance_kobo)})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Select Beneficiary <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={rBeneficiaryId}
                      onChange={(e) => setRBeneficiaryId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    >
                      {beneficiaries.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.bank_name})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Allocation Method &amp; Value <span className="text-rose-500">*</span>
                  </label>
                  <div className="mt-1.5 inline-flex rounded-xl bg-slate-100 p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setRMethod("FIXED")}
                      className={`rounded-lg px-3 py-1.5 font-medium ${
                        rMethod === "FIXED"
                          ? "bg-white text-slate-900 shadow-2xs"
                          : "text-slate-500"
                      }`}
                    >
                      Fix Amount (₦)
                    </button>
                    <button
                      type="button"
                      onClick={() => setRMethod("PERCENTAGE")}
                      className={`rounded-lg px-3 py-1.5 font-medium ${
                        rMethod === "PERCENTAGE"
                          ? "bg-white text-slate-900 shadow-2xs"
                          : "text-slate-500"
                      }`}
                    >
                      Percentage (%)
                    </button>
                  </div>

                  {rMethod === "FIXED" ? (
                    <input
                      type="number"
                      min={100}
                      step="100"
                      value={rFixed}
                      onChange={(e) => setRFixed(e.target.value)}
                      placeholder="e.g ₦30,000"
                      className="mt-2.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  ) : (
                    <input
                      type="number"
                      min={1}
                      max={100}
                      step="0.5"
                      value={rPercent}
                      onChange={(e) => setRPercent(e.target.value)}
                      placeholder="e.g 15%"
                      className="mt-2.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center rounded-xl bg-[#27A6FF] py-3 text-xs font-medium text-white shadow-sm hover:bg-[#1996F0] disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Activate Split Rule"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
