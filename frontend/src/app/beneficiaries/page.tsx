"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Building2, CheckCircle2, Loader2, Search, Send, UserPlus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, Beneficiary, getToken, UserProfile } from "@/lib/api";

interface BankOption {
  name: string;
  code: string;
}

export default function BeneficiariesPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [banks, setBanks] = useState<BankOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Add beneficiary form
  const [labelName, setLabelName] = useState("");
  const [category, setCategory] = useState("Family");
  const [bankCode, setBankCode] = useState("058");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [narration, setNarration] = useState("");
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!getToken()) {
      router.push("/login");
      return;
    }
    try {
      const [meData, benData, banksData] = await Promise.all([
        apiFetch<UserProfile>("/me"),
        apiFetch<Beneficiary[]>("/beneficiaries"),
        apiFetch<BankOption[]>("/banks"),
      ]);
      setUser(meData);
      setBeneficiaries(benData);
      setBanks(banksData);
      if (banksData.length > 0 && !banksData.some((b) => b.code === bankCode)) {
        setBankCode(banksData[0].code);
      }
    } finally {
      setLoading(false);
    }
  }, [router, bankCode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleResolveAccount() {
    if (accountNumber.length !== 10) {
      setError("Enter a valid 10-digit NUBAN account number first.");
      return;
    }
    setError(null);
    setResolving(true);
    try {
      const res = await apiFetch<{ account_name: string }>(
        `/banks/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`
      );
      setAccountName(res.account_name);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not resolve account name");
    } finally {
      setResolving(false);
    }
  }

  async function handleCreateBeneficiary(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const selectedBank = banks.find((b) => b.code === bankCode);
      await apiFetch("/beneficiaries", {
        method: "POST",
        body: JSON.stringify({
          name: labelName.trim(),
          category,
          bank_code: bankCode,
          bank_name: selectedBank?.name || "Nigerian Bank",
          account_number: accountNumber.trim(),
          account_name: accountName.trim() || labelName.trim(),
          narration: narration.trim() || undefined,
        }),
      });
      setLabelName("");
      setAccountNumber("");
      setAccountName("");
      setNarration("");
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save beneficiary");
    } finally {
      setSaving(false);
    }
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
        <h1 className="text-2xl font-bold text-white">External Beneficiaries</h1>
        <p className="mt-1 text-sm text-slate-400">
          Verified Nigerian bank accounts eligible for automated payday transfers.
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <UserPlus className="h-4 w-4 text-emerald-400" /> Add Bank Beneficiary
          </h2>

          {error && (
            <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleCreateBeneficiary} className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300">Nickname</label>
                <input
                  type="text"
                  required
                  value={labelName}
                  onChange={(e) => setLabelName(e.target.value)}
                  placeholder="Mum Allowance"
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="Family">Family</option>
                  <option value="Landlord">Landlord</option>
                  <option value="Vendor">Vendor / Service</option>
                  <option value="Personal">External Personal</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Destination Bank</label>
              <select
                value={bankCode}
                onChange={(e) => {
                  setBankCode(e.target.value);
                  setAccountName("");
                }}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                {banks.map((b) => (
                  <option key={`${b.code}-${b.name}`} value={b.code}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                10-Digit Account Number (NUBAN)
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  type="text"
                  required
                  maxLength={10}
                  minLength={10}
                  value={accountNumber}
                  onChange={(e) => {
                    setAccountNumber(e.target.value);
                    setAccountName("");
                  }}
                  placeholder="0123456789"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleResolveAccount}
                  disabled={resolving || accountNumber.length !== 10}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50"
                >
                  {resolving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  Verify
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Account Holder Name
              </label>
              <input
                type="text"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Click Verify or enter account name"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Transfer Narration (Optional)
              </label>
              <input
                type="text"
                value={narration}
                onChange={(e) => setNarration(e.target.value)}
                placeholder="Monthly allowance"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Beneficiary"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7">
          {beneficiaries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
              <Send className="mx-auto h-8 w-8 text-slate-500" />
              <p className="mt-3 text-sm font-medium text-slate-300">No beneficiaries saved yet</p>
              <p className="mt-1 text-xs text-slate-400">
                Add a recipient on the left to route part of your salary externally.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {beneficiaries.map((b) => (
                <div
                  key={b.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300">
                      {b.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Paystack Ready
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-white">{b.name}</h3>
                  <p className="mt-1 text-sm text-slate-300">{b.account_name}</p>
                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
                    <Building2 className="h-3.5 w-3.5" />
                    <span>{b.bank_name}</span>
                    <span>•</span>
                    <span className="font-mono text-slate-200">{b.account_number}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
