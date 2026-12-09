"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode } from "react";
import { Bell, LogOut, Search, Shield } from "lucide-react";
import { clearToken, UserProfile } from "@/lib/api";
import { PaysplitLogo } from "@/components/PaysplitLogo";

interface AppShellProps {
  user: UserProfile | null;
  children: ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const isAdmin = user?.role === "ADMIN";

  const navItems = isAdmin
    ? [
        { href: "/admin", label: "Overview" },
        { href: "/admin/users", label: "Manage Users" },
        { href: "/settings", label: "Settings" },
      ]
    : [
        { href: "/dashboard", label: "Overview" },
        { href: "/settings", label: "Settings" },
      ];

  function handleLogout() {
    clearToken();
    router.push(isAdmin ? "/admin/login" : "/login");
  }

  const displayName = user ? user.first_name : "Account";
  const initials = user
    ? `${user.first_name?.[0] || ""}${user.last_name?.[0] || ""}`.toUpperCase()
    : "PS";

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <Link href={isAdmin ? "/admin" : "/dashboard"}>
              <PaysplitLogo />
            </Link>
            {isAdmin && (
              <span className="rounded-full bg-[#F0F8FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#0084E8]">
                Admin
              </span>
            )}
          </div>

          <nav className="hidden h-full items-center gap-8 md:flex">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex h-full items-center px-1 text-sm font-medium transition ${
                    active
                      ? "text-slate-900"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute right-0 bottom-0 left-0 h-[2.5px] rounded-t-full bg-[#27A6FF]" />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            {!isAdmin && (
              <Link
                href="/admin/login"
                className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-[#27A6FF] hover:text-[#0084E8] sm:inline-flex"
              >
                <Shield className="h-3.5 w-3.5 text-[#27A6FF]" />
                Admin Portal
              </Link>
            )}

            <button
              type="button"
              aria-label="Search"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Notifications"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <Bell className="h-4 w-4" />
            </button>

            <Link
              href="/settings"
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pr-3.5 pl-1.5 text-xs font-medium text-slate-800 transition hover:bg-slate-50"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E8F5FF] text-[11px] font-semibold text-[#0084E8]">
                {initials}
              </span>
              <span>{displayName}</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        <nav className="flex items-center gap-6 border-t border-slate-100 px-4 py-2 md:hidden">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-xs font-medium ${
                  active ? "text-[#27A6FF]" : "text-slate-500"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-8">{children}</main>
    </div>
  );
}
