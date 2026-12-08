"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Cpu,
  ShieldCheck,
  ArrowRight,
  UserCheck,
  Wrench,
  CalendarClock,
  GitCompareArrows,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

const PROBLEMS = [
  {
    title: "Lost and unaccounted components",
    detail:
      "Manual paper sheets make semester-end audits slow and leave damaged or missing hardware untracked.",
  },
  {
    title: "Double-bookings during exam weeks",
    detail:
      "Students and lab assistants have no visibility into upcoming reservations or expected return dates.",
  },
  {
    title: "Wasted lab trips on empty shelves",
    detail:
      "Students discover a part is out of stock only at the counter, with no guidance on safe alternatives.",
  },
  {
    title: "End-of-semester No-Dues bottlenecks",
    detail:
      "Faculty must flip through months of registers before signing off graduation or exam clearance.",
  },
];

type WorkflowKey = "forecasting" | "substitution" | "priority" | "nodues";

const WORKFLOW_TABS: { id: WorkflowKey; label: string }[] = [
  { id: "forecasting", label: "1. Stock Forecasting" },
  { id: "substitution", label: "2. Part Substitution" },
  { id: "priority", label: "3. Priority Triage" },
  { id: "nodues", label: "4. Return & No-Dues" },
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

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-slate-900">
      {/* Seamless Sticky Navigation Bar */}
      <header
        className={`sticky top-0 z-40 transition-colors duration-150 ${
          scrolled
            ? "border-b border-slate-200 bg-white/95 backdrop-blur-xs"
            : "border-b border-transparent bg-[#EAF1FF]/90"
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Cpu className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">LabSync</span>
          </Link>

          <nav aria-label="Landing navigation" className="hidden items-center gap-6 md:flex">
            <a
              href="#problem"
              className="text-sm font-medium text-slate-700 transition-colors duration-150 hover:text-blue-600"
            >
              Problem
            </a>
            <a
              href="#workflows"
              className="text-sm font-medium text-slate-700 transition-colors duration-150 hover:text-blue-600"
            >
              Workflows
            </a>
            <a
              href="#portals"
              className="text-sm font-medium text-slate-700 transition-colors duration-150 hover:text-blue-600"
            >
              Portals
            </a>
            <Link
              href="/verify"
              className="text-sm font-medium text-slate-700 transition-colors duration-150 hover:text-blue-600"
            >
              Verify No-Dues
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/verify"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 md:hidden"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Verify
            </Link>
            <a
              href="#access"
              className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-blue-700"
            >
              <span className="sm:hidden">Sign in</span>
              <span className="hidden sm:inline">Sign in &amp; Demo</span>
            </a>
          </div>
        </div>
      </header>

      {/* Above-the-Fold Hero Bleeding Cleanly from y = 0 */}
      <section className="bg-gradient-to-b from-[#EAF1FF] via-[#F2F6FD] to-[#F4F7FB] pt-10 pb-14 sm:pt-14 sm:pb-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-4xl text-center">
            <h1 className="text-4xl font-bold tracking-[-0.03em] leading-[1.06] text-slate-900 sm:text-5xl lg:text-6xl">
              Smart campus lab lending and instant No-Dues clearance
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Replace paper hardware logbooks with 14-day stock forecasting, compatible part
              substitutions, academic priority triage, and verifiable clearance records.
            </p>
            <div className="mt-7 flex justify-center">
              <a
                href="#access"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 sm:text-base"
              >
                Launch live demo or sign in
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="mx-auto mt-10 max-w-5xl overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
            <div className="aspect-video w-full overflow-hidden bg-slate-100">
              <Image
                src="/images/hero-lab.jpg"
                alt="Sunlit engineering laboratory workbench with microcontrollers, breadboard, temperature sensors, jumper wires, and digital multimeter"
                width={1376}
                height={768}
                priority
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <main>
        {/* Below Fold Section 1: Problem Statement (Asymmetric Editorial Split) */}
        <section id="problem" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="space-y-6 lg:col-span-6">
              <div className="space-y-2.5">
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  Why manual lab registers break down every semester
                </h2>
                <p className="max-w-[65ch] text-base leading-relaxed text-slate-600">
                  Engineering and science labs lend microcontrollers, sensors, multimeters, and
                  drivers to hundreds of students. Paper logs fail as soon as project deadlines
                  overlap.
                </p>
              </div>

              <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                {PROBLEMS.map((item) => (
                  <div key={item.title} className="py-4">
                    <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                    <p className="mt-1 max-w-[65ch] text-sm leading-relaxed text-slate-600">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="aspect-[3/2] w-full overflow-hidden bg-slate-100">
                  <Image
                    src="/images/lab-storage.jpg"
                    alt="Modular laboratory component trays holding microcontrollers, ultrasonic sensors, temperature modules, and OLED displays"
                    width={1200}
                    height={800}
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
              <p className="text-sm text-slate-600">
                Every lab component in LabSync is tracked by SKU, operating voltage, interface
                protocol, rack location, and live return status.
              </p>
            </div>
          </div>
        </section>

        {/* Below Fold Section 2: Interactive Workflow & Feature Explorer */}
        <section id="workflows" className="border-t border-b border-slate-200 bg-white py-14 lg:py-20">
          <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
            <div className="max-w-3xl space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                How LabSync works from request to clearance
              </h2>
              <p className="max-w-[65ch] text-base leading-relaxed text-slate-600">
                Inspect each automated stage below. Every decision uses transparent, deterministic
                rules rather than opaque guesswork.
              </p>
            </div>

            {/* Connected Segmented Tab Strip */}
            <div
              role="tablist"
              aria-label="LabSync workflow stages"
              className="grid grid-cols-1 gap-1 rounded-xl border border-slate-200 bg-[#F4F7FB] p-1.5 sm:grid-cols-2 lg:grid-cols-4"
            >
              {WORKFLOW_TABS.map((tab) => {
                const isActive = activeWorkflow === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveWorkflow(tab.id)}
                    className={`cursor-pointer rounded-lg px-4 py-2.5 text-left text-sm font-semibold transition-colors duration-150 ${
                      isActive
                        ? "bg-white text-blue-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Stage Panel */}
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8">
              {activeWorkflow === "forecasting" && (
                <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                  <div className="space-y-4 lg:col-span-6">
                    <div className="flex items-center gap-2.5 text-blue-700">
                      <CalendarClock className="h-5 w-5" aria-hidden="true" />
                      <h3 className="text-lg font-bold text-slate-900">
                        Date-window forecasting and overdue protection
                      </h3>
                    </div>
                    <p className="max-w-[65ch] text-sm leading-relaxed text-slate-600">
                      Students select a Needed From and Return By date range before booking. LabSync
                      evaluates day-by-day commitments across pending, approved, and issued loans
                      inside an atomic database transaction to prevent double-bookings.
                    </p>
                    <ul className="space-y-2 text-sm text-slate-700">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        <span>Usable stock automatically excludes damaged or missing units.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        <span>
                          Overdue issued loans remain held across all future forecast dates until
                          physically returned.
                        </span>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 lg:col-span-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[13px] font-medium text-slate-500">
                          TEST-FLUKE115 · Test &amp; Measurement
                        </p>
                        <p className="text-base font-semibold text-slate-900">
                          Fluke 115 Digital Multimeter
                        </p>
                      </div>
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-[13px] font-semibold tabular-nums text-emerald-800">
                        5/6 free
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[13px] text-slate-600">
                        <span>14-day projected availability</span>
                        <span className="tabular-nums font-medium text-slate-900">
                          1 overdue unit held
                        </span>
                      </div>
                      <div className="flex h-7 items-end gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1">
                        {[83, 83, 83, 83, 83, 83, 83, 83, 83, 83, 83, 83, 83, 83].map((h, i) => (
                          <div
                            key={i}
                            className="flex-1 rounded-[2px] bg-emerald-500"
                            style={{ height: `${h}%` }}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-800">
                      Overdue protection active: 1 overdue unit stays locked across future dates
                      until Lab Admin logs return inspection.
                    </p>
                  </div>
                </div>
              )}

              {activeWorkflow === "substitution" && (
                <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                  <div className="space-y-4 lg:col-span-6">
                    <div className="flex items-center gap-2.5 text-blue-700">
                      <GitCompareArrows className="h-5 w-5" aria-hidden="true" />
                      <h3 className="text-lg font-bold text-slate-900">
                        Rule-based compatible hardware substitution
                      </h3>
                    </div>
                    <p className="max-w-[65ch] text-sm leading-relaxed text-slate-600">
                      When a requested component like DHT11 has zero free units for the chosen
                      dates, LabSync automatically ranks in-stock alternatives by category (+50),
                      voltage compatibility (+25/+15), and interface protocol (+25/+10).
                    </p>
                    <ul className="space-y-2 text-sm text-slate-700">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        <span>One-click swap inside the reservation modal.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        <span>
                          Surfaces hardware safety warnings, such as 3.3V level-shifter notes.
                        </span>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 lg:col-span-6">
                    <div className="border-b border-slate-200 pb-3">
                      <p className="text-[13px] font-medium text-amber-800">
                        DHT11 unavailable (0 of 6 free in window)
                      </p>
                      <p className="text-sm font-semibold text-slate-900">
                        Ranked compatible in-stock alternatives
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3.5">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          DHT22 Precision Sensor{" "}
                          <span className="text-[13px] font-semibold text-emerald-700">
                            (100% match)
                          </span>
                        </p>
                        <p className="text-[13px] text-slate-600">
                          Sensors · 3.3V-5V · Digital · Direct pin upgrade
                        </p>
                      </div>
                      <span className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-[13px] font-semibold text-white">
                        6 free
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3.5 space-y-1">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-slate-900">
                          BME280 Environmental Sensor{" "}
                          <span className="text-[13px] font-semibold text-emerald-700">
                            (75% match)
                          </span>
                        </p>
                        <span className="shrink-0 text-[13px] font-semibold text-emerald-700">
                          4 free
                        </span>
                      </div>
                      <p className="text-[13px] text-amber-800">
                        Note: 3.3V logic only; use a bidirectional level shifter with 5V boards.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeWorkflow === "priority" && (
                <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                  <div className="space-y-4 lg:col-span-6">
                    <div className="flex items-center gap-2.5 text-amber-700">
                      <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                      <h3 className="text-lg font-bold text-slate-900">
                        Academic priority and low-stock contention triage
                      </h3>
                    </div>
                    <p className="max-w-[65ch] text-sm leading-relaxed text-slate-600">
                      Every request receives a deterministic 0 to 100 priority score based on
                      academic purpose and deadline proximity. When remaining usable stock drops
                      below 20%, LabSync flags critical contention for the Lab Admin.
                    </p>
                    <ul className="space-y-2 text-sm text-slate-700">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        <span>
                          Final Year Projects (+50) and Lab Exams (+45) outscore Hobby Club (+10).
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        <span>+20 contention weight applied automatically below 20% stock.</span>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 lg:col-span-6">
                    <p className="text-[13px] font-medium text-slate-500">
                      Admin Triage Queue example: ESP32-WROOM-32 DevKit
                    </p>
                    <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          Priya Patel · Final Year Project
                        </span>
                        <span className="text-[13px] font-bold tabular-nums text-amber-900">
                          Priority 95/100
                        </span>
                      </div>
                      <p className="text-[13px] text-red-700">
                        Critical contention (&lt;20% stock): prioritized above 1 Hobby Club request
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          Rohan Verma · Hobby Club
                        </span>
                        <span className="text-[13px] font-semibold tabular-nums text-slate-700">
                          Priority 35/100
                        </span>
                      </div>
                      <p className="text-[13px] text-slate-600">
                        Hobby Club (+10), upcoming deadline (+25)
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeWorkflow === "nodues" && (
                <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                  <div className="space-y-4 lg:col-span-6">
                    <div className="flex items-center gap-2.5 text-emerald-700">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                      <h3 className="text-lg font-bold text-slate-900">
                        Return inspections, holds, and live No-Dues verification
                      </h3>
                    </div>
                    <p className="max-w-[65ch] text-sm leading-relaxed text-slate-600">
                      Upon hardware return, Lab Admins log condition as Returned Good, Damaged, or
                      Missing. Damaged returns lock borrowing and create an unresolved hold until
                      settled. Once active loans and holds reach zero, a Reference ID clears
                      automatically.
                    </p>
                    <ul className="space-y-2 text-sm text-slate-700">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        <span>Eligible when active loans = 0 and unresolved damage flags = 0.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                        <span>Faculty verify any Reference ID live at /verify.</span>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 lg:col-span-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[13px] text-slate-500">Public clearance record</p>
                        <p className="text-base font-bold text-slate-900">
                          Cleared: No hardware dues
                        </p>
                      </div>
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-[13px] font-semibold text-emerald-800">
                        Valid
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-[13px]">
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="text-slate-500">Student</p>
                        <p className="font-semibold text-slate-900">Aarav Sharma (CS2026-042)</p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="text-slate-500">Reference ID</p>
                        <p className="font-semibold tabular-nums text-slate-900">
                          ND-2026-CS2026042-477494
                        </p>
                      </div>
                    </div>
                    <p className="text-[13px] text-emerald-800">
                      Verified against live database: 0 active loans and 0 unresolved holds.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Below Fold Section 3: Dedicated Portals Overview */}
        <section id="portals" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="max-w-3xl space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Three connected portals, one live inventory
            </h2>
            <p className="max-w-[65ch] text-base leading-relaxed text-slate-600">
              Every role sees focused navigation and clear explanations of what happens next.
            </p>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-3">
            <div className="border-t-2 border-blue-600 pt-5 space-y-2">
              <h3 className="text-base font-bold text-slate-900">Student Portal (/student)</h3>
              <p className="text-sm leading-relaxed text-slate-600">
                Search components by voltage or interface, check 14-day stock projections, swap
                out-of-stock parts in one click, track loan status, and access your Digital No-Dues
                Certificate.
              </p>
            </div>

            <div className="border-t-2 border-slate-400 pt-5 space-y-2">
              <h3 className="text-base font-bold text-slate-900">Lab Admin Console (/admin)</h3>
              <p className="text-sm leading-relaxed text-slate-600">
                Triage pending requests ranked by priority score, mark physical handovers, process
                return condition inspections, settle student damage holds, and manage inventory.
              </p>
            </div>

            <div className="border-t-2 border-emerald-600 pt-5 space-y-2">
              <h3 className="text-base font-bold text-slate-900">Public Verifier (/verify)</h3>
              <p className="text-sm leading-relaxed text-slate-600">
                Faculty and exam coordinators enter any student Reference ID to confirm real-time
                clearance status, active blockers, and printable verification details.
              </p>
            </div>
          </div>
        </section>

        {/* Below Fold Section 4: Demo Access & Sign In / Sign Up */}
        <section id="access" className="border-t border-slate-200 bg-white py-14 lg:py-20">
          <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
            <div className="max-w-3xl space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Try the interactive demo or sign in
              </h2>
              <p className="max-w-[65ch] text-base leading-relaxed text-slate-600">
                Use the one-click Student or Lab Admin accounts to explore live workflows
                immediately, or sign in with college credentials.
              </p>
            </div>

            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              {/* Left: Preserved One-Click Demo Buttons */}
              <div className="space-y-4 lg:col-span-6">
                <button
                  type="button"
                  onClick={() => handleDemoLogin("STUDENT")}
                  disabled={demoLoading !== null || loading}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border border-blue-600 bg-blue-600 p-5 text-left text-white transition-colors duration-150 hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:opacity-60"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-base font-semibold">
                      <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>
                        {demoLoading === "STUDENT"
                          ? "Signing in as Student..."
                          : "Enter Demo Student Portal"}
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
                  className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-300 bg-[#F8FAFC] p-5 text-left text-slate-900 transition-colors duration-150 hover:border-blue-300 hover:bg-blue-50/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-60"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
                      <Wrench className="h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
                      <span>
                        {demoLoading === "ADMIN"
                          ? "Signing in as Admin..."
                          : "Enter Demo Lab Admin"}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">
                      Prof. Vikram Kulkarni (ECE) · Triage requests, return checks, and holds
                    </p>
                  </div>
                  <ArrowRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                </button>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                  <div className="flex items-center gap-2.5 text-sm text-slate-700">
                    <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>Need to verify a student&apos;s clearance record directly?</span>
                  </div>
                  <Link
                    href="/verify"
                    className="text-sm font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Open Public Verifier
                  </Link>
                </div>
              </div>

              {/* Right: College Sign In / Student Registration Form */}
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 lg:col-span-6">
                <div
                  className="mb-5 flex rounded-lg border border-slate-200 bg-white p-1"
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
                        ? "bg-blue-600 text-white"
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
                        ? "bg-blue-600 text-white"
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

                <div className="mt-5 space-y-1 border-t border-slate-200 pt-4 text-[13px] text-slate-600">
                  <p className="font-semibold text-slate-800">Demo accounts</p>
                  <p className="tabular-nums">Student: aarav.sharma@labsync.edu / Student@123</p>
                  <p className="tabular-nums">Admin: admin@labsync.edu / Admin@123</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-[#F4F7FB]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-slate-600 sm:px-6">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Cpu className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <span>LabSync</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#problem" className="hover:text-slate-900">
              Problem
            </a>
            <a href="#workflows" className="hover:text-slate-900">
              Workflows
            </a>
            <a href="#portals" className="hover:text-slate-900">
              Portals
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
