"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Cpu, ShieldCheck, ArrowRight, UserCheck, Wrench } from "lucide-react";

const WORKFLOW_STEPS = [
  {
    title: "Date-window stock forecasting",
    detail:
      "Students reserve components for exact Needed From and Return By dates with atomic checks and overdue hold protection.",
  },
  {
    title: "Rule-based part substitutions",
    detail:
      "When a requested item like DHT11 is out of stock, LabSync ranks compatible in-stock alternatives by category, voltage, and protocol.",
  },
  {
    title: "Academic priority triage",
    detail:
      "When usable stock falls below 20%, Final Year Projects and Lab Exams automatically rank above general club requests.",
  },
  {
    title: "Automated Digital No-Dues",
    detail:
      "Once active loans and unresolved damage flags reach zero, students receive a Reference ID verifiable at /verify.",
  },
];

export function AuthPortal() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<"STUDENT" | "ADMIN" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [department, setDepartment] = useState("Computer Science & Engineering");

  async function handleDemoLogin(role: "STUDENT" | "ADMIN") {
    setError(null);
    setDemoLoading(role);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message || "Failed to sign in with demo account.");
        return;
      }
      router.push(data.user.role === "ADMIN" ? "/admin" : "/student");
      router.refresh();
    } catch {
      setError("Network error while connecting to LabSync.");
    } finally {
      setDemoLoading(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { name, email, password, rollNumber, department };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message || "Authentication failed. Check your credentials.");
        return;
      }
      router.push(data.user.role === "ADMIN" ? "/admin" : "/student");
      router.refresh();
    } catch {
      setError("Unable to reach authentication service.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7FB]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Cpu className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">LabSync</span>
          </div>
          <Link
            href="/verify"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            Verify No-Dues
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 lg:py-12">
        {/* Direct Opening Workspace Header + Instant Demo Access */}
        <section className="space-y-6">
          <div className="max-w-3xl space-y-2.5">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Campus lab hardware lending and automated No-Dues clearance
            </h1>
            <p className="max-w-[65ch] text-base leading-relaxed text-slate-600">
              Replace paper logbooks with live stock forecasting, compatible part substitutions,
              academic priority queues, and verifiable clearance records.
            </p>
          </div>

          {/* Prominent One-Click Judge / Demo Access */}
          <div className="grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handleDemoLogin("STUDENT")}
              disabled={demoLoading !== null || loading}
              className="group flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-blue-600 bg-blue-600 p-5 text-left text-white transition-colors duration-150 hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:opacity-60"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-base font-semibold">
                  <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>
                    {demoLoading === "STUDENT" ? "Signing in as Student..." : "Enter Demo Student Portal"}
                  </span>
                </div>
                <p className="text-sm text-blue-100">
                  Aarav Sharma (CS2026-042) · Browse catalog, substitutions, and No-Dues
                </p>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0 text-blue-100" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleDemoLogin("ADMIN")}
              disabled={demoLoading !== null || loading}
              className="group flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-300 bg-white p-5 text-left text-slate-900 transition-colors duration-150 hover:border-blue-300 hover:bg-blue-50/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-60"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <Wrench className="h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
                  <span>
                    {demoLoading === "ADMIN" ? "Signing in as Admin..." : "Enter Demo Lab Admin"}
                  </span>
                </div>
                <p className="text-sm text-slate-600">
                  Prof. Vikram Kulkarni (ECE) · Triage requests, return checks, and holds
                </p>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Workflow Guide + Credential Sign In */}
        <section className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              How the LabSync workflow operates
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Four connected stages from hardware reservation to automated No-Dues clearance.
            </p>

            <div className="mt-5 divide-y divide-slate-200">
              {WORKFLOW_STEPS.map((step, idx) => (
                <div key={step.title} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold tabular-nums text-blue-700">
                    {idx + 1}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{step.title}</h3>
                    <p className="mt-1 max-w-[65ch] text-sm leading-relaxed text-slate-600">
                      {step.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sign In / Student Registration */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              Sign in with college credentials
            </h2>

            <div
              className="mt-4 mb-5 flex rounded-lg border border-slate-200 bg-slate-50 p-1"
              role="tablist"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`flex-1 cursor-pointer rounded-md py-2 text-sm font-medium transition-colors duration-150 ${
                  mode === "login"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                College sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`flex-1 cursor-pointer rounded-md py-2 text-sm font-medium transition-colors duration-150 ${
                  mode === "register"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Student sign up
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <>
                  <div>
                    <label
                      htmlFor="name"
                      className="mb-1.5 block text-[13px] font-medium text-slate-700"
                    >
                      Full name
                    </label>
                    <input
                      id="name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ananya Deshmukh"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="rollNumber"
                        className="mb-1.5 block text-[13px] font-medium text-slate-700"
                      >
                        Roll number
                      </label>
                      <input
                        id="rollNumber"
                        type="text"
                        required
                        value={rollNumber}
                        onChange={(e) => setRollNumber(e.target.value)}
                        placeholder="CS2026-105"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="department"
                        className="mb-1.5 block text-[13px] font-medium text-slate-700"
                      >
                        Department
                      </label>
                      <input
                        id="department"
                        type="text"
                        required
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block text-[13px] font-medium text-slate-700"
                >
                  College email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@labsync.edu"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-[13px] font-medium text-slate-700"
                >
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "login" ? "Enter your password" : "Minimum 8 characters"}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={loading || demoLoading !== null}
                className="w-full cursor-pointer rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 disabled:opacity-60"
              >
                {loading
                  ? "Authenticating..."
                  : mode === "login"
                    ? "Sign in to portal"
                    : "Create student account"}
              </button>
            </form>

            <div className="mt-5 border-t border-slate-200 pt-4 text-[13px] text-slate-600 space-y-1">
              <p className="font-semibold text-slate-800">Demo accounts</p>
              <p className="tabular-nums">Student: aarav.sharma@labsync.edu / Student@123</p>
              <p className="tabular-nums">Admin: admin@labsync.edu / Admin@123</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
