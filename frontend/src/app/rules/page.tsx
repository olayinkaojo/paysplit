"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Pause, Play, Plus, Split, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  apiFetch,
  Beneficiary,
  formatNaira,
  getToken,
  nairaToKobo,
  SplitRule,
  UserProfile,
  Wallet,
} from "@/lib/api";

export default function SplitRulesPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [rules, setRules] = useState<SplitRule[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [destinationType, setDestinationType] = useState<"WALLET" | "BENEFICIARY">("WALLET");
  const [walletId, setWalletId] = useState("");
  const [beneficiaryId, setBeneficiaryId] = useState("");
  const [allocationMethod, setAllocationMethod] = useState<"FIXED" | "PERCENTAGE">("FIXED");
  const [fixedNaira, setFixedNaira] = useState("100000");
  const [percentageStr, setPercentageStr] = useState("20");
  const [priority, setPriority] = useState("1");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!getToken()) {
      router.push("/login");
      return;
    }
    try {
      const [meData, rulesData, walletsData, benData] = await Promise.all([
        apiFetch<UserProfile>("/me"),
        apiFetch<SplitRule[]>("/split-rules"),
        apiFetch<Wallet[]>("/wallets"),
        apiFetch<Beneficiary[]>("/beneficiaries"),
      ]);
      setUser(meData);
      setRules(rulesData);
      setWallets(walletsData);
      setBeneficiaries(benData);
      if (!walletId && walletsData.length > 0) setWalletId(walletsData[0].id);
      if (!beneficiaryId && benData.length > 0) setBeneficiaryId(benData[0].id);
      setPriority(String(rulesData.length + 1));
    } finally {
      setLoading(false);
    }
  }, [router, walletId, beneficiaryId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      if (destinationType === "WALLET" && !walletId) {
        throw new Error("Create a Purpose Wallet first before adding a wallet rule.");
      }
      if (destinationType === "BENEFICIARY" && !beneficiaryId) {
        throw new Error("Add a Beneficiary first before adding a beneficiary rule.");
      }

      const payload: Record<string, unknown> = {
        name: name.trim(),
        destination_type: destinationType,
        wallet_id: destinationType === "WALLET" ? walletId : null,
        beneficiary_id: destinationType === "BENEFICIARY" ? beneficiaryId : null,
        allocation_method: allocationMethod,
        priority: parseInt(priority, 10) || 1,
      };

      if (allocationMethod === "FIXED") {
        payload.fixed_amount_kobo = nairaToKobo(fixedNaira);
      } else {
        const pct = parseFloat(percentageStr);
        if (Number.isNaN(pct) || pct <= 0 || pct > 100) {
          throw new Error("Percentage must be between 0.1% and 100%");
        }
        payload.percentage_bps = Math.round(pct * 100);
      }

      await apiFetch("/split-rules", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setName("");
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create split rule");
    } finally {
      setCreating(false);
    }
  }

  async function toggleRule(rule: SplitRule) {
    const nextStatus = rule.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    await apiFetch(`/split-rules/${rule.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadData();
  }

  async function deleteRule(ruleId: string) {
    await apiFetch(`/split-rules/${ruleId}`, { method: "DELETE" });
    await loadData();
  }

  function resolveDestinationLabel(rule: SplitRule): string {
    if (rule.destination_type === "WALLET") {
      const w = wallets.find((item) => item.id === rule.wallet_id);
      return w ? `Wallet: ${w.name}` : "Purpose Wallet";
    }
    const b = beneficiaries.find((item) => item.id === rule.beneficiary_id);
    return b ? `Bank: ${b.name} (${b.bank_name})` : "External Beneficiary";
  }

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
        <h1 className="text-2xl font-bold text-white">Automated Split Rules</h1>
        <p className="mt-1 text-sm text-slate-400">
          Executed in strict priority order every time a salary deposit hits your virtual account.
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Plus className="h-4 w-4 text-emerald-400" /> New Split Rule
          </h2>

          {error && (
            <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleCreateRule} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300">Rule Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Monthly Rent Allocation"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300">Destination Type</label>
                <select
                  value={destinationType}
                  onChange={(e) =>
                    setDestinationType(e.target.value as "WALLET" | "BENEFICIARY")
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="WALLET">Purpose Wallet</option>
                  <option value="BENEFICIARY">External Beneficiary</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">Priority (1 = First)</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={50}
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {destinationType === "WALLET" ? (
              <div>
                <label className="block text-xs font-medium text-slate-300">Target Wallet</label>
                <select
                  value={walletId}
                  onChange={(e) => setWalletId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  {wallets.length === 0 ? (
                    <option value="">No wallets available</option>
                  ) : (
                    wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.category})
                      </option>
                    ))
                  )}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Target Beneficiary
                </label>
                <select
                  value={beneficiaryId}
                  onChange={(e) => setBeneficiaryId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  {beneficiaries.length === 0 ? (
                    <option value="">No beneficiaries available</option>
                  ) : (
                    beneficiaries.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} — {b.bank_name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300">Split Method</label>
                <select
                  value={allocationMethod}
                  onChange={(e) =>
                    setAllocationMethod(e.target.value as "FIXED" | "PERCENTAGE")
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="FIXED">Fixed Amount (₦)</option>
                  <option value="PERCENTAGE">Percentage (%)</option>
                </select>
              </div>

              {allocationMethod === "FIXED" ? (
                <div>
                  <label className="block text-xs font-medium text-slate-300">Amount (₦)</label>
                  <input
                    type="number"
                    required
                    min={100}
                    step="100"
                    value={fixedNaira}
                    onChange={(e) => setFixedNaira(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-300">Percentage (%)</label>
                  <input
                    type="number"
                    required
                    min={0.1}
                    max={100}
                    step="0.1"
                    value={percentageStr}
                    onChange={(e) => setPercentageStr(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={creating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add Split Rule"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7">
          {rules.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
              <Split className="mx-auto h-8 w-8 text-slate-500" />
              <p className="mt-3 text-sm font-medium text-slate-300">No split rules configured</p>
              <p className="mt-1 text-xs text-slate-400">
                Add your first rule on the left to automate payday distribution.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {[...rules]
                .sort((a, b) => a.priority - b.priority)
                .map((rule) => {
                  const isActive = rule.status === "ACTIVE";
                  return (
                    <div
                      key={rule.id}
                      className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center ${
                        isActive
                          ? "border-slate-800 bg-slate-900/70"
                          : "border-slate-800/50 bg-slate-900/30 opacity-60"
                      }`}
                    >
                      <div className="flex items-start gap-3.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 font-mono text-xs font-bold text-emerald-400">
                          #{rule.priority}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-semibold text-white">{rule.name}</h3>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                isActive
                                  ? "bg-emerald-500/15 text-emerald-400"
                                  : "bg-slate-800 text-slate-400"
                              }`}
                            >
                              {isActive ? "Active" : "Paused"}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-400">
                            {resolveDestinationLabel(rule)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:justify-end">
                        <span className="font-mono text-base font-bold text-white">
                          {rule.allocation_method === "FIXED"
                            ? formatNaira(rule.fixed_amount_kobo)
                            : `${((rule.percentage_bps || 0) / 100).toFixed(1)}%`}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleRule(rule)}
                            title={isActive ? "Pause rule" : "Resume rule"}
                            className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white"
                          >
                            {isActive ? (
                              <Pause className="h-3.5 w-3.5" />
                            ) : (
                              <Play className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteRule(rule.id)}
                            title="Delete rule"
                            className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-rose-400 transition hover:border-rose-500/40 hover:bg-rose-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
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
