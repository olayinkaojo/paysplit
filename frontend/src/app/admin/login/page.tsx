"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { apiFetch, clearToken, setToken, UserProfile } from "@/lib/api";
import { PaysplitLogo } from "@/components/PaysplitLogo";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("marcus@paysplit.io");
  const [password, setPassword] = useState("AdminPass123!");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setToken(res.access_token);
      const me = await apiFetch<UserProfile>("/me");
      if (me.role !== "ADMIN") {
        clearToken();
        throw new Error("This account does not have Admin privileges.");
      }
      router.push("/admin");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Admin login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <header className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 sm:px-10">
        <div className="flex items-center gap-2.5">
          <Link href="/">
            <PaysplitLogo />
          </Link>
          <span className="rounded-full bg-[#F0F8FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#0084E8]">
            Admin Workspace
          </span>
        </div>
        <Link
          href="/login"
          className="text-xs font-medium text-slate-500 hover:text-[#27A6FF]"
        >
          ← Employee Login
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-[420px]">
          <div className="text-center">
            <h1 className="text-[28px] font-semibold tracking-tight text-slate-900">
              Welcome back!
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Please enter your details, to log in to your admin account
            </p>
          </div>

          <div className="mt-5 rounded-xl border border-[#27A6FF]/25 bg-[#F2F8FF] px-4 py-2.5 text-xs text-slate-600">
            Demo Admin: <span className="font-mono font-medium text-slate-900">marcus@paysplit.io</span> /{" "}
            <span className="font-mono font-medium text-slate-900">AdminPass123!</span>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-600">
              {error}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="mt-6 space-y-5">
            <div>
              <label className="block text-xs font-medium text-slate-700">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Password</label>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pr-11 pl-4 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-3.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center rounded-xl bg-[#27A6FF] px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1996F0] disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm"}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
