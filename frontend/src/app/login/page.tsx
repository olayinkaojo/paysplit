"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { apiFetch, setToken, UserProfile } from "@/lib/api";
import { PaysplitLogo } from "@/components/PaysplitLogo";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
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
      if (me.role === "ADMIN") {
        router.push("/admin");
      } else {
        router.push(me.kyc_status === "approved" ? "/dashboard" : "/kyc");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid email or password");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <header className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 sm:px-10">
        <Link href="/">
          <PaysplitLogo />
        </Link>
        <Link
          href="/admin/login"
          className="text-xs font-medium text-slate-500 hover:text-[#27A6FF]"
        >
          Admin Login →
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-[420px]">
          <div className="text-center">
            <h1 className="text-[28px] font-semibold tracking-tight text-slate-900">
              Welcome back!
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Please enter your details, to log in to your account
            </p>
          </div>

          {error && (
            <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-600">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-8 space-y-5">
            <div>
              <label className="block text-xs font-medium text-slate-700">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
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
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pr-11 pl-4 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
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

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 text-slate-500">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#27A6FF] focus:ring-[#27A6FF]"
                />
                Remember for 30 days
              </label>
              <Link href="/register" className="font-medium text-[#27A6FF] hover:underline">
                Forgot password
              </Link>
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

          <p className="mt-6 text-center text-xs text-slate-500">
            Don&apos;t have a Paysplit account yet?{" "}
            <Link href="/register" className="font-semibold text-[#27A6FF] hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
