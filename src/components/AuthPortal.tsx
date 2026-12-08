"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Cpu,
  ShieldCheck,
  ArrowRight,
  UserCheck,
  Wrench,
  PackageX,
  CalendarClock,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { LabFlowVisual } from "./LabFlowVisual";

const PROBLEMS = [
  {
    title: "Unaccounted hardware",
    icon: PackageX,
    tone: "text-red-600 bg-red-50",
    detail:
      "Paper logbooks leave microcontrollers, sensors, and meters untracked without condition history.",
  },
  {
    title: "Submission-week clashes",
    icon: CalendarClock,
    tone: "text-amber-600 bg-amber-50",
    detail:
      "Without date-window checks or priority rules, casual builds consume hardware needed for exams.",
  },
  {
    title: "Slow No-Dues sign-offs",
    icon: Clock,
    tone: "text-blue-600 bg-blue-50",
    detail:
      "Staff manually flip through months of paper registers before clearing students at semester end.",
  },
];

type WorkflowKey = "forecasting" | "substitution" | "priority" | "nodues";

const WORKFLOW_ITEMS: {
  id: WorkflowKey;
  label: string;
  heading: string;
  summary: string;
  points: string[];
}[] = [
  {
    id: "forecasting",
    label: "Stock Forecasting",
    heading: "Reserve exact borrowing dates without double-bookings",
    summary:
      "Students pick their Needed From and Return By window. Availability updates day by day so overlapping loans are blocked automatically.",
    points: [
      "Damaged units are excluded from usable stock automatically.",
      "Overdue hardware stays held in forecasts until physically returned.",
    ],
  },
  {
    id: "substitution",
    label: "Part Substitution",
    heading: "Automatic compatible alternatives when a part is out",
    summary:
      "When a requested sensor is unavailable, LabSync suggests in-stock alternatives matched by category, voltage range, and interface.",
    points: [
      "One-click swap from the unavailable item directly to a compatible match.",
      "Surfaces essential hardware notes, such as 3.3V level-shifter reminders.",
    ],
  },
  {
    id: "priority",
    label: "Priority Triage",
    heading: "Fair academic prioritization during stock shortages",
    summary:
      "Every booking receives a transparent priority score based on academic purpose and deadline proximity.",
    points: [
      "Final Year Projects and Lab Exams rank above hobby club requests when stock drops below 20%.",
      "Lab Admins see clear priority reasons for every pending request.",
    ],
  },
  {
    id: "nodues",
    label: "Return & No-Dues",
    heading: "Structured return checks and live No-Dues clearance",
    summary:
      "Lab Admins log returns as Good, Damaged, or Missing. Once active loans and damage holds reach zero, clearance updates immediately.",
    points: [
      "Damaged returns pause new borrowing until replaced or settled.",
      "Faculty verify any student clearance record live using its Reference ID.",
    ],
  },
];

