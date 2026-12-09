"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Eye, Loader2, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, formatNaira, getToken, UserProfile } from "@/lib/api";

interface EmployeeSummary {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  kyc_status: string;
  created_at: string | null;
}

interface PaymentSummary {
  id: string;
  employee_name: string;
  employee_email: string;
  pay_id: string;
  status: string;
  amount_kobo: number;
}

interface AdminOverviewData {
  total_users: number;
  verified_users: number;
  pending_verification: number;
  total_salary_paid_kobo: number;
  employees: EmployeeSummary[];
  recent_payments: PaymentSummary[];
}

export default function AdminOverviewPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [userSearch, setUserSearch] = useState("");
  const [paySearch, setPaySearch] = useState("");

  const loadData = useCallback(async () => {
    if (!getToken()) {
      router.push("/admin/login");
      return;
    }
    try {
      const me = await apiFetch<UserProfile>("/me");
      if (me.role !== "ADMIN") {
        router.push("/admin/login");
        return;
      }
      setUser(me);
      const overview = await apiFetch<AdminOverviewData>("/admin/overview");
      setData(overview);
    } catch {
      router.push("/admin/login");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const verificationRate =
    data && data.total_users > 0
      ? Math.round((data.verified_users / data.total_users) * 100)
      : 0;

  const recentUsers = (data?.employees || []).filter(
    (u) =>
      !userSearch ||
      `${u.first_name} ${u.last_name}`.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase())
  );

  const recentPayments = (data?.recent_payments || []).filter(
    (p) =>
      !paySearch ||
      p.employee_name.toLowerCase().includes(paySearch.toLowerCase()) ||
      p.pay_id.toLowerCase().includes(paySearch.toLowerCase())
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
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Good Afternoon, {user?.first_name || "Marcus"}!
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
        </p>
      </div>

      {/* 4 Ice-Blue Admin KPI Cards (matching Figma Admin Dashboard) */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/admin/users"
          className="group rounded-2xl bg-[#F2F8FF] p-5 transition hover:bg-[#E7F3FF]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Total Users</span>
            <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
          </div>
          <p className="mt-4 text-2xl font-semibold text-slate-900">
            {data?.total_users ?? 0}
          </p>
          <div className="mt-1.5 flex items-center justify-between text-[11px]">
            <span className="text-slate-500">Enrolled Employees</span>
            <span className="font-medium text-[#27A6FF]">Browse/view all</span>
          </div>
        </Link>

        <Link
          href="/admin/users"
          className="group rounded-2xl bg-[#F2F8FF] p-5 transition hover:bg-[#E7F3FF]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Verified Users</span>
            <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
          </div>
          <p className="mt-4 text-2xl font-semibold text-slate-900">
            {data?.verified_users ?? 0}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            {verificationRate}% verification rate
          </p>
        </Link>

        <Link
          href="/admin/users"
          className="group rounded-2xl bg-[#F2F8FF] p-5 transition hover:bg-[#E7F3FF]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Pending Verification</span>
            <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
          </div>
          <p className="mt-4 text-2xl font-semibold text-slate-900">
            {data?.pending_verification ?? 0}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Pending compliance ID review
          </p>
        </Link>

        <Link
          href="/admin/users"
          className="group rounded-2xl bg-[#F2F8FF] p-5 transition hover:bg-[#E7F3FF]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Total Salary Paid</span>
            <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
          </div>
          <p className="mt-4 text-2xl font-semibold text-slate-900">
            {formatNaira(data?.total_salary_paid_kobo ?? 0)}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            disbursed across enrolled employees
          </p>
        </Link>
      </div>

      {/* Bottom Split Tables: Recent Users + Recent Salary Payment */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Recent Users</h2>
            <div className="relative">
              <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search"
                className="rounded-xl border border-slate-200 py-1.5 pr-3 pl-8 text-xs text-slate-800 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400">
                  <th className="pb-3 font-medium">Employee</th>
                  <th className="pb-3 font-medium">Joined</th>
                  <th className="pb-3 font-medium">Verification</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentUsers.slice(0, 7).map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3">
                      <p className="font-medium text-slate-900">
                        {u.first_name} {u.last_name}
                      </p>
                      <p className="text-[11px] text-slate-400">{u.email}</p>
                    </td>
                    <td className="py-3 text-slate-500">
                      {u.created_at
                        ? new Date(u.created_at).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })
                        : "—"}
                    </td>
                    <td className="py-3 capitalize text-slate-700">{u.kyc_status}</td>
                    <td className="py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          u.kyc_status === "approved"
                            ? "bg-emerald-50 text-emerald-600"
                            : "bg-amber-50 text-amber-600"
                        }`}
                      >
                        {u.kyc_status === "approved" ? "Active" : "Pending"}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <Link
                        href={`/admin/users/${u.id}`}
                        className="inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <Eye className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Salary payment
            </h2>
            <div className="relative">
              <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={paySearch}
                onChange={(e) => setPaySearch(e.target.value)}
                placeholder="Search"
                className="rounded-xl border border-slate-200 py-1.5 pr-3 pl-8 text-xs text-slate-800 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400">
                  <th className="pb-3 font-medium">Employee</th>
                  <th className="pb-3 font-medium">Pay ID</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentPayments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-400">
                      No salary disbursements recorded yet. Go to{" "}
                      <Link href="/admin/users" className="font-medium text-[#27A6FF]">
                        Manage Users
                      </Link>{" "}
                      to pay an employee.
                    </td>
                  </tr>
                ) : (
                  recentPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3">
                        <p className="font-medium text-slate-900">{p.employee_name}</p>
                        <p className="text-[11px] text-slate-400">{p.employee_email}</p>
                      </td>
                      <td className="py-3 font-mono text-slate-600">{p.pay_id}</td>
                      <td className="py-3">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-600">
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 text-right font-semibold text-slate-800">
                        {formatNaira(p.amount_kobo)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
