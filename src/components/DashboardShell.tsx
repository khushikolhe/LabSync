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
    <div className="flex h-full flex-col justify-between bg-[#111827] text-slate-100">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <Link
            href={user.role === "ADMIN" ? "/admin" : "/student"}
            className="flex items-center gap-3 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/15 text-cyan-400">
              <Cpu className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-white">LabSync</span>
              <span className="block font-mono text-[13px] text-cyan-400">{portalLabel}</span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="cursor-pointer rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation */}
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
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-sm font-medium transition-[background-color,border-color,color] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                  isActive
                    ? "border-cyan-500/35 bg-cyan-500/10 font-semibold text-cyan-300"
                    : "border-transparent text-slate-300 hover:bg-slate-800/60 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      isActive ? "text-cyan-400" : "text-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === "number" && item.count > 0 && (
                  <span
                    className={`font-mono text-[13px] font-semibold tabular-nums ${
                      item.alert
                        ? "text-red-400"
                        : isActive
                          ? "text-cyan-300"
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

      {/* Utility + Account Footer */}
      <div className="space-y-2 border-t border-slate-800 p-3">
        <Link
          href="/verify"
          className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-slate-300 transition-colors duration-150 hover:bg-slate-800/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
        >
          <ShieldCheck className="h-[18px] w-[18px] shrink-0 text-emerald-400" aria-hidden="true" />
          <div>
            <span className="block leading-tight">Verify No-Dues</span>
            <span className="block text-[13px] text-slate-400">Public certificate check</span>
          </div>
        </Link>

        <div className="border-t border-slate-800 px-2 pt-3 space-y-2.5">
          <div>
            <p className="text-sm font-semibold text-white">{user.name}</p>
            <p className="mt-0.5 text-[13px] leading-snug text-slate-400">
              {user.role === "ADMIN" ? (
                user.department
              ) : (
                <>
                  <span className="font-mono text-slate-300">{user.rollNumber || "Student"}</span>{" "}
                  · {user.department}
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={handleSwitchRole}
            disabled={switchingRole}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-[13px] font-semibold text-cyan-300 transition-colors duration-150 hover:bg-cyan-500/20 disabled:opacity-50"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {switchingRole
                ? "Switching..."
                : user.role === "ADMIN"
                  ? "Switch to Student Demo"
                  : "Switch to Lab Admin Demo"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-sm font-medium text-slate-300 transition-colors duration-150 hover:border-slate-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-slate-800 bg-[#111827] lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-slate-800 bg-[#111827]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 border-b border-slate-800 bg-[#090D16]/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:px-6 lg:px-8">
            {/* Breadcrumbs + Persistent Role Pill */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-slate-400">
                <Link href="/" className="hover:text-cyan-300">
                  LabSync
                </Link>
                <ChevronRight className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                <span>{portalLabel}</span>
                {activeNav && (
                  <>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                    <span className="font-medium text-slate-200">{activeNav.label}</span>
                  </>
                )}
              </nav>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-[#111827] px-3 py-1 text-[13px]">
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  <span className="text-slate-400">Viewing as:</span>
                  <span className="font-mono font-semibold text-cyan-300">
                    {user.role === "ADMIN" ? "Demo Lab Admin" : "Demo Student"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleSwitchRole}
                  disabled={switchingRole}
                  className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[13px] font-semibold text-cyan-300 transition-colors duration-150 hover:bg-cyan-500/20 disabled:opacity-50 sm:inline-flex"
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

            {/* Section Title & Actions */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open navigation menu"
                  className="cursor-pointer rounded-lg border border-slate-700 bg-[#111827] p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate text-xl font-bold tracking-tight text-white sm:text-2xl">
                    {pageTitle}
                  </h1>
                  <p className="truncate text-[13px] text-slate-400 sm:text-sm">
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
