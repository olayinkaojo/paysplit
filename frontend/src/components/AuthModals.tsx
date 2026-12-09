"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, Loader2, Star, X } from "lucide-react";
import { apiFetch, setToken, UserProfile } from "@/lib/api";
import { PaysplitLogo } from "@/components/PaysplitLogo";

export type AuthModalStep = "login" | "register" | "otp" | "welcome" | null;

interface AuthModalsProps {
  step: AuthModalStep;
  onChangeStep: (step: AuthModalStep) => void;
  onClose: () => void;
  onAuthSuccess?: () => void;
}

interface RegisterResponse {
  access_token: string;
  sandbox_otp_hint?: string;
}

export function AuthModals({
  step,
  onChangeStep,
  onClose,
  onAuthSuccess,
}: AuthModalsProps) {
  const router = useRouter();

  // Shared UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  // Register state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [regPassword, setRegPassword] = useState("");

  // OTP state (6 individual boxes matching Figma)
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [sandboxHint, setSandboxHint] = useState<string | null>(null);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    setError(null);
  }, [step]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && step) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [step, onClose]);

  if (!step) return null;

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      setToken(res.access_token);
      onAuthSuccess?.();
      const me = await apiFetch<UserProfile>("/me");
      onClose();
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

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<RegisterResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: regEmail.trim(),
          phone_number: phoneNumber.trim() || undefined,
          password: regPassword,
        }),
      });
      setToken(res.access_token);
      onAuthSuccess?.();
      if (res.sandbox_otp_hint) {
        setSandboxHint(res.sandbox_otp_hint);
        const chars = res.sandbox_otp_hint.slice(0, 6).split("");
        setOtpDigits([
          chars[0] || "",
          chars[1] || "",
          chars[2] || "",
          chars[3] || "",
          chars[4] || "",
          chars[5] || "",
        ]);
      } else {
        setOtpDigits(["", "", "", "", "", ""]);
      }
      onChangeStep("otp");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  function handleOtpChange(index: number, value: string) {
    const cleaned = value.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = "";
      setOtpDigits(next);
      return;
    }
    if (cleaned.length > 1) {
      const next = [...otpDigits];
      cleaned
        .slice(0, 6)
        .split("")
        .forEach((ch, idx) => {
          if (index + idx < 6) next[index + idx] = ch;
        });
      setOtpDigits(next);
      const focusIdx = Math.min(index + cleaned.length, 5);
      otpRefs.current[focusIdx]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[index] = cleaned;
    setOtpDigits(next);
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    const code = otpDigits.join("");
    if (code.length < 6) {
      setError("Please enter the full 6-digit verification code.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ email: regEmail.trim(), otp_code: code }),
      });
      onChangeStep("welcome");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid verification code");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 py-6 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* MODAL 1: WELCOME BACK (LOGIN) */}
      {step === "login" && (
        <div className="relative w-full max-w-[440px] rounded-3xl bg-white p-7 text-slate-900 shadow-2xl sm:p-8">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-6 right-6 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-col items-center text-center">
            <PaysplitLogo size={34} iconOnly color="#0B0F17" />
            <h2 className="mt-4 text-[22px] font-semibold tracking-tight text-slate-900">
              Welcome back!
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Please enter your details, to log in to your account
            </p>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600">
              {error}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Email</label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Enter your email"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Password</label>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-10 pl-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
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
                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#27A6FF] focus:ring-[#27A6FF]"
                />
                Remember for 30 days
              </label>
              <button
                type="button"
                onClick={() => onChangeStep("register")}
                className="font-medium text-[#27A6FF] hover:underline"
              >
                Forgot password
              </button>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center rounded-xl bg-[#27A6FF] px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1996F0] disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm"}
              </button>
            </div>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            Don&apos;t have an account?{" "}
            <button
              type="button"
              onClick={() => onChangeStep("register")}
              className="font-semibold text-[#27A6FF] underline-offset-2 hover:underline"
            >
              Create One
            </button>
          </p>
        </div>
      )}

      {/* MODAL 2: CREATE AN ACCOUNT (REGISTER) */}
      {step === "register" && (
        <div className="relative w-full max-w-[440px] rounded-3xl bg-white p-7 text-slate-900 shadow-2xl sm:p-8">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-6 right-6 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-col items-center text-center">
            <PaysplitLogo size={34} iconOnly color="#0B0F17" />
            <h2 className="mt-4 text-[22px] font-semibold tracking-tight text-slate-900">
              Create an account
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Enter your details to create your account
            </p>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600">
              {error}
            </div>
          )}

          <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">First Name</label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Enter first name"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Last Name</label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Enter last name"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Email</label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="Enter your email address"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Phone number <span className="text-slate-400">(Optional)</span>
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
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-10 pl-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center rounded-xl bg-[#27A6FF] px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1996F0] disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm"}
              </button>
            </div>
          </form>

          <p className="mt-4 text-center text-xs text-slate-500">
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => onChangeStep("login")}
              className="font-semibold text-[#27A6FF] underline-offset-2 hover:underline"
            >
              Sign in
            </button>
          </p>
        </div>
      )}

      {/* MODAL 3: PLEASE CHECK YOUR EMAIL (6-DIGIT OTP) */}
      {step === "otp" && (
        <div className="relative w-full max-w-[440px] rounded-3xl bg-white p-7 text-slate-900 shadow-2xl sm:p-8">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-6 right-6 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-col items-center text-center">
            <PaysplitLogo size={34} iconOnly color="#0B0F17" />
            <h2 className="mt-4 text-[21px] font-semibold tracking-tight text-slate-900">
              Please check your email
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              We&apos;ve sent a code to{" "}
              <span className="font-medium text-slate-700">{regEmail}</span>
            </p>
          </div>

          {sandboxHint && (
            <div className="mt-4 rounded-xl border border-[#27A6FF]/25 bg-[#F0F8FF] px-3.5 py-2 text-center text-xs text-slate-600">
              Sandbox verification code:{" "}
              <span className="font-mono font-semibold text-[#0084E8]">{sandboxHint}</span>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600">
              {error}
            </div>
          )}

          <form onSubmit={handleVerifyOtp} className="mt-6">
            <div className="flex items-center justify-center gap-2 sm:gap-2.5">
              {otpDigits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    otpRefs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={digit}
                  onChange={(e) => handleOtpChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                  className="h-12 w-11 rounded-xl border border-slate-200 bg-white text-center text-lg font-semibold text-slate-900 transition focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/20 sm:h-13 sm:w-12"
                />
              ))}
            </div>

            <p className="mt-4 text-center text-xs text-slate-500">
              Didn&apos;t get a code?{" "}
              <button
                type="button"
                onClick={() => {
                  if (sandboxHint) {
                    setOtpDigits(sandboxHint.slice(0, 6).split(""));
                  }
                }}
                className="font-medium text-slate-700 underline underline-offset-2 hover:text-[#27A6FF]"
              >
                Click to resend
              </button>
              .
            </p>

            <button
              type="submit"
              disabled={loading}
              className="mt-6 flex w-full items-center justify-center rounded-xl bg-[#27A6FF] px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1996F0] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify email"}
            </button>
          </form>
        </div>
      )}

      {/* MODAL 4: WELCOME TO PAYSPLIT ONBOARDING MODAL */}
      {step === "welcome" && (
        <div className="relative w-full max-w-[560px] overflow-hidden rounded-3xl bg-white p-7 text-slate-900 shadow-2xl sm:p-9">
          {/* Subtle sunburst ray backdrop */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-55"
            style={{
              background:
                "repeating-conic-gradient(from 0deg at 50% 38%, #F1F5F9 0deg 12deg, transparent 12deg 24deg)",
              maskImage: "radial-gradient(circle at 50% 38%, black 15%, transparent 72%)",
              WebkitMaskImage:
                "radial-gradient(circle at 50% 38%, black 15%, transparent 72%)",
            }}
          />

          <div className="relative flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-b from-[#06111F] via-[#0B5FA5] to-[#27A6FF] shadow-lg shadow-[#27A6FF]/25">
              <Check className="h-8 w-8 stroke-[3] text-white" />
            </div>

            <h2 className="mt-5 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              Welcome to PaySplit, {firstName || "there"}
            </h2>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-500">
              Your account and security credentials are confirmed. Let&apos;s personalise your
              profile and set up your salary partitions in under 3 minutes.
            </p>
          </div>

          <div className="relative mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                <Star className="h-3 w-3 fill-slate-400 text-slate-400" /> Step 1
              </span>
              <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
                Profile &amp; Identity Verification
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">Biometric liveness &amp; BVN</p>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                <Star className="h-3 w-3 fill-slate-400 text-slate-400" /> Step 2
              </span>
              <h3 className="mt-2.5 text-sm font-semibold text-slate-900">Setup Checklist</h3>
              <p className="mt-0.5 text-xs text-slate-500">Income, vaults &amp; rules</p>
            </div>
          </div>

          <div className="relative mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                router.push("/dashboard");
              }}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Go to Dashboard
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                router.push("/kyc");
              }}
              className="rounded-xl bg-[#27A6FF] px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1996F0]"
            >
              Continue to KYC
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
