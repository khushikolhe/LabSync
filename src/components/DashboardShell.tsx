"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Cpu,
  LogOut,
  Menu,
  ShieldCheck,
  X,
  ArrowLeftRight,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import type { SessionUser } from "@/lib/session-token";

export interface DashboardNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  count?: number;
  alert?: boolean;
}

interface DashboardShellProps {
  user: SessionUser;
  portalLabel: string;
  navItems: DashboardNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  pageTitle: string;
  pageDescription: string;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function DashboardShell({
  user,
  portalLabel,
  navItems,
  activeId,
  onSelect,
  pageTitle,
  pageDescription,
  headerActions,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);

  const activeNav = navItems.find((item) => item.id === activeId);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleSwitchRole() {
    setSwitchingRole(true);
    const nextRole = user.role === "ADMIN" ? "STUDENT" : "ADMIN";
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      if (res.ok) {
        router.push(nextRole === "ADMIN" ? "/admin" : "/student");
        router.refresh();
      }
    } finally {
      setSwitchingRole(false);
    }
  }

  function handleNavClick(id: string) {
    onSelect(id);
    setMobileOpen(false);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white text-slate-800">
      <div>
        <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
          <Link
            href={user.role === "ADMIN" ? "/admin" : "/student"}
            className="flex items-center gap-2.5 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white">
              <Cpu className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-[15px] font-semibold tracking-tight text-slate-900">
                LabSync
              </span>
              <span className="block text-[13px] text-slate-500">{portalLabel}</span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="cursor-pointer rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label={`${portalLabel} navigation`} className="space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? "page" : undefined}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm transition-[background-color,color] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isActive
                    ? "bg-gradient-to-r from-blue-50 to-indigo-50/70 font-medium text-blue-700"
                    : "font-normal text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-[17px] w-[17px] shrink-0 ${
                      isActive ? "text-blue-600" : "text-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === "number" && item.count > 0 && (
                  <span
                    className={`text-[13px] font-medium tabular-nums ${
                      item.alert
                        ? "text-red-600"
                        : isActive
                          ? "text-blue-700"
                          : "text-slate-400"
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-slate-200/80 p-3">
        <Link
          href="/verify"
          className="flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <ShieldCheck className="h-[17px] w-[17px] shrink-0 text-emerald-600" aria-hidden="true" />
          <span>Verify No-Dues</span>
        </Link>

        <div className="space-y-2.5 border-t border-slate-200/80 px-2 pt-3">
          <div>
            <p className="text-sm font-medium text-slate-900">{user.name}</p>
            <p className="mt-0.5 text-[13px] leading-snug text-slate-500">
              {user.role === "ADMIN"
                ? user.department
                : `${user.rollNumber || "Student"} · ${user.department}`}
            </p>
          </div>

          <button
            type="button"
            onClick={handleSwitchRole}
            disabled={switchingRole}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-[13px] font-medium text-blue-700 transition-colors duration-150 hover:bg-blue-100 disabled:opacity-50"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {switchingRole
                ? "Switching..."
                : user.role === "ADMIN"
                  ? "Switch to Student"
                  : "Switch to Admin"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] bg-hero-mesh text-slate-800 lg:flex">
      <aside className="no-print hidden w-60 shrink-0 border-r border-slate-200/80 bg-white/95 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-2xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-slate-200 bg-white">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl flex-col gap-2.5 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 text-[13px] text-slate-500"
              >
                <Link href="/" className="hover:text-blue-600">
                  LabSync
                </Link>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{portalLabel}</span>
                {activeNav && (
                  <>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span className="font-medium text-slate-800">{activeNav.label}</span>
                  </>
                )}
              </nav>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[13px]">
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  <span className="text-slate-500">Viewing as:</span>
                  <span className="font-medium text-slate-800">
                    {user.role === "ADMIN" ? "Demo Lab Admin" : "Demo Student"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleSwitchRole}
                  disabled={switchingRole}
                  className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[13px] font-medium text-blue-700 transition-colors duration-150 hover:bg-blue-100 disabled:opacity-50 sm:inline-flex"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {switchingRole
                      ? "Switching..."
                      : user.role === "ADMIN"
                        ? "Switch to Student"
                        : "Switch to Admin"}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open navigation menu"
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
                    {pageTitle}
                  </h1>
                  <p className="truncate text-[13px] text-slate-500 sm:text-sm">
                    {pageDescription}
                  </p>
                </div>
              </div>

              {headerActions && <div className="flex shrink-0 items-center gap-2">{headerActions}</div>}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
