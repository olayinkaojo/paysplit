"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { apiFetch, setToken } from "@/lib/api";
import { PaysplitLogo } from "@/components/PaysplitLogo";

interface RegisterResponse {
  access_token: string;
  sandbox_otp_hint?: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<"register" | "verify">("register");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [sandboxHint, setSandboxHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<RegisterResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          email,
          phone_number: phoneNumber || undefined,
          password,
        }),
      });
      setToken(res.access_token);
      if (res.sandbox_otp_hint) {
        setSandboxHint(res.sandbox_otp_hint);
        setOtpCode(res.sandbox_otp_hint);
      }
      setStep("verify");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ email, otp_code: otpCode }),
      });
      router.push("/kyc");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "OTP verification failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <header className="border-b border-slate-200/80 px-6 py-4 sm:px-10">
        <Link href="/">
          <PaysplitLogo />
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-[440px]">
          {step === "register" ? (
            <>
              <div className="text-center">
                <h1 className="text-[28px] font-semibold tracking-tight text-slate-900">
                  Create your account
                </h1>
                <p className="mt-1.5 text-sm text-slate-500">
                  Please enter your details to set up automated salary splitting
                </p>
              </div>

              {error && (
                <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-600">
                  {error}
                </div>
              )}

              <form onSubmit={handleRegister} className="mt-7 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">First name</label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Samuel"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Last name</label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Osie"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="samuel@creativelabs.io"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Phone Number (Optional)
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+234 803 000 1928"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Password</label>
                  <div className="relative mt-1.5">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-11 pl-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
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

                <div className="border-t border-slate-100 pt-4">
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center rounded-xl bg-[#27A6FF] px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1996F0] disabled:opacity-60"
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continue"}
                  </button>
                </div>
              </form>

              <p className="mt-6 text-center text-xs text-slate-500">
                Already have an account?{" "}
                <Link href="/login" className="font-semibold text-[#27A6FF] hover:underline">
                  Log in
                </Link>
              </p>
            </>
          ) : (
            <>
              <div className="text-center">
                <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">
                  Verify your email
                </h1>
                <p className="mt-1.5 text-sm text-slate-500">
                  Enter the 6-digit verification code sent to{" "}
                  <span className="font-medium text-slate-800">{email}</span>
                </p>
              </div>

              {sandboxHint && (
                <div className="mt-5 rounded-xl border border-[#27A6FF]/30 bg-[#F0F8FF] px-4 py-3 text-xs text-slate-700">
                  Sandbox OTP Hint:{" "}
                  <span className="font-mono font-bold text-[#0084E8]">{sandboxHint}</span>
                </div>
              )}

              {error && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-600">
                  {error}
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="mt-6 space-y-5">
                <div>
                  <label className="block text-xs font-medium text-slate-700">6-Digit Code</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-center font-mono text-lg tracking-widest text-slate-900 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center rounded-xl bg-[#27A6FF] px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1996F0] disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm & Continue"}
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
