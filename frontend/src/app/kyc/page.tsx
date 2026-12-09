"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Check, CheckCircle2, Copy, Loader2 } from "lucide-react";
import { apiFetch, getToken, nairaToKobo, PrimaryAccount, UserProfile } from "@/lib/api";
import { PaysplitLogo } from "@/components/PaysplitLogo";

interface KycResponse {
  kyc_status: string;
  virtual_account: PrimaryAccount;
}

export default function KycPage() {
  const router = useRouter();
  const [idType, setIdType] = useState<"NIN" | "BVN">("NIN");
  const [idNumber, setIdNumber] = useState("70123456789");
  const [employerName, setEmployerName] = useState("Talent Nation Ltd");
  const [expectedSalaryNaira, setExpectedSalaryNaira] = useState("850000");
  const [expectedPayday, setExpectedPayday] = useState("25");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [virtualAccount, setVirtualAccount] = useState<PrimaryAccount | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.push("/login");
      return;
    }
    apiFetch<UserProfile>("/me")
      .then((me) => {
        if (me.kyc_status === "approved" && me.primary_account) {
          setVirtualAccount(me.primary_account);
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<KycResponse>("/kyc/submit", {
        method: "POST",
        body: JSON.stringify({
          id_type: idType,
          id_number: idNumber.trim(),
          employer_name: employerName.trim() || "Employer",
          expected_salary_kobo: nairaToKobo(expectedSalaryNaira),
          expected_payday: parseInt(expectedPayday, 10) || 25,
        }),
      });
      setVirtualAccount(res.virtual_account);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "KYC verification failed");
    } finally {
      setLoading(false);
    }
  }

  function copyAccountNumber() {
    if (!virtualAccount) return;
    navigator.clipboard.writeText(virtualAccount.account_number);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <Loader2 className="h-6 w-6 animate-spin text-[#27A6FF]" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <header className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 sm:px-10">
        <Link href="/">
          <PaysplitLogo />
        </Link>
        <span className="rounded-full bg-[#F0F8FF] px-3.5 py-1 text-xs font-medium text-[#0084E8]">
          Step 2 of 2 • Identity & Salary Setup
        </span>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-[480px] rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          {virtualAccount ? (
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" /> KYC Approved
              </div>
              <h1 className="mt-4 text-2xl font-semibold text-slate-900">
                Your Virtual Salary Account is Ready
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                Share this account number with your employer or payroll team. Incoming transfers automatically trigger your split rules.
              </p>

              <div className="mt-6 rounded-2xl border border-slate-200 bg-[#F2F8FF] p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-slate-500">Account Number:</p>
                    <p className="mt-1 font-mono text-3xl font-bold tracking-tight text-slate-900">
                      {virtualAccount.account_number}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={copyAccountNumber}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200/80 pt-3.5 text-xs">
                  <div>
                    <p className="text-slate-500">Account Name:</p>
                    <p className="mt-0.5 font-medium text-slate-900">
                      {virtualAccount.account_name}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Bank Name:</p>
                    <p className="mt-0.5 font-medium text-slate-900">
                      {virtualAccount.bank_name}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#27A6FF] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#1996F0]"
              >
                Open Paysplit Dashboard <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-semibold text-slate-900">
                Complete Identity Verification
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                Verify your NIN or BVN to issue your dedicated NGN virtual salary account.
              </p>

              {error && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-600">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">ID Type</label>
                    <select
                      value={idType}
                      onChange={(e) => setIdType(e.target.value as "NIN" | "BVN")}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    >
                      <option value="NIN">NIN</option>
                      <option value="BVN">BVN</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      11-Digit {idType}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={11}
                      minLength={11}
                      value={idNumber}
                      onChange={(e) => setIdNumber(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-slate-400">
                  Sandbox NIN: <span className="font-mono text-slate-600">70123456789</span> • BVN:{" "}
                  <span className="font-mono text-slate-600">22222222222</span>
                </p>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Employer Name</label>
                  <input
                    type="text"
                    required
                    value={employerName}
                    onChange={(e) => setEmployerName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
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

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Expected Payday (1–31)
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={31}
                      value={expectedPayday}
                      onChange={(e) => setExpectedPayday(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center rounded-xl bg-[#27A6FF] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#1996F0] disabled:opacity-60"
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm & Verify"}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
