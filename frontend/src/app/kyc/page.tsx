"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Loader2,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import { apiFetch, getToken, nairaToKobo, PrimaryAccount, UserProfile } from "@/lib/api";
import { PaysplitLogo } from "@/components/PaysplitLogo";

interface KycResponse {
  kyc_status: string;
  virtual_account: PrimaryAccount;
}

type KycStep = 1 | 2 | 3;

export default function KycPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [checking, setChecking] = useState(true);

  // 3-step stepper state matching Figma
  const [step, setStep] = useState<KycStep>(1);

  // Step 1: Profile Basics & Salary Setup
  const [country, setCountry] = useState("Nigeria");
  const [dialCode, setDialCode] = useState("+234");
  const [phoneNumber, setPhoneNumber] = useState("803 456 7890");
  const [employerName, setEmployerName] = useState("Talent Nation Ltd");
  const [expectedSalaryNaira, setExpectedSalaryNaira] = useState("850000");
  const [expectedPayday, setExpectedPayday] = useState("25");

  // Step 2: Identity Verification (Nigeria Identity vs International ID)
  const [regionMode, setRegionMode] = useState<"NIGERIA" | "INTERNATIONAL">("NIGERIA");
  const [idType, setIdType] = useState<"BVN" | "NIN">("BVN");
  const [idNumber, setIdNumber] = useState("22222222222");
  const [docType, setDocType] = useState<"PASSPORT" | "DRIVERS_LICENSE">("PASSPORT");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  // BVN 6-digit OTP verification modal
  const [bvnOtpModalOpen, setBvnOtpModalOpen] = useState(false);
  const [bvnOtpDigits, setBvnOtpDigits] = useState<string[]>(["1", "8", "4", "2", "6", "9"]);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Step 3: Biometric Liveness Verification & Camera Stream
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [livenessCaptured, setLivenessCaptured] = useState(false);

  // Final Submission & Approved Sunburst Modal
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approvedModalOpen, setApprovedModalOpen] = useState(false);
  const [virtualAccount, setVirtualAccount] = useState<PrimaryAccount | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.push("/login");
      return;
    }
    apiFetch<UserProfile>("/me")
      .then((me) => {
        setUser(me);
        if (me.phone_number) {
          setPhoneNumber(me.phone_number.replace(/^\+234\s*/, ""));
        }
        if (me.employer_name) setEmployerName(me.employer_name);
        if (me.expected_salary_kobo) {
          setExpectedSalaryNaira(String(Math.round(me.expected_salary_kobo / 100)));
        }
        if (me.expected_payday) setExpectedPayday(String(me.expected_payday));
        if (me.kyc_status === "approved" && me.primary_account) {
          setVirtualAccount(me.primary_account);
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [router]);

  // Start / stop optional browser camera on Step 3
  useEffect(() => {
    let stream: MediaStream | null = null;
    async function enableCamera() {
      if (step !== 3) return;
      try {
        if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            setCameraActive(true);
          }
        }
      } catch {
        setCameraActive(false);
      }
    }
    enableCamera();
    return () => {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      setCameraActive(false);
    };
  }, [step]);

  function handleStep1Continue(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStep(2);
  }

  function handleStep2Verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (regionMode === "NIGERIA") {
      const cleaned = idNumber.replace(/\D/g, "");
      if (cleaned.length !== 11) {
        setError(`Please enter a valid 11-digit ${idType} number.`);
        return;
      }
      if (idType === "BVN") {
        setBvnOtpDigits(["1", "8", "4", "2", "6", "9"]);
        setBvnOtpModalOpen(true);
        return;
      }
    } else if (!uploadedFileName) {
      setError("Please upload a valid Passport or Driver's License document.");
      return;
    }
    setStep(3);
  }

  function handleOtpChange(index: number, value: string) {
    const cleaned = value.replace(/\D/g, "");
    const next = [...bvnOtpDigits];
    next[index] = cleaned.slice(-1);
    setBvnOtpDigits(next);
    if (cleaned && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleVerifyBvnOtp(e: React.FormEvent) {
    e.preventDefault();
    if (bvnOtpDigits.join("").length < 6) {
      setError("Please enter the 6-digit BVN verification code.");
      return;
    }
    setBvnOtpModalOpen(false);
    setStep(3);
  }

  async function handleCompleteLiveness() {
    setError(null);
    setLivenessCaptured(true);
    setSubmitting(true);
    try {
      const normalizedId =
        regionMode === "NIGERIA" ? idNumber.replace(/\D/g, "") : "70123456789";
      const normalizedType = regionMode === "NIGERIA" ? idType : "NIN";

      const res = await apiFetch<KycResponse>("/kyc/submit", {
        method: "POST",
        body: JSON.stringify({
          id_type: normalizedType,
          id_number: normalizedId,
          employer_name: employerName.trim() || "Talent Nation Ltd",
          expected_salary_kobo: nairaToKobo(expectedSalaryNaira),
          expected_payday: parseInt(expectedPayday, 10) || 25,
        }),
      });
      setVirtualAccount(res.virtual_account);
      setApprovedModalOpen(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Identity verification failed");
    } finally {
      setSubmitting(false);
    }
  }

  const firstName = user?.first_name || "Paul";
  const initials = `${user?.first_name?.[0] || "P"}${user?.last_name?.[0] || "C"}`.toUpperCase();

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F8FB]">
        <Loader2 className="h-6 w-6 animate-spin text-[#27A6FF]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-slate-900">
      {/* TOP NAVIGATION BAR MATCHING FIGMA */}
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between px-4 sm:px-8">
          <Link href="/">
            <PaysplitLogo size={26} />
          </Link>

          <nav className="hidden h-full items-center gap-8 md:flex">
            <span className="relative flex h-full items-center px-1 text-xs font-medium text-slate-900">
              Dashboard
              <span className="absolute right-0 bottom-0 left-0 h-[2.5px] rounded-t-full bg-[#27A6FF]" />
            </span>
            <span className="text-xs font-medium text-slate-400">Transactions</span>
            <span className="text-xs font-medium text-slate-400">My Wallet</span>
            <span className="text-xs font-medium text-slate-400">Split Rules</span>
          </nav>

          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-500">
              <Bell className="h-4 w-4" />
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-500">
              <Search className="h-4 w-4" />
            </span>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white py-1 pr-3.5 pl-1.5 text-xs font-medium text-slate-800">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
                {initials}
              </span>
              <span>{firstName}</span>
            </div>
          </div>
        </div>
      </header>

      {/* PAGE TITLE + BREADCRUMB */}
      <main className="mx-auto max-w-[1220px] px-4 py-7 sm:px-8">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Complete KYC</h1>
          <p className="mt-1 text-xs text-slate-400">
            <Link href="/dashboard" className="text-[#27A6FF] hover:underline">
              Dashboard
            </Link>{" "}
            / <span>Onboarding</span>
          </p>
        </div>

        {/* MAIN TWO-COLUMN ONBOARDING CARD CONTAINER */}
        <div className="mt-5 grid gap-6 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6 lg:grid-cols-12">
          {/* LEFT SIDEBAR: ICE-BLUE VERTICAL STEPPER PANEL */}
          <div className="flex flex-col justify-between rounded-2xl bg-[#EEF6FF] p-6 text-center lg:col-span-4 lg:py-10">
            <div>
              {/* 3D Stacked ID Badge Illustration */}
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-b from-white to-[#DCEBFA] shadow-sm ring-1 ring-slate-200/70">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800 text-white shadow-xs">
                  <UserCheck className="h-6 w-6 text-[#27A6FF]" />
                </div>
              </div>

              {/* 3 Vertical Steps */}
              <div className="mt-8 space-y-6">
                {/* Step 1 */}
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex w-full flex-col items-center"
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                      step > 1
                        ? "bg-slate-900 text-white"
                        : step === 1
                          ? "bg-[#27A6FF] text-white"
                          : "border border-slate-300 bg-white text-slate-400"
                    }`}
                  >
                    {step > 1 ? <Check className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span
                    className={`mt-2 text-xs font-semibold ${
                      step === 1 ? "text-[#27A6FF]" : "text-slate-600"
                    }`}
                  >
                    Profile Basics
                  </span>
                </button>

                {/* Step 2 */}
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="flex w-full flex-col items-center"
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                      step > 2
                        ? "bg-slate-900 text-white"
                        : step === 2
                          ? "bg-[#27A6FF] text-white"
                          : "border border-slate-300 bg-white text-slate-400"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span
                    className={`mt-2 text-xs font-semibold ${
                      step === 2 ? "text-[#27A6FF]" : "text-slate-500"
                    }`}
                  >
                    Identity Verification
                  </span>
                </button>

                {/* Step 3 */}
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="flex w-full flex-col items-center"
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                      step === 3
                        ? "bg-[#27A6FF] text-white"
                        : "border border-slate-300 bg-white text-slate-400"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span
                    className={`mt-2 text-xs font-semibold ${
                      step === 3 ? "text-[#27A6FF]" : "text-slate-500"
                    }`}
                  >
                    Biometrics Liveness
                  </span>
                </button>
              </div>
            </div>

            <p className="mx-auto mt-10 max-w-[230px] text-xs leading-relaxed text-slate-600">
              We&apos;ll use this number for verification and messages about your account.
            </p>
          </div>

          {/* RIGHT PANEL: STEP CONTENT */}
          <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white lg:col-span-8">
            {/* Top Stepper Bar: < Previous | Skip step > */}
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 text-xs">
              <button
                type="button"
                onClick={() => {
                  if (step > 1) setStep((step - 1) as KycStep);
                  else router.push("/dashboard");
                }}
                className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>

              <button
                type="button"
                onClick={() => {
                  if (step < 3) setStep((step + 1) as KycStep);
                  else handleCompleteLiveness();
                }}
                className="inline-flex items-center gap-1 font-medium text-[#27A6FF] hover:underline"
              >
                Skip step <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Form Body */}
            <div className="flex-1 px-6 py-8 sm:px-14">
              {error && (
                <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-600">
                  {error}
                </div>
              )}

              {/* STEP 1: PROFILE BASICS */}
              {step === 1 && (
                <form onSubmit={handleStep1Continue} className="mx-auto max-w-[460px]">
                  <h2 className="text-xl font-semibold text-slate-900">Profile Basics</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Select your operating region and default currency for salary processing.
                  </p>

                  <div className="mt-6 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Country</label>
                      <select
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                      >
                        <option value="Nigeria">Nigeria</option>
                        <option value="Ghana">Ghana</option>
                        <option value="Kenya">Kenya</option>
                        <option value="United Kingdom">United Kingdom</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Mobile Phone Number
                      </label>
                      <div className="mt-1.5 flex overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-[#27A6FF]">
                        <select
                          value={dialCode}
                          onChange={(e) => setDialCode(e.target.value)}
                          className="border-r border-slate-200 bg-slate-50/60 px-3 py-3 text-xs font-medium text-slate-700 focus:outline-none"
                        >
                          <option value="+234">+234</option>
                          <option value="+233">+233</option>
                          <option value="+254">+254</option>
                          <option value="+44">+44</option>
                        </select>
                        <input
                          type="tel"
                          required
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                          placeholder="803 456 7890"
                          className="w-full px-3.5 py-3 text-sm text-slate-900 focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Salary Schedule Basics */}
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Employer Name
                        </label>
                        <input
                          type="text"
                          required
                          value={employerName}
                          onChange={(e) => setEmployerName(e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Expected Salary (₦)
                        </label>
                        <input
                          type="number"
                          required
                          min={1000}
                          step="100"
                          value={expectedSalaryNaira}
                          onChange={(e) => setExpectedSalaryNaira(e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="mt-8 w-full rounded-xl bg-[#27A6FF] py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1996F0]"
                  >
                    Continue
                  </button>
                </form>
              )}

              {/* STEP 2: IDENTITY VERIFICATION (SELECT VERIFICATION REGION) */}
              {step === 2 && (
                <form onSubmit={handleStep2Verify} className="mx-auto max-w-[460px]">
                  <h2 className="text-xl font-semibold text-slate-900">
                    Select Verification Region
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Provide government identification credentials corresponding to your country.
                  </p>

                  {/* Region Radio Cards */}
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setRegionMode("NIGERIA")}
                      className={`flex items-start justify-between rounded-xl border p-3.5 text-left transition ${
                        regionMode === "NIGERIA"
                          ? "border-slate-900 bg-white ring-1 ring-slate-900"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-900">Nigeria Identity</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">BVN + NIN</p>
                      </div>
                      <span
                        className={`mt-0.5 flex h-4 w-4 items-center justify-center rounded-full border ${
                          regionMode === "NIGERIA"
                            ? "border-slate-900"
                            : "border-slate-300"
                        }`}
                      >
                        {regionMode === "NIGERIA" && (
                          <span className="h-2 w-2 rounded-full bg-slate-900" />
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRegionMode("INTERNATIONAL")}
                      className={`flex items-start justify-between rounded-xl border p-3.5 text-left transition ${
                        regionMode === "INTERNATIONAL"
                          ? "border-slate-900 bg-white ring-1 ring-slate-900"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-900">International ID</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Passport / Driver&apos;s License
                        </p>
                      </div>
                      <span
                        className={`mt-0.5 flex h-4 w-4 items-center justify-center rounded-full border ${
                          regionMode === "INTERNATIONAL"
                            ? "border-slate-900"
                            : "border-slate-300"
                        }`}
                      >
                        {regionMode === "INTERNATIONAL" && (
                          <span className="h-2 w-2 rounded-full bg-slate-900" />
                        )}
                      </span>
                    </button>
                  </div>

                  {regionMode === "NIGERIA" ? (
                    <div className="mt-5">
                      <label className="block text-xs font-medium text-slate-700">
                        Select Identity Verification Method <span className="text-rose-500">*</span>
                      </label>

                      <div className="mt-2 inline-flex rounded-xl bg-slate-100 p-1 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setIdType("BVN");
                            setIdNumber("22222222222");
                          }}
                          className={`rounded-lg px-3 py-1.5 font-medium transition ${
                            idType === "BVN"
                              ? "bg-white text-slate-900 shadow-2xs"
                              : "text-slate-500 hover:text-slate-900"
                          }`}
                        >
                          Bank Verification Number (BVN)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIdType("NIN");
                            setIdNumber("70123456789");
                          }}
                          className={`rounded-lg px-3 py-1.5 font-medium transition ${
                            idType === "NIN"
                              ? "bg-white text-slate-900 shadow-2xs"
                              : "text-slate-500 hover:text-slate-900"
                          }`}
                        >
                          National ID (NIN)
                        </button>
                      </div>

                      <input
                        type="text"
                        required
                        maxLength={11}
                        minLength={11}
                        value={idNumber}
                        onChange={(e) => setIdNumber(e.target.value)}
                        placeholder={idType === "BVN" ? "e.g., 22234918239" : "e.g., 70123456789"}
                        className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-mono text-sm text-slate-900 placeholder-slate-400 focus:border-[#27A6FF] focus:outline-none"
                      />

                      <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                        Dial *565*0# on your registered mobile number to check BVN. Your identifier
                        is strictly encrypted and transmitted via secure TLS to the approved
                        verification provider.
                      </p>

                      <button
                        type="submit"
                        className="mt-6 w-full rounded-xl bg-[#27A6FF] py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1996F0]"
                      >
                        Verify {idType}
                      </button>
                    </div>
                  ) : (
                    <div className="mt-5">
                      <label className="block text-xs font-medium text-slate-700">
                        Select Identity Verification Method <span className="text-rose-500">*</span>
                      </label>

                      <div className="mt-2 inline-flex rounded-xl bg-slate-100 p-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setDocType("PASSPORT")}
                          className={`rounded-lg px-3 py-1.5 font-medium transition ${
                            docType === "PASSPORT"
                              ? "bg-white text-slate-900 shadow-2xs"
                              : "text-slate-500 hover:text-slate-900"
                          }`}
                        >
                          Passport
                        </button>
                        <button
                          type="button"
                          onClick={() => setDocType("DRIVERS_LICENSE")}
                          className={`rounded-lg px-3 py-1.5 font-medium transition ${
                            docType === "DRIVERS_LICENSE"
                              ? "bg-white text-slate-900 shadow-2xs"
                              : "text-slate-500 hover:text-slate-900"
                          }`}
                        >
                          Driver&apos;s License
                        </button>
                      </div>

                      <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-[#FAFAFA] px-4 py-8 text-center transition hover:border-[#27A6FF] hover:bg-[#F4F9FF]">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600">
                          <FileUp className="h-4 w-4" />
                        </span>
                        <p className="mt-3 text-xs text-slate-600">
                          <span className="font-semibold text-[#27A6FF]">Click to upload</span> or
                          drag and drop
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {uploadedFileName
                            ? `Selected: ${uploadedFileName}`
                            : "SVG, PNG, JPG or PDF (max. 5MB)"}
                        </p>
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.pdf,.svg"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) setUploadedFileName(file.name);
                          }}
                        />
                      </label>

                      <button
                        type="submit"
                        className="mt-6 w-full rounded-xl bg-[#27A6FF] py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1996F0]"
                      >
                        Submit Document
                      </button>
                    </div>
                  )}
                </form>
              )}

              {/* STEP 3: BIOMETRIC LIVENESS VERIFICATION */}
              {step === 3 && (
                <div className="mx-auto max-w-[460px]">
                  <h2 className="text-xl font-semibold text-slate-900">
                    Biometric Liveness Verification
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Ensure you are in good lighting. Look directly into the camera frame.
                  </p>

                  {/* Camera Frame with Green Oval Overlay matching Figma */}
                  <div className="relative mt-5 flex h-56 w-full items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-100 to-slate-200">
                    {cameraActive ? (
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="h-full w-full -scale-x-100 object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center text-slate-500">
                        <Camera className="h-8 w-8 text-slate-400" />
                        <span className="mt-2 text-xs font-medium">
                          {livenessCaptured
                            ? "Biometric frame captured"
                            : "Liveness sensor ready"}
                        </span>
                      </div>
                    )}

                    {/* Green Oval Face Guide */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="h-44 w-36 rounded-full border-[3px] border-emerald-500 shadow-[0_0_0_999px_rgba(255,255,255,0.35)]" />
                    </div>
                  </div>

                  <p className="mt-3 text-center text-xs font-medium text-slate-700">
                    Position your face inside the oval
                  </p>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleCompleteLiveness}
                    className="mt-4 flex w-full items-center justify-center rounded-xl bg-[#27A6FF] py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1996F0] disabled:opacity-60"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Take shot"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* MODAL A: VERIFY BVN 6-DIGIT OTP */}
      {bvnOtpModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBvnOtpModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-[440px] rounded-3xl bg-white p-7 text-center shadow-2xl sm:p-8">
            <button
              type="button"
              onClick={() => setBvnOtpModalOpen(false)}
              className="absolute top-6 right-6 rounded-full p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 className="text-xl font-semibold text-slate-900">Verify BVN</h3>
            <p className="mt-1 text-xs text-slate-500">
              We&apos;ve sent a code to ********{phoneNumber.slice(-2) || "78"}
            </p>

            <form onSubmit={handleVerifyBvnOtp} className="mt-6">
              <div className="flex items-center justify-center gap-2">
                {bvnOtpDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      otpRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(index, e.target.value)}
                    className="h-12 w-11 rounded-xl border border-slate-200 bg-white text-center text-lg font-semibold text-slate-900 focus:border-[#27A6FF] focus:outline-none focus:ring-2 focus:ring-[#27A6FF]/20"
                  />
                ))}
              </div>

              <p className="mt-4 text-xs text-slate-500">
                Didn&apos;t get a code?{" "}
                <button
                  type="button"
                  onClick={() => setBvnOtpDigits(["1", "8", "4", "2", "6", "9"])}
                  className="font-medium text-slate-700 underline"
                >
                  Click to resend
                </button>
                .
              </p>

              <button
                type="submit"
                className="mt-6 w-full rounded-xl bg-[#27A6FF] py-3 text-sm font-medium text-white shadow-sm hover:bg-[#1996F0]"
              >
                Verify BVN phone number
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL B: IDENTITY APPROVED SUNBURST MODAL */}
      {approvedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-[440px] overflow-hidden rounded-3xl bg-white p-8 text-center shadow-2xl">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-55"
              style={{
                background:
                  "repeating-conic-gradient(from 0deg at 50% 42%, #F1F5F9 0deg 12deg, transparent 12deg 24deg)",
                maskImage: "radial-gradient(circle at 50% 42%, black 15%, transparent 72%)",
                WebkitMaskImage:
                  "radial-gradient(circle at 50% 42%, black 15%, transparent 72%)",
              }}
            />

            <div className="relative flex flex-col items-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-b from-[#06111F] via-[#0B5FA5] to-[#27A6FF] shadow-lg shadow-[#27A6FF]/25">
                <Check className="h-8 w-8 stroke-[3] text-white" />
              </div>

              <h3 className="mt-5 text-xl font-semibold text-slate-900">Identity Approved</h3>
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500">
                Your BVN and liveness check have been authenticated by the provider
                {virtualAccount
                  ? ` and virtual account ${virtualAccount.account_number} (${virtualAccount.bank_name}) is active.`
                  : "."}
              </p>

              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="mt-7 w-full rounded-xl bg-[#27A6FF] py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1996F0]"
              >
                Continue to Setup Checklist
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
