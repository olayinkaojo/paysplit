"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ShieldCheck, Split, Wallet } from "lucide-react";
import { getToken } from "@/lib/api";
import { PaysplitLogo } from "@/components/PaysplitLogo";

export default function HomePage() {
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    setHasToken(Boolean(getToken()));
  }, []);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <PaysplitLogo />
          <div className="flex items-center gap-3">
            {hasToken ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#27A6FF] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#1996F0]"
              >
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 transition hover:text-slate-900"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#27A6FF] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#1996F0]"
                >
                  Get Started <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-20">
        <div className="max-w-2xl">
          <span className="inline-flex items-center rounded-full bg-[#F0F8FF] px-3.5 py-1 text-xs font-medium text-[#0084E8]">
            Automated Salary Routing • Double-Entry Ledger
          </span>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
            Every payday, routed automatically before you spend a naira.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-500 sm:text-lg">
            Receive your salary into a dedicated virtual account and automatically split rent, savings vaults, and family allowances by exact priority rules.
          </p>
          <div className="mt-8 flex flex-wrap gap-3.5">
            <Link
              href={hasToken ? "/dashboard" : "/register"}
              className="inline-flex items-center gap-2 rounded-xl bg-[#27A6FF] px-6 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1996F0]"
            >
              {hasToken ? "Go to Overview" : "Create Salary Account"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Sign In
            </Link>
          </div>
        </div>

        <div className="mt-20 grid gap-6 sm:grid-cols-3">
          <div className="rounded-2xl bg-[#F0F8FF]/80 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#27A6FF] shadow-xs">
              <Split className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">Priority Split Rules</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Combine fixed Naira allocations and percentage basis-point rules executed in deterministic priority order.
            </p>
          </div>

          <div className="rounded-2xl bg-[#F0F8FF]/80 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#27A6FF] shadow-xs">
              <Wallet className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">Purpose Vaults & Payouts</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Ring-fence rent and emergency funds in internal wallets while sending external bank allowances automatically.
            </p>
          </div>

          <div className="rounded-2xl bg-[#F0F8FF]/80 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#27A6FF] shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">Kobo-Exact Double Entry</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Every debit and credit is balanced to the kobo with idempotency protection so money is never lost or duplicated.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
