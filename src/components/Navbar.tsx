"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Cpu, LogOut, ShieldCheck, LayoutDashboard, ArrowLeftRight } from "lucide-react";
import type { SessionUser } from "@/lib/session-token";

interface NavbarProps {
  user: SessionUser | null;
}

export function Navbar({ user }: NavbarProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [switching, setSwitching] = useState(false);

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

  async function handleRoleSwitch() {
    if (!user) return;
    setSwitching(true);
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
      setSwitching(false);
    }
  }

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-800 bg-[#090D16]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href={user ? (user.role === "ADMIN" ? "/admin" : "/student") : "/"}
            className="flex items-center gap-2.5 rounded-md text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/15 text-cyan-400">
              <Cpu className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-lg font-bold tracking-tight text-white">LabSync</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 sm:flex">
            {user?.role === "STUDENT" && (
              <Link
                href="/student"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-300 transition-colors duration-150 hover:bg-slate-800/70 hover:text-white"
              >
                <LayoutDashboard className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                Student Portal
              </Link>
            )}
            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-300 transition-colors duration-150 hover:bg-slate-800/70 hover:text-white"
              >
                <LayoutDashboard className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                Lab Admin
              </Link>
            )}
            <Link
              href="/verify"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-300 transition-colors duration-150 hover:bg-slate-800/70 hover:text-white"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Verify No-Dues
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div className="hidden items-center gap-2 rounded-full border border-slate-700 bg-[#111827] px-3 py-1 text-[13px] md:inline-flex">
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
                onClick={handleRoleSwitch}
                disabled={switching}
                className="hidden cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-[13px] font-semibold text-cyan-300 transition-colors duration-150 hover:bg-cyan-500/20 disabled:opacity-50 sm:inline-flex"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                {switching
                  ? "Switching..."
                  : user.role === "ADMIN"
                    ? "Switch to Student"
                    : "Switch to Lab Admin"}
              </button>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                aria-label="Sign out of LabSync"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111827] px-3 py-1.5 text-sm font-medium text-slate-300 transition-colors duration-150 hover:border-slate-600 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">{loggingOut ? "Signing out..." : "Sign out"}</span>
              </button>
            </>
          ) : (
            <Link
              href="/"
              className="inline-flex items-center rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-cyan-400"
            >
              Launch Demo
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
