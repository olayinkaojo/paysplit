"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ShieldCheck, Split, Wallet } from "lucide-react";
import { getToken } from "@/lib/api";
import { PaysplitLogo } from "@/components/PaysplitLogo";
import { AuthModals, AuthModalStep } from "@/components/AuthModals";

export default function HomePage() {
  const [hasToken, setHasToken] = useState(false);
  const [authStep, setAuthStep] = useState<AuthModalStep>(null);

  useEffect(() => {
    setHasToken(Boolean(getToken()));
  }, []);

  return (
    <div className="min-h-screen bg-[#05070B] text-white selection:bg-[#27A6FF] selection:text-white">
      {/* DARK BLUE GRADIENT HERO SECTION MATCHING FIGMA */}
      <div className="relative overflow-hidden bg-[radial-gradient(ellipse_70%_70%_at_72%_42%,rgba(22,118,196,0.34),rgba(7,19,34,0.92)_58%,#04060A_100%)]">
        {/* TOP NAVIGATION */}
        <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
          <Link href="/">
            <PaysplitLogo variant="dark" size={28} />
          </Link>

          <nav className="hidden items-center gap-9 text-sm text-slate-300 md:flex">
            <a href="#features" className="transition hover:text-white">
              About PaySplit
            </a>
            <a href="#features" className="transition hover:text-white">
              Blog
            </a>
            <Link href="/admin/login" className="transition hover:text-white">
              Contact
            </Link>
          </nav>

          <div className="flex items-center gap-4">
            {hasToken ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#27A6FF] px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-[#27A6FF]/25 transition hover:bg-[#1996F0]"
              >
                Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setAuthStep("login")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-200 transition hover:text-white"
                >
                  Login <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setAuthStep("register")}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#27A6FF] px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-[#27A6FF]/25 transition hover:bg-[#1996F0]"
                >
                  Get Started <ArrowRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </header>

        {/* HERO SPLIT LAYOUT: LEFT COPY + RIGHT FIGMA MACBOOK RENDER */}
        <section className="relative mx-auto grid max-w-7xl items-center gap-8 px-6 pt-8 pb-0 lg:min-h-[620px] lg:grid-cols-12 lg:px-10">
          {/* LEFT COLUMN */}
          <div className="relative z-20 pb-12 lg:col-span-5 lg:pb-24">
            <h1 className="text-4xl leading-[1.1] font-semibold tracking-tight text-white sm:text-5xl lg:text-[54px]">
              We automate salary partitions that ignite financial clarity.
            </h1>

            {/* App Store & Google Play Store Badges */}
            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => setAuthStep(hasToken ? null : "register")}
                className="inline-flex items-center gap-3 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-left transition hover:border-white/30 hover:bg-white/[0.1]"
              >
                <svg className="h-6 w-6 fill-white" viewBox="0 0 24 24">
                  <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.96 6.32c.67-.81 1.12-1.94 1-3.07-.96.04-2.13.64-2.82 1.45-.61.7-.115 1.85-1.01 2.96 1.07.08 2.16-.53 2.83-1.34" />
                </svg>
                <div>
                  <div className="text-[10px] leading-none text-slate-400">Download on the</div>
                  <div className="mt-0.5 text-sm font-semibold text-white">App Store</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setAuthStep(hasToken ? null : "register")}
                className="inline-flex items-center gap-3 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-left transition hover:border-white/30 hover:bg-white/[0.1]"
              >
                <svg className="h-5 w-5 fill-white" viewBox="0 0 24 24">
                  <path d="M3 20.5v-17c0-.83.94-1.3 1.6-.8l14 8.5c.6.37.6 1.23 0 1.6l-14 8.5c-.66.5-1.6.03-1.6-.8z" />
                </svg>
                <div>
                  <div className="text-[10px] leading-none text-slate-400">Download on the</div>
                  <div className="mt-0.5 text-sm font-semibold text-white">Google play</div>
                </div>
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN: ACTUAL FIGMA MACBOOK RENDER BLENDED ON DARK BLUE GRADIENT */}
          <div className="relative z-10 flex items-end justify-end self-end lg:col-span-7">
            <img
              src="/hero-macbook.png"
              alt="PaySplit automated salary partitioning dashboard on MacBook Pro"
              className="w-full max-w-[820px] object-contain object-bottom select-none mix-blend-lighten lg:-mr-10 lg:scale-[1.08] lg:origin-bottom-right"
            />
          </div>
        </section>
      </div>

      {/* CORE CAPABILITIES SECTION */}
      <section id="features" className="mx-auto max-w-7xl px-6 py-20 lg:px-10">
        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#27A6FF]/15 text-[#27A6FF]">
              <Split className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-white">Priority Split Rules</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Combine fixed Naira allocations and percentage basis-point rules executed in
              deterministic priority order.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#27A6FF]/15 text-[#27A6FF]">
              <Wallet className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-white">
              Purpose Vaults &amp; Payouts
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Ring-fence rent and emergency funds in internal wallets while sending external bank
              allowances automatically.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#27A6FF]/15 text-[#27A6FF]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-white">Kobo-Exact Double Entry</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Every debit and credit is balanced to the kobo with idempotency protection so money is
              never lost or duplicated.
            </p>
          </div>
        </div>
      </section>

      {/* FIGMA MODAL FLOW (LOGIN -> REGISTER -> 6-DIGIT OTP -> WELCOME ONBOARDING) */}
      <AuthModals
        step={authStep}
        onChangeStep={setAuthStep}
        onClose={() => setAuthStep(null)}
        onAuthSuccess={() => setHasToken(true)}
      />
    </div>
  );
}