export function AuthPortal() {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [activeWorkflow, setActiveWorkflow] = useState<WorkflowKey>("forecasting");

  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<"STUDENT" | "ADMIN" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [department, setDepartment] = useState("Computer Science & Engineering");

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 16);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  const currentWorkflow =
    WORKFLOW_ITEMS.find((item) => item.id === activeWorkflow) ?? WORKFLOW_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800">
      {/* Seamless Single-Line Header */}
      <header
        className={`sticky top-0 z-40 transition-[background-color,border-color] duration-200 ${
          scrolled
            ? "border-b border-slate-200/80 bg-white/90 backdrop-blur-md"
            : "border-b border-transparent bg-transparent"
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white">
              <Cpu className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-lg font-semibold tracking-tight text-slate-900">LabSync</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
            <a
              href="#problem"
              className="text-sm font-medium text-slate-600 transition-colors duration-150 hover:text-slate-900"
            >
              Problem
            </a>
            <a
              href="#workflow"
              className="text-sm font-medium text-slate-600 transition-colors duration-150 hover:text-slate-900"
            >
              Workflow
            </a>
            <Link
              href="/verify"
              className="text-sm font-medium text-slate-600 transition-colors duration-150 hover:text-slate-900"
            >
              Verify No-Dues
            </Link>
          </nav>

          <a
            href="#access"
            className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-medium text-white transition-opacity duration-150 hover:opacity-95"
          >
            <span>Sign in</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      {/* Light Gradient Mesh Hero + Interactive Non-Static Visual */}
      <section className="bg-hero-mesh pt-10 pb-14 sm:pt-14 sm:pb-18">
        <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="animate-fade-up text-3xl font-semibold tracking-[-0.02em] leading-[1.15] text-slate-900 sm:text-4xl">
              Smart campus lab inventory and instant No-Dues clearance
            </h1>
            <p className="animate-fade-up-delay-1 mx-auto mt-3.5 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-[15px]">
              Replace paper hardware logbooks with live availability forecasting, compatible part
              substitutions, academic priority triage, and verifiable clearance records.
            </p>

            <div className="animate-fade-up-delay-2 mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => handleDemoLogin("STUDENT")}
                disabled={demoLoading !== null || loading}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-xs transition-transform duration-150 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
              >
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                <span>{demoLoading === "STUDENT" ? "Signing in..." : "Enter Student Demo"}</span>
              </button>

              <button
                type="button"
                onClick={() => handleDemoLogin("ADMIN")}
                disabled={demoLoading !== null || loading}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 shadow-2xs transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-60"
              >
                <Wrench className="h-4 w-4 text-blue-600" aria-hidden="true" />
                <span>{demoLoading === "ADMIN" ? "Signing in..." : "Enter Lab Admin Demo"}</span>
              </button>
            </div>
          </div>

          <div className="animate-fade-up-delay-2">
            <LabFlowVisual />
          </div>
        </div>
      </section>

      <main>
        {/* Problem Section */}
        <section id="problem" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-18">
          <div className="max-w-xl space-y-2">
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              Why paper lab registers slow everyone down
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Manual sign-out sheets break down when project deadlines overlap across departments.
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {PROBLEMS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-slate-200/80 bg-white p-6 transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-blue-200"
                >
                  <div
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${item.tone}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-[15px] font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.detail}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Workflow Section */}
        <section id="workflow" className="border-t border-b border-slate-200/80 bg-white/80 py-14 lg:py-18">
          <div className="mx-auto max-w-5xl space-y-7 px-4 sm:px-6">
            <div className="max-w-xl space-y-2">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                How LabSync works end to end
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Select a stage to see how student bookings connect to lab approvals and No-Dues.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Workflow stages"
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-50/90 p-1.5 sm:grid-cols-4"
            >
              {WORKFLOW_ITEMS.map((item) => {
                const active = activeWorkflow === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveWorkflow(item.id)}
                    className={`cursor-pointer rounded-lg px-3.5 py-2 text-left text-[13px] font-medium transition-colors duration-150 ${
                      active
                        ? "bg-white text-blue-700 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-subtle-wash p-6 sm:p-8">
              <h3 className="text-base font-semibold text-slate-900">{currentWorkflow.heading}</h3>
              <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-slate-600">
                {currentWorkflow.summary}
              </p>
              <ul className="mt-4 space-y-2">
                {currentWorkflow.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2 text-sm text-slate-700">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Sign In / Sign Up & Demo Section */}
        <section id="access" className="mx-auto max-w-5xl space-y-7 px-4 py-14 sm:px-6 lg:py-18">
          <div className="max-w-xl space-y-2">
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              Try the demo or sign in
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Use one-click demo access for Student or Lab Admin, or sign in with college
              credentials.
            </p>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            <div className="space-y-3.5 lg:col-span-5">
              <button
                type="button"
                onClick={() => handleDemoLogin("STUDENT")}
                disabled={demoLoading !== null || loading}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 p-4 text-left text-white shadow-xs transition-transform duration-150 hover:-translate-y-0.5 disabled:opacity-60"
              >
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {demoLoading === "STUDENT" ? "Signing in..." : "Enter Student Demo"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[13px] text-blue-100">Aarav Sharma · Student Portal</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => handleDemoLogin("ADMIN")}
                disabled={demoLoading !== null || loading}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left text-slate-800 transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-blue-200 disabled:opacity-60"
              >
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Wrench className="h-4 w-4 text-blue-600" aria-hidden="true" />
                    <span>
                      {demoLoading === "ADMIN" ? "Signing in..." : "Enter Lab Admin Demo"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[13px] text-slate-500">
                    Prof. Vikram Kulkarni · Lab Admin
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              </button>

              <Link
                href="/verify"
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-sm font-medium text-slate-700 transition-colors duration-150 hover:border-emerald-200 hover:bg-emerald-50/40"
              >
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Verify a No-Dues certificate
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
              <div
                className="mb-5 flex rounded-lg border border-slate-200 bg-slate-50 p-1"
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
                      ? "bg-white text-slate-900 shadow-2xs"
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
                      ? "bg-white text-slate-900 shadow-2xs"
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
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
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
                          className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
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
                          className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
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
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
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
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || demoLoading !== null}
                  className="w-full cursor-pointer rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 disabled:opacity-60"
                >
                  {loading
                    ? "Authenticating..."
                    : mode === "login"
                      ? "Sign in to portal"
                      : "Create student account"}
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 text-sm text-slate-500 sm:px-6">
          <div className="flex items-center gap-2 font-medium text-slate-900">
            <Cpu className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <span>LabSync</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#problem" className="hover:text-slate-900">
              Problem
            </a>
            <a href="#workflow" className="hover:text-slate-900">
              Workflow
            </a>
            <Link href="/verify" className="hover:text-slate-900">
              Verify No-Dues
            </Link>
            <a href="#access" className="font-medium text-blue-600 hover:text-blue-700">
              Sign in
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
