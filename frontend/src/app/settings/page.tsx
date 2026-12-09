"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, clearToken, getToken, UserProfile } from "@/lib/api";

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Personal details form
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  // Password form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordErr, setPasswordErr] = useState<string | null>(null);

  const loadUser = useCallback(async () => {
    if (!getToken()) {
      router.push("/login");
      return;
    }
    try {
      const me = await apiFetch<UserProfile>("/me");
      setUser(me);
      setFirstName(me.first_name || "");
      setLastName(me.last_name || "");
      setPhoneNumber(me.phone_number || "");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    setSavingProfile(true);
    try {
      await apiFetch("/me/profile", {
        method: "PATCH",
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          phone_number: phoneNumber,
        }),
      });
      setProfileMsg("Personal details saved.");
      await loadUser();
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordMsg(null);
    setPasswordErr(null);
    if (newPassword !== confirmPassword) {
      setPasswordErr("New passwords do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      await apiFetch("/me/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMsg("Password updated successfully.");
    } catch (err: unknown) {
      setPasswordErr(err instanceof Error ? err.message : "Could not update password");
    } finally {
      setSavingPassword(false);
    }
  }

  function handleSignOut() {
    clearToken();
    router.push("/login");
  }

  const initials = user
    ? `${user.first_name?.[0] || ""}${user.last_name?.[0] || ""}`.toUpperCase()
    : "PS";

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA]">
        <Loader2 className="h-6 w-6 animate-spin text-[#27A6FF]" />
      </div>
    );
  }

  return (
    <AppShell user={user}>
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Setting</h1>
        <p className="mt-1 text-xs text-slate-400">
          <span className="text-[#27A6FF]">Dashboard</span> / Setting
        </p>
      </div>

      <div className="mt-5 rounded-2xl border border-slate-200/80 bg-white p-6">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Profile Card (matching Figma) */}
          <div className="self-start rounded-2xl bg-[#F2F8FF] p-5 lg:col-span-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-base font-semibold text-[#0084E8] shadow-2xs">
                {initials}
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {user?.first_name} {user?.last_name}
                </h2>
                <p className="text-xs text-slate-500">
                  {user?.employer_name || "Paysplit Member"}
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-2.5 border-t border-slate-200/70 pt-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Account ID:</span>
                <span className="font-medium text-slate-800">{user?.email}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">KYC Status:</span>
                <span className="font-medium capitalize text-emerald-600">
                  {user?.kyc_status}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="mt-6 w-full rounded-xl border border-[#27A6FF] bg-white py-2.5 text-xs font-medium text-[#27A6FF] transition hover:bg-[#27A6FF] hover:text-white"
            >
              Sign Out
            </button>
          </div>

          {/* Right Column: Personal Details + Security */}
          <div className="space-y-6 lg:col-span-8">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Personal details</h3>
              <form
                onSubmit={handleSaveProfile}
                className="mt-3 rounded-2xl border border-slate-200/80 p-5"
              >
                {profileMsg && (
                  <div className="mb-4 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs text-emerald-700">
                    {profileMsg}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      First name
                    </label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Last name
                    </label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Email address
                    </label>
                    <input
                      type="email"
                      disabled
                      value={user?.email || ""}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+234 803 000 1928"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-xl border border-[#27A6FF] px-4 py-2 text-xs font-medium text-[#27A6FF] transition hover:bg-[#27A6FF] hover:text-white disabled:opacity-60"
                  >
                    {savingProfile ? "Saving..." : "Save details"}
                  </button>
                </div>
              </form>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">Security</h3>
              <form
                onSubmit={handleChangePassword}
                className="mt-3 rounded-2xl border border-slate-200/80 p-5"
              >
                <p className="text-xs font-semibold text-slate-800">Password</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Update your account password regularly to keep salary routing secure
                </p>

                {passwordErr && (
                  <div className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2 text-xs text-rose-600">
                    {passwordErr}
                  </div>
                )}
                {passwordMsg && (
                  <div className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs text-emerald-700">
                    {passwordMsg}
                  </div>
                )}

                <div className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Current Password
                    </label>
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        New Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new password"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Confirm New Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#27A6FF] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="rounded-xl border border-[#27A6FF] px-4 py-2 text-xs font-medium text-[#27A6FF] transition hover:bg-[#27A6FF] hover:text-white disabled:opacity-60"
                  >
                    {savingPassword ? "Updating..." : "Change password"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
