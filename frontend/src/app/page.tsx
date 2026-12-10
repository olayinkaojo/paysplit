"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bell,
  ChevronRight,
  Download,
  Plus,
  Search,
  ShieldCheck,
  Split,
  Wallet,
} from "lucide-react";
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
    <div className="min-h-screen bg-[#06080D] text-white selection:bg-[#27A6FF] selection:text-white">
      {/* DARK HERO SECTION MATCHING FIGMA */}
      <div className="relative overflow-hidden bg-[radial-gradient(ellipse_75%_65%_at_72%_38%,rgba(39,166,255,0.22),rgba(6,8,13,0.97)_66%,#05070B_100%)]">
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

        {/* HERO SPLIT LAYOUT: LEFT COPY + LOW-ANGLE FOREGROUND MACBOOK */}
        <section className="relative mx-auto grid max-w-7xl items-center gap-10 px-6 pt-10 pb-0 lg:min-h-[630px] lg:grid-cols-12 lg:px-10 lg:pt-8">
          {/* LEFT COLUMN */}
          <div className="z-10 pb-12 lg:col-span-5 lg:pb-24">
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

          {/* RIGHT COLUMN: LOW-ANGLE SPACE BLACK MACBOOK PRO SHOWCASE */}
          <div className="relative z-10 self-end lg:col-span-7 lg:translate-x-6 lg:translate-y-6">
            <div className="mx-auto max-w-[740px] [perspective:1600px]">
              {/* Angled 3D Lid + Chassis Group */}
              <div className="origin-bottom-right transition-transform duration-500 lg:[transform:rotateY(-18deg)_rotateX(11deg)_rotateZ(-2.5deg)]">
                {/* Space Black Aluminum Display Lid */}
                <div className="relative overflow-hidden rounded-t-[22px] border-t-[2px] border-r-[2px] border-l-[3px] border-white/25 bg-[#0A0D12] p-[8px] pb-[6px] shadow-[-28px_24px_80px_rgba(0,0,0,0.85),0_0_90px_rgba(39,166,255,0.18)]">
                  {/* MacBook Display Notch */}
                  <div className="pointer-events-none absolute top-[7px] left-1/2 z-30 flex h-[15px] w-[88px] -translate-x-1/2 items-center justify-center rounded-b-lg bg-[#0A0D12]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#1C2636] ring-1 ring-white/10" />
                  </div>

                  {/* Subtle Diagonal Glass Reflection */}
                  <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-tr from-transparent via-white/[0.03] to-white/[0.08]" />

                  {/* Inner Screen Viewport */}
                  <div className="overflow-hidden rounded-t-[13px] bg-[#F5F7FA] text-slate-900">
                    {/* Top App Navbar */}
                    <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-4 py-2 text-[10px]">
                      <PaysplitLogo size={16} />
                      <div className="hidden items-center gap-4 text-slate-500 sm:flex">
                        <span className="border-b-2 border-[#27A6FF] pb-0.5 font-semibold text-slate-900">
                          Dashboard
                        </span>
                        <span>Transactions</span>
                        <span>My Vaults</span>
                        <span>Split Rules</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-500">
                        <Search className="h-3 w-3" />
                        <Bell className="h-3 w-3" />
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-1.5 py-0.5 text-[9px] font-medium text-slate-700">
                          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-slate-900 text-[7px] text-white">
                            P
                          </span>
                          Paul
                        </span>
                      </div>
                    </div>

                    {/* Dark Obsidian Hero inside Screen */}
                    <div className="bg-[radial-gradient(ellipse_65%_120%_at_55%_25%,#0D3559_0%,#07111E_55%,#05070B_100%)] px-4 pt-3.5 pb-10 text-white">
                      <div className="grid items-center gap-3 sm:grid-cols-12">
                        <div className="sm:col-span-4">
                          <div className="text-[13px] font-semibold tracking-tight">
                            Good Afternoon, Paul!
                          </div>
                          <div className="mt-0.5 text-[9px] text-slate-400">
                            Saturday, December 25th, 2026
                          </div>
                        </div>

                        {/* Translucent Notification Card */}
                        <div className="rounded-xl border border-white/10 bg-white/[0.07] p-2.5 sm:col-span-5">
                          <div className="flex items-center justify-between text-[8px]">
                            <span className="inline-flex items-center gap-1 text-slate-300">
                              <Bell className="h-2.5 w-2.5 text-[#27A6FF]" /> Notification
                            </span>
                            <span className="inline-flex items-center text-[#27A6FF]">
                              View <ChevronRight className="h-2.5 w-2.5" />
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[8.5px] leading-snug text-slate-200">
                            Split ₦47,500 to Emergency wallet account automatically on payday.
                          </p>
                        </div>

                        {/* Right Action Buttons */}
                        <div className="flex items-center justify-end gap-1.5 sm:col-span-3">
                          <span className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[8.5px]">
                            Export <Download className="h-2.5 w-2.5" />
                          </span>
                          <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#27A6FF] px-2 py-1 text-[8.5px] font-medium text-white">
                            <Plus className="h-2.5 w-2.5" /> Create Wallet
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Overlapping KPI Cards */}
                    <div className="-mt-6 px-4 pb-3">
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div className="rounded-xl border border-slate-200/80 bg-white p-2.5 shadow-2xs">
                          <div className="text-[8.5px] text-slate-400">Unallocated Balance</div>
                          <div className="mt-1 text-sm font-bold text-slate-900">₦850,000</div>
                          <div className="mt-1 truncate text-[8px] text-slate-400">
                            Direct deposit via Access Bank PLC{" "}
                            <span className="text-[#27A6FF]">Configure</span>
                          </div>
                        </div>

                        <div className="rounded-xl border border-slate-200/80 bg-[#F4F9FF] p-2.5 shadow-2xs">
                          <div className="flex items-center justify-between text-[8.5px] text-slate-500">
                            <span>Split Allocation</span>
                            <ChevronRight className="h-2.5 w-2.5" />
                          </div>
                          <div className="mt-1 text-sm font-bold text-slate-900">₦612,500</div>
                          <div className="mt-1 flex items-center justify-between text-[8px]">
                            <span className="text-slate-400">6 Split running</span>
                            <span className="font-medium text-emerald-600">↑ 72% of salary</span>
                          </div>
                        </div>

                        <div className="rounded-xl border border-slate-200/80 bg-[#F4F9FF] p-2.5 shadow-2xs">
                          <div className="flex items-center justify-between text-[8.5px] text-slate-500">
                            <span>Total in Vaults</span>
                            <ChevronRight className="h-2.5 w-2.5" />
                          </div>
                          <div className="mt-1 text-sm font-bold text-slate-900">₦1,610,000</div>
                          <div className="mt-1 flex items-center justify-between text-[8px] text-slate-400">
                            <span>Active Vaults</span>
                            <span>4 Target Pockets</span>
                          </div>
                        </div>

                        <div className="rounded-xl border border-slate-200/80 bg-[#F4F9FF] p-2.5 shadow-2xs">
                          <div className="flex items-center justify-between text-[8.5px] text-slate-500">
                            <span>Next Split Run</span>
                            <ChevronRight className="h-2.5 w-2.5" />
                          </div>
                          <div className="mt-1 text-sm font-bold text-slate-900">
                            Nov 25, 2026
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[8px]">
                            <span className="text-slate-400">Fund Status:</span>
                            <span className="rounded bg-rose-50 px-1 text-rose-500">
                              Unavailable
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Bottom Analytics Row inside Laptop */}
                      <div className="mt-2.5 grid grid-cols-12 gap-2">
                        <div className="col-span-8 rounded-xl border border-slate-200/80 bg-white p-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-semibold text-slate-700">
                              Salary Allocation &amp; Split Cash Flow
                            </span>
                            <div className="flex items-center gap-2 text-[8px] text-slate-400">
                              <span className="inline-flex items-center gap-1">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#27A6FF]" />
                                Savings Vaults
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <span className="h-1.5 w-1.5 rounded-full bg-slate-900" />
                                Transfers &amp; Bills
                              </span>
                            </div>
                          </div>
                          <div className="mt-0.5 text-xs font-bold text-slate-900">
                            ₦850,000{" "}
                            <span className="text-[8px] font-normal text-emerald-600">
                              +18% from last month
                            </span>
                          </div>
                          <div className="mt-2 grid grid-cols-8 items-end gap-1.5 border-b border-dashed border-slate-200 pb-1">
                            {[34, 48, 38, 78, 52, 64, 46, 56].map((h, i) => (
                              <div key={i} className="flex h-12 items-end justify-center">
                                <div
                                  style={{ height: `${h}%` }}
                                  className={`w-3.5 rounded-t ${
                                    i === 3 ? "bg-[#27A6FF]" : "bg-[#27A6FF]/25"
                                  }`}
                                />
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="col-span-4 rounded-xl border border-slate-200/80 bg-white p-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-semibold text-slate-700">
                              Salary Partition
                            </span>
                            <span className="text-[8px] text-[#27A6FF]">See rules ›</span>
                          </div>
                          <div className="mt-2 flex items-center justify-center">
                            <div className="relative flex h-16 w-16 items-center justify-center">
                              <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                                <circle
                                  cx="32"
                                  cy="32"
                                  r="24"
                                  fill="transparent"
                                  stroke="#E2E8F0"
                                  strokeWidth="6"
                                />
                                <circle
                                  cx="32"
                                  cy="32"
                                  r="24"
                                  fill="transparent"
                                  stroke="#27A6FF"
                                  strokeWidth="6"
                                  strokeDasharray="92 151"
                                  strokeLinecap="round"
                                />
                                <circle
                                  cx="32"
                                  cy="32"
                                  r="24"
                                  fill="transparent"
                                  stroke="#0B1220"
                                  strokeWidth="6"
                                  strokeDasharray="24 151"
                                  strokeDashoffset="-92"
                                  strokeLinecap="round"
                                />
                              </svg>
                              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                                <span className="text-[6.5px] text-slate-400">Remaining</span>
                                <span className="text-[8.5px] font-bold text-slate-900">
                                  ₦237,500
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Space Black Lower Chassis Deck with Thunderbolt / USB-C Ports & Side Vent */}
                <div className="relative -ml-[11%] h-[22px] w-[113%] rounded-b-[14px] border-t border-white/20 bg-gradient-to-r from-[#262B34] via-[#3A404C] to-[#1A1E26] shadow-[0_24px_45px_rgba(0,0,0,0.95)]">
                  {/* Recessed USB-C / MagSafe Port Cutouts on Left Edge */}
                  <div className="absolute top-1/2 left-10 flex -translate-y-1/2 items-center gap-2.5">
                    <span className="h-1.5 w-4 rounded-full bg-[#090B0F] ring-1 ring-white/10" />
                    <span className="h-1.5 w-3.5 rounded-full bg-[#090B0F] ring-1 ring-white/10" />
                    <span className="h-1.5 w-3.5 rounded-full bg-[#090B0F] ring-1 ring-white/10" />
                  </div>
                  {/* Center Thumb Notch */}
                  <div className="mx-auto h-1.5 w-20 rounded-b-md bg-[#181C23]" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Dark Desk Foreground Ledge matching Figma */}
        <div className="relative z-20 h-6 w-full border-t border-white/[0.06] bg-gradient-to-b from-[#13171F] to-[#06080D]" />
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