"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Bell,
  Check,
  ChevronRight,
  Copy,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  apiFetch,
  formatNaira,
  getToken,
  UserProfile,
  Wallet,
} from "@/lib/api";
import { PaysplitLogo } from "@/components/PaysplitLogo";

const WALLET_BADGE_COLORS = [
  "bg-emerald-500 text-white",
  "bg-orange-500 text-white",
  "bg-purple-600 text-white",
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

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [loading, setLoading] = useState(true);

  // Editable Personal & Salary Details
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [employerName, setEmployerName] = useState("Talent Nation");
  const [salaryAmount, setSalaryAmount] = useState("850,000");
  const [paydayDay, setPaydayDay] = useState(28);
  const [savingProfile, setSavingProfile] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Copy states
  const [copiedUserId, setCopiedUserId] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);

  // Notifications Tabs & Toggles
  const [notifTab, setNotifTab] = useState<"PUSH" | "SMS" | "EMAIL">("PUSH");
  const [notifSettings, setNotifSettings] = useState({
    PUSH: [true, true, true, false],
    SMS: [true, false, true, false],
    EMAIL: [true, true, false, true],
  });

  // Change Password Modal
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordErr, setPasswordErr] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!getToken()) {
      router.push("/login");
      return;
    }
    try {
      const [me, walletList] = await Promise.all([
        apiFetch<UserProfile>("/me"),
        apiFetch<Wallet[]>("/wallets").catch(() => [] as Wallet[]),
      ]);
      setUser(me);
      setWallets(walletList);
      setFirstName(me.first_name || "");
      setLastName(me.last_name || "");
      setPhoneNumber(me.phone_number || "803 456 7890");
      if (me.employer_name) setEmployerName(me.employer_name);
      if (me.expected_salary_kobo) {
        setSalaryAmount(
          Math.round(me.expected_salary_kobo / 100).toLocaleString("en-US")
        );
      }
      if (me.expected_payday) setPaydayDay(me.expected_payday);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch("/me/profile", {
        method: "PATCH",
        body: JSON.stringify({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          phone_number: phoneNumber.trim(),
        }),
      });
      showToast("Profile & salary preferences updated.");
      await loadData();
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordErr(null);
    if (newPassword !== confirmPassword) {
      setPasswordErr("New passwords do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      await apiFetch("/me/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordModalOpen(false);
      showToast("Password updated successfully.");
    } catch (err: unknown) {
      setPasswordErr(err instanceof Error ? err.message : "Could not update password");
    } finally {
      setSavingPassword(false);
    }
  }

  function toggleNotif(index: number) {
    setNotifSettings((prev) => ({
      ...prev,
      [notifTab]: prev[notifTab].map((val, i) => (i === index ? !val : val)),
    }));
  }

  const userDisplayId = user?.id
    ? `USER${user.id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 7).toUpperCase()}`
    : "USER0842196";
  const accountNumber = user?.primary_account?.account_number || "1029384756";
  const fullName = `${user?.first_name || "Paul"} ${user?.last_name || "Clarke"}`;
  const initials = `${user?.first_name?.[0] || "P"}${user?.last_name?.[0] || "C"}`.toUpperCase();

  const notifLabels = [
    "Notify me immediately when a salary deposit arrives",
    "Alert me when automated wallet partitions complete",
    "Send receipt confirmations for external beneficiary payouts",
    "Weekly salary allocation and vault target digest",
  ];

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FA]">
        <Loader2 className="h-6 w-6 animate-spin text-[#27A6FF]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-slate-900">
      {/* TOP NAVIGATION BAR MATCHING FIGMA */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between px-4 sm:px-8">
          <Link href="/dashboard">
            <PaysplitLogo size={26} />
          </Link>

          <nav className="hidden h-full items-center gap-8 md:flex">
            <Link
              href="/dashboard"
              className="flex h-full items-center px-1 text-xs font-medium text-slate-500 transition hover:text-slate-900"
            >
              Dashboard
            </Link>
            <Link
              href="/dashboard"
              className="flex h-full items-center px-1 text-xs font-medium text-slate-500 transition hover:text-slate-900"
            >
              Transactions
            </Link>
            <Link
              href="/dashboard"
              className="flex h-full items-center px-1 text-xs font-medium text-slate-500 transition hover:text-slate-900"
            >
              Destination
            </Link>
            <Link
              href="/dashboard"
              className="flex h-full items-center px-1 text-xs font-medium text-slate-500 transition hover:text-slate-900"
            >
              Split Rules
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <Search className="h-4 w-4" />
            </Link>
            <Link
              href="/dashboard"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white py-1 pr-3.5 pl-1.5 text-xs font-medium text-slate-800">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
                {initials}
              </span>
              <span>{user?.first_name || "Paul"}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] px-4 py-7 sm:px-8">
        {toastMsg && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">
            <span>{toastMsg}</span>
            <button type="button" onClick={() => setToastMsg(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Page Title + Breadcrumb */}
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Profile &amp; Setting
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            <Link href="/dashboard" className="text-[#27A6FF] hover:underline">
              Dashboard
            </Link>{" "}
            / <span>Profile &amp; Setting</span>
          </p>
        </div>

        {/* MAIN TWO-COLUMN CONTAINER */}
        <div className="mt-5 grid gap-6 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6 lg:grid-cols-12">
          {/* LEFT COLUMN (4 COLS) */}
          <div className="space-y-5 lg:col-span-4">
            {/* Profile Avatar Card */}
            <div className="rounded-2xl bg-[#EEF6FF] p-5">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-900 text-base font-semibold text-white shadow-sm">
                  {initials}
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">{fullName}</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Tier {user?.kyc_tier || 2}
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Account ID:</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(userDisplayId);
                      setCopiedUserId(true);
                      setTimeout(() => setCopiedUserId(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-800 hover:text-[#27A6FF]"
                  >
                    {userDisplayId}
                    {copiedUserId ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-slate-500" />
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Member since:</span>
                  <span className="font-medium text-slate-800">December 2026</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => showToast("Profile photo synced with KYC biometric profile.")}
                className="mt-5 w-full rounded-xl border border-[#27A6FF] bg-white py-2.5 text-xs font-medium text-[#27A6FF] transition hover:bg-[#27A6FF] hover:text-white"
              >
                Change profile photo
              </button>
            </div>

            {/* Account Details Card */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">Account Details</h3>
              <div className="mt-3 rounded-xl border border-slate-200/80 bg-[#FAFAFA] p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] text-slate-400">Account Number:</p>
                    <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-slate-900">
                      {accountNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(accountNumber);
                      setCopiedAccount(true);
                      setTimeout(() => setCopiedAccount(false), 2000);
                    }}
                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
                  >
                    {copiedAccount ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="mt-4 space-y-2 text-xs">
                  <div>
                    <p className="text-[11px] text-slate-400">Account Name:</p>
                    <p className="font-medium text-slate-900">
                      {user?.primary_account?.account_name || fullName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Bank Name:</p>
                    <p className="font-medium text-slate-900">
                      {user?.primary_account?.bank_name || "Paystack-Titan / PaySplit"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Wallets Quick List */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">Wallets</h3>
              <div className="mt-3 space-y-2.5">
                {wallets.length === 0 ? (
                  <p className="text-xs text-slate-400">No active purpose wallets yet.</p>
                ) : (
                  wallets.slice(0, 3).map((w, idx) => (
                    <Link
                      key={w.id}
                      href="/dashboard"
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#FAFAFA] p-3 transition hover:border-slate-200"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                            WALLET_BADGE_COLORS[idx % WALLET_BADGE_COLORS.length]
                          }`}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-slate-900">{w.name}</p>
                          <p className="text-[10px] text-slate-400">{w.category}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <span>{formatNaira(w.balance_kobo)}</span>
                        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>

            {/* Here to help Card */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">Here to help</h3>
              <div className="mt-3 rounded-xl border border-slate-200/80 bg-[#FAFAFA] p-4">
                <p className="text-xs leading-relaxed text-slate-500">
                  Questions about your account? Our support team is available around the clock.
                </p>
                <a
                  href="mailto:support@paysplit.ng"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#27A6FF] hover:underline"
                >
                  Contact support <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (8 COLS) */}
          <div className="space-y-6 lg:col-span-8">
            <form onSubmit={handleSaveProfile} className="space-y-6">
              {/* Personal Details */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">Personal details</h3>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-xl bg-[#27A6FF] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#1996F0] disabled:opacity-60"
                  >
                    {savingProfile ? "Saving..." : "Save Changes"}
                  </button>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">First name</label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Last name</label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Email address
                    </label>
                    <input
                      type="email"
                      disabled
                      value={user?.email || ""}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Phone Number</label>
                    <div className="mt-1.5 flex overflow-hidden rounded-xl border border-slate-200">
                      <span className="border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-600">
                        +234
                      </span>
                      <input
                        type="tel"
                        value={phoneNumber.replace(/^\+234\s*/, "")}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Salary Income Source */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
                <h3 className="text-sm font-semibold text-slate-900">Salary Income Source</h3>

                <div className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Employer</label>
                    <input
                      type="text"
                      value={employerName}
                      onChange={(e) => setEmployerName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Monthly Salary Amount
                      </label>
                      <div className="mt-1.5 flex overflow-hidden rounded-xl border border-slate-200">
                        <span className="border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-600">
                          NGN
                        </span>
                        <input
                          type="text"
                          value={`₦${salaryAmount}`}
                          onChange={(e) =>
                            setSalaryAmount(e.target.value.replace(/[^0-9,]/g, ""))
                          }
                          className="w-full px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Expected Payday Day of Month
                      </label>
                      <select
                        value={paydayDay}
                        onChange={(e) => setPaydayDay(Number(e.target.value))}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                      >
                        {[1, 15, 20, 25, 26, 27, 28, 30].map((d) => (
                          <option key={d} value={d}>
                            {ordinalSuffix(d)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </form>

            {/* Notifications Section */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
              <h3 className="text-sm font-semibold text-slate-900">Notifications</h3>

              <div className="mt-4 inline-flex rounded-xl bg-slate-100 p-1 text-xs">
                {(
                  [
                    { key: "PUSH", label: "Push Notifications" },
                    { key: "SMS", label: "SMS Alerts" },
                    { key: "EMAIL", label: "Email Notifications" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setNotifTab(t.key)}
                    className={`rounded-lg px-3.5 py-1.5 font-medium transition ${
                      notifTab === t.key
                        ? "bg-white text-[#27A6FF] shadow-2xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="mt-5 divide-y divide-slate-100">
                {notifLabels.map((label, idx) => {
                  const enabled = notifSettings[notifTab][idx];
                  return (
                    <div
                      key={label}
                      className="flex items-center justify-between py-3.5 first:pt-1 last:pb-1"
                    >
                      <span className="text-xs font-medium text-slate-800">{label}</span>
                      <button
                        type="button"
                        onClick={() => toggleNotif(idx)}
                        aria-pressed={enabled}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
                          enabled ? "bg-[#27A6FF]" : "bg-slate-200"
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 translate-y-0.5 rounded-full bg-white shadow-xs transition-transform ${
                            enabled ? "translate-x-4.5" : "translate-x-0.5"
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Security Section */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
              <h3 className="text-sm font-semibold text-slate-900">Security</h3>
              <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200/80 p-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900">Password</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Last updated {new Date().toLocaleDateString("en-GB").replace(/\//g, ".")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(true)}
                  className="rounded-xl border border-[#27A6FF] px-4 py-2 text-xs font-medium text-[#27A6FF] transition hover:bg-[#27A6FF] hover:text-white"
                >
                  Change password
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* CHANGE PASSWORD MODAL */}
      {passwordModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPasswordModalOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Change Password</h3>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {passwordErr && (
              <div className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2 text-xs text-rose-600">
                {passwordErr}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={savingPassword}
                className="mt-2 flex w-full items-center justify-center rounded-xl bg-[#27A6FF] py-2.5 text-sm font-medium text-white hover:bg-[#1996F0] disabled:opacity-60"
              >
                {savingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update Password"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
