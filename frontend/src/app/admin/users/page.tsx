"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Eye, Loader2, Search, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, formatNaira, getToken, UserProfile } from "@/lib/api";

interface EmployeeRow {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  country: string;
  created_at: string | null;
  kyc_status: "approved" | "pending" | "rejected";
  bank_name: string;
  account_number: string | null;
  total_paid_kobo: number;
  expected_payday: number;
  expected_salary_kobo: number;
}

interface AdminOverviewResponse {
  total_users: number;
  verified_users: number;
  pending_verification: number;
  employees: EmployeeRow[];
}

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

export default function ManageUsersPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "VERIFIED" | "UNVERIFIED">("ALL");
  const [payingId, setPayingId] = useState<string | null>(null);
  const [paidIds, setPaidIds] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!getToken()) {
      router.push("/admin/login");
      return;
    }
    try {
      const meData = await apiFetch<UserProfile>("/me");
      if (meData.role !== "ADMIN") {
        router.push("/admin/login");
        return;
      }
      setUser(meData);
      const adminData = await apiFetch<AdminOverviewResponse>("/admin/overview");
      setOverview(adminData);
    } catch {
      router.push("/admin/login");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handlePaySalary(emp: EmployeeRow) {
    setPayingId(emp.id);
    try {
      await apiFetch(`/admin/users/${emp.id}/pay-salary`, { method: "POST" });
      setPaidIds((prev) => ({ ...prev, [emp.id]: true }));
      setToast(
        `Disbursed ${formatNaira(emp.expected_salary_kobo)} to ${emp.first_name} ${emp.last_name} and executed their split rules.`
      );
      await loadData();
    } catch (err: unknown) {
      setToast(err instanceof Error ? err.message : "Could not disburse salary");
    } finally {
      setPayingId(null);
    }
  }

  const employees = (overview?.employees || []).filter((e) => {
    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "VERIFIED" && e.kyc_status === "approved") ||
      (statusFilter === "UNVERIFIED" && e.kyc_status !== "approved");
    const matchesSearch =
      !search ||
      `${e.first_name} ${e.last_name}`.toLowerCase().includes(search.toLowerCase()) ||
      e.email.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const verificationRate =
    overview && overview.total_users > 0
      ? Math.round((overview.verified_users / overview.total_users) * 100)
      : 0;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA]">
        <Loader2 className="h-6 w-6 animate-spin text-[#27A6FF]" />
      </div>
    );
  }

  return (
    <AppShell user={user}>
      {toast && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div>
        <h1 className="text-xl font-semibold text-slate-900">Users</h1>
        <p className="mt-1 text-xs text-slate-400">
          <Link href="/admin" className="text-[#27A6FF] hover:underline">
            Dashboard
          </Link>{" "}
          / Manage Users
        </p>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl bg-[#F2F8FF] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Total Users</span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-4 text-2xl font-semibold text-slate-900">
            {overview?.total_users ?? 0}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500">Enrolled Employees</p>
        </div>

        <div className="rounded-2xl bg-[#F2F8FF] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Verified Users</span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-4 text-2xl font-semibold text-slate-900">
            {overview?.verified_users ?? 0}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            {verificationRate}% verification rate
          </p>
        </div>

        <div className="rounded-2xl bg-[#F2F8FF] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Pending Verification</span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-4 text-2xl font-semibold text-slate-900">
            {overview?.pending_verification ?? 0}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500">Pending compliance ID review</p>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-base font-semibold text-slate-900">All Employee</h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                className="rounded-xl border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-800 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none"
              />
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 p-0.5 text-xs">
              {(["ALL", "VERIFIED", "UNVERIFIED"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStatusFilter(f)}
                  className={`rounded-lg px-3 py-1 font-medium transition ${
                    statusFilter === f
                      ? "bg-slate-900 text-white"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {f === "ALL" ? "All" : f === "VERIFIED" ? "Verified" : "Unverified"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400">
                <th className="pb-3 font-medium">Employee</th>
                <th className="pb-3 font-medium">Country</th>
                <th className="pb-3 font-medium">Date Joined</th>
                <th className="pb-3 font-medium">KYC Verification</th>
                <th className="pb-3 font-medium">Salary Account</th>
                <th className="pb-3 font-medium">Total Amount paid</th>
                <th className="pb-3 font-medium">Pay date</th>
                <th className="pb-3 font-medium">Salary Amount</th>
                <th className="pb-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employees.map((emp) => {
                const isVerified = emp.kyc_status === "approved";
                const isPaid = Boolean(paidIds[emp.id]);
                return (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5">
                      <p className="font-medium text-slate-900">
                        {emp.first_name} {emp.last_name}
                      </p>
                      <p className="text-[11px] text-slate-400">{emp.email}</p>
                    </td>
                    <td className="py-3.5 text-slate-600">{emp.country}</td>
                    <td className="py-3.5 text-slate-500">
                      {emp.created_at
                        ? new Date(emp.created_at).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })
                        : "—"}
                    </td>
                    <td className="py-3.5">
                      {isVerified ? (
                        <div>
                          <p className="font-medium text-emerald-600">Verified</p>
                          <p className="text-[10px] text-slate-400">BVN / NIN + DVA</p>
                        </div>
                      ) : (
                        <span className="font-medium text-amber-600">Pending</span>
                      )}
                    </td>
                    <td className="py-3.5">
                      <p className="font-medium text-slate-700">{emp.bank_name}</p>
                      <p className="font-mono text-[11px] text-slate-400">
                        {emp.account_number
                          ? `******${emp.account_number.slice(-4)} NGN`
                          : "Unassigned"}
                      </p>
                    </td>
                    <td className="py-3.5 font-semibold text-slate-900">
                      {formatNaira(emp.total_paid_kobo)}
                    </td>
                    <td className="py-3.5 text-slate-600">
                      {ordinal(emp.expected_payday)}
                    </td>
                    <td className="py-3.5 font-semibold text-slate-900">
                      {formatNaira(emp.expected_salary_kobo)}
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {isPaid ? (
                          <span className="px-3 py-1.5 text-xs font-medium text-slate-400">
                            Paid
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!isVerified || payingId === emp.id}
                            onClick={() => handlePaySalary(emp)}
                            className="rounded-lg bg-[#27A6FF] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#1996F0] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                          >
                            {payingId === emp.id ? "Paying..." : "Pay salary"}
                          </button>
                        )}
                        <Link
                          href={`/admin/users/${emp.id}`}
                          title="Inspect employee profile & splits"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
