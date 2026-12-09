"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeftRight, Loader2, Plus, Wallet as WalletIcon } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  apiFetch,
  formatNaira,
  getToken,
  nairaToKobo,
  UserProfile,
  Wallet,
} from "@/lib/api";

export default function WalletsPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [loading, setLoading] = useState(true);

  // Create wallet state
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Housing");
  const [targetNaira, setTargetNaira] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Internal transfer state
  const [fromAccountId, setFromAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [transferNaira, setTransferNaira] = useState("");
  const [transferring, setTransferring] = useState(false);
  const [transferMsg, setTransferMsg] = useState<string | null>(null);
  const [transferError, setTransferError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!getToken()) {
      router.push("/login");
      return;
    }
    try {
      const [meData, walletsData] = await Promise.all([
        apiFetch<UserProfile>("/me"),
        apiFetch<Wallet[]>("/wallets"),
      ]);
      setUser(meData);
      setWallets(walletsData);
      if (!fromAccountId && meData.primary_account) {
        setFromAccountId(meData.primary_account.id);
      }
      if (!toAccountId && walletsData.length > 0) {
        setToAccountId(walletsData[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [router, fromAccountId, toAccountId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateWallet(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      await apiFetch("/wallets", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          category,
          target_amount_kobo: targetNaira ? nairaToKobo(targetNaira) : null,
        }),
      });
      setName("");
      setTargetNaira("");
      await loadData();
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : "Could not create wallet");
    } finally {
      setCreating(false);
    }
  }

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    setTransferError(null);
    setTransferMsg(null);
    setTransferring(true);
    try {
      const amountKobo = nairaToKobo(transferNaira);
      if (amountKobo <= 0) throw new Error("Enter a valid transfer amount");
      if (fromAccountId === toAccountId) throw new Error("Source and destination must differ");

      await apiFetch("/wallets/transfer", {
        method: "POST",
        body: JSON.stringify({
          from_account_id: fromAccountId,
          to_account_id: toAccountId,
          amount_kobo: amountKobo,
        }),
      });
      setTransferNaira("");
      setTransferMsg("Internal ledger transfer completed.");
      await loadData();
    } catch (err: unknown) {
      setTransferError(err instanceof Error ? err.message : "Transfer failed");
    } finally {
      setTransferring(false);
    }
  }

  const allAccounts = [
    ...(user?.primary_account
      ? [
          {
            id: user.primary_account.id,
            label: `Primary Salary (${formatNaira(user.primary_account.balance_kobo)})`,
          },
        ]
      : []),
    ...wallets.map((w) => ({
      id: w.id,
      label: `${w.name} (${formatNaira(w.balance_kobo)})`,
    })),
  ];

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
      </div>
    );
  }

  return (
    <AppShell user={user}>
      <div>
        <h1 className="text-2xl font-bold text-white">Purpose Wallets</h1>
        <p className="mt-1 text-sm text-slate-400">
          Ring-fence rent, taxes, and savings goals in isolated double-entry accounts.
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left column: Create + Transfer forms */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <Plus className="h-4 w-4 text-emerald-400" /> Create Purpose Wallet
            </h2>

            {createError && (
              <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateWallet} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300">Wallet Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="House Rent 2027"
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="Housing">Housing</option>
                    <option value="Savings">Savings</option>
                    <option value="Tax">Tax & Statutory</option>
                    <option value="Bills">Bills & Utilities</option>
                    <option value="Investment">Investment</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Target Goal (₦, Optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="100"
                    value={targetNaira}
                    onChange={(e) => setTargetNaira(e.target.value)}
                    placeholder="1500000"
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
              >
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Wallet"}
              </button>
            </form>
          </div>

          {wallets.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
              <h2 className="flex items-center gap-2 text-base font-semibold text-white">
                <ArrowLeftRight className="h-4 w-4 text-sky-400" /> Internal Wallet Transfer
              </h2>

              {transferError && (
                <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                  {transferError}
                </div>
              )}
              {transferMsg && (
                <div className="mt-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
                  {transferMsg}
                </div>
              )}

              <form onSubmit={handleTransfer} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300">From Account</label>
                  <select
                    value={fromAccountId}
                    onChange={(e) => setFromAccountId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {allAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">To Account</label>
                  <select
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {allAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">Amount (₦)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="100"
                    value={transferNaira}
                    onChange={(e) => setTransferNaira(e.target.value)}
                    placeholder="25000"
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={transferring}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-60"
                >
                  {transferring ? <Loader2 className="h-4 w-4 animate-spin" /> : "Move Funds"}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Right column: Wallets Grid */}
        <div className="lg:col-span-7">
          {wallets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
              <WalletIcon className="mx-auto h-8 w-8 text-slate-500" />
              <p className="mt-3 text-sm font-medium text-slate-300">No purpose wallets yet</p>
              <p className="mt-1 text-xs text-slate-400">
                Create your first vault on the left to start organizing salary buckets.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {wallets.map((w) => {
                const target = w.target_amount_kobo || 0;
                const pct =
                  target > 0 ? Math.min(100, Math.round((w.balance_kobo / target) * 100)) : 0;
                return (
                  <div
                    key={w.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300">
                        {w.category}
                      </span>
                      {target > 0 && (
                        <span className="text-xs font-semibold text-emerald-400">{pct}%</span>
                      )}
                    </div>
                    <h3 className="mt-4 text-lg font-semibold text-white">{w.name}</h3>
                    <p className="mt-1 text-2xl font-bold text-white">
                      {formatNaira(w.balance_kobo)}
                    </p>
                    {target > 0 ? (
                      <>
                        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="mt-2 text-xs text-slate-400">
                          Goal: {formatNaira(target)}
                        </p>
                      </>
                    ) : (
                      <p className="mt-4 text-xs text-slate-500">No target cap set</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
