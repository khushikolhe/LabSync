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
  CalendarClock,
  GitCompareArrows,
  AlertTriangle,
  CheckCircle2,
  PackageX,
  Clock,
  Terminal,
} from "lucide-react";

type RackPreviewId = "esp32" | "dht11" | "fluke";

const RACK_ITEMS: {
  id: RackPreviewId;
  sku: string;
  name: string;
  voltage: string;
  iface: string;
  statusLabel: string;
  statusTone: "emerald" | "amber" | "red";
  summary: string;
  detailTitle: string;
  detailLines: string[];
  forecast: number[];
}[] = [
  {
    id: "esp32",
    sku: "MCU-ESP32-W32",
    name: "ESP32-WROOM-32 DevKit",
    voltage: "3.3V",
    iface: "GPIO/WiFi/BLE",
    statusLabel: "12 Available",
    statusTone: "emerald",
    summary: "Rack A1 · Bin 03 · Ready for date-window booking",
    detailTitle: "Priority Contention Guard (<20% Stock)",
    detailLines: [
      "Final Year Project (+50) & Lab Exam (+45) automatically rank above Hobby Club (+10) when stock tightens.",
      "Atomic prisma.$transaction locks prevent overlapping exam-week double bookings.",
    ],
    forecast: [85, 85, 70, 70, 90, 90, 95, 95, 95, 100, 100, 100, 100, 100],
  },
  {
    id: "dht11",
    sku: "SENS-DHT11",
    name: "DHT11 Temp & Humidity Sensor",
    voltage: "3.3V-5V",
    iface: "Digital",
    statusLabel: "Out of Stock -> Auto-Suggest: BME280",
    statusTone: "amber",
    summary: "Rack B2 · Tray 01 · 0 of 6 free in requested window",
    detailTitle: "Rule-Based Substitution Engine",
    detailLines: [
      "DHT22 Precision Sensor (100% match): 3.3V-5V, Digital, 6 free.",
      "BME280 Environmental Sensor (75% match): 3.3V logic only — use a level shifter with 5V boards.",
    ],
    forecast: [18, 18, 18, 18, 60, 80, 80, 100, 100, 100, 100, 100, 100, 100],
  },
  {
    id: "fluke",
    sku: "TEST-FLUKE115",
    name: "Fluke 115 Digital Multimeter",
    voltage: "9V Battery",
    iface: "Probe",
    statusLabel: "1 Overdue Held",
    statusTone: "red",
    summary: "Cabinet E1 · Shelf 01 · Overdue hold blocks phantom stock",
    detailTitle: "Overdue Risk & No-Dues Sync",
    detailLines: [
      "Overdue ISSUED units stay held across all future dates until physically returned.",
      "Damaged or missing returns trigger a DamageFlag hold until resolved by Lab Admin.",
    ],
    forecast: [80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80],
  },
];

const PROBLEM_CARDS = [
  {
    num: "01",
    title: "Lost Hardware",
    icon: PackageX,
    accent: "text-red-400 border-red-500/20 bg-red-500/10",
    detail:
      "Paper logbooks leave microcontrollers, sensors, and multimeters untracked at semester end without condition history or accountability.",
  },
  {
    num: "02",
    title: "Exam-Week Conflicts",
    icon: AlertTriangle,
    accent: "text-amber-400 border-amber-500/20 bg-amber-500/10",
    detail:
      "Without date-window forecasting or priority rules, hobby builds consume scarce hardware needed for Final Year Projects and lab exams.",
  },
  {
    num: "03",
    title: "Manual Clearance Delays",
    icon: Clock,
    accent: "text-cyan-400 border-cyan-500/20 bg-cyan-500/10",
    detail:
      "Lab assistants flip through months of registers before signing No-Dues forms, delaying student clearances during graduation week.",
  },
];

type WorkflowKey = "forecasting" | "substitution" | "priority" | "nodues";

const WORKFLOW_TABS: { id: WorkflowKey; num: string; label: string }[] = [
  { id: "forecasting", num: "01", label: "Stock Forecasting" },
  { id: "substitution", num: "02", label: "Part Substitution" },
  { id: "priority", num: "03", label: "Priority Triage" },
  { id: "nodues", num: "04", label: "Return & No-Dues" },
];

export function AuthPortal() {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [selectedRack, setSelectedRack] = useState<RackPreviewId>("dht11");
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

  const activeRackItem = RACK_ITEMS.find((r) => r.id === selectedRack) ?? RACK_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100">
      {/* Minimal Single-Line Header */}
      <header
        className={`sticky top-0 z-40 transition-[background-color,border-color] duration-200 ${
          scrolled
            ? "border-b border-slate-800 bg-[#090D16]/95 backdrop-blur-md"
            : "border-b border-transparent bg-[#090D16]/75 backdrop-blur-xs"
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/15 text-cyan-400">
              <Cpu className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-xl font-bold tracking-tight text-white">LabSync</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
            <a
              href="#problem"
              className="text-sm font-medium text-slate-300 transition-colors duration-150 hover:text-cyan-400"
            >
              Problem
            </a>
            <a
              href="#workflow"
              className="text-sm font-medium text-slate-300 transition-colors duration-150 hover:text-cyan-400"
            >
              Workflow
            </a>
            <a
              href="#preview"
              className="text-sm font-medium text-slate-300 transition-colors duration-150 hover:text-cyan-400"
            >
              Live Preview
            </a>
            <Link
              href="/verify"
              className="text-sm font-medium text-slate-300 transition-colors duration-150 hover:text-emerald-400"
            >
              Verify No-Dues
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="#access"
              className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-[background-color,transform] duration-150 hover:-translate-y-0.5 hover:bg-cyan-400"
            >
              <span>Launch Demo</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section with Circuit Dot-Grid & Dual Immediate Demo CTAs */}
      <section className="bg-circuit-grid relative overflow-hidden pt-12 pb-16 sm:pt-16 sm:pb-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-4xl text-center">
            <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-slate-700/80 bg-[#111827] px-3.5 py-1.5 text-[13px] font-medium text-slate-200">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span className="font-mono text-cyan-300">Campus Hardware &amp; Clearance OS</span>
            </div>

            <h1 className="animate-fade-up-delay-1 mt-6 text-4xl font-bold tracking-[-0.03em] leading-[1.06] text-white sm:text-5xl lg:text-6xl">
              Precision campus lab inventory and automated No-Dues clearance
            </h1>

            <p className="animate-fade-up-delay-2 mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
              Replace paper registers with 14-day stock forecasting, rule-based part substitutions,
              academic priority triage, and live-verified clearance records.
            </p>

            {/* Dual Immediate Action Buttons */}
            <div className="animate-fade-up-delay-3 mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => handleDemoLogin("STUDENT")}
                disabled={demoLoading !== null || loading}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-cyan-500 px-5 py-3.5 text-sm font-semibold text-slate-950 transition-[background-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-cyan-400 hover:shadow-[0_0_24px_rgba(6,182,212,0.28)] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-60 sm:text-base"
              >
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {demoLoading === "STUDENT" ? "Signing in..." : "Enter Student Demo"}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => handleDemoLogin("ADMIN")}
                disabled={demoLoading !== null || loading}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-[#111827] px-5 py-3.5 text-sm font-semibold text-slate-100 transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 hover:border-emerald-500/50 hover:bg-slate-800/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-60 sm:text-base"
              >
                <Wrench className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>
                  {demoLoading === "ADMIN" ? "Signing in..." : "Enter Lab Admin Demo"}
                </span>
              </button>
            </div>
          </div>

          {/* Interactive Glassmorphic Component Rack Preview */}
          <div
            id="preview"
            className="animate-fade-up-delay-3 mx-auto mt-12 max-w-5xl rounded-2xl border border-slate-800 bg-[#111827]/85 p-5 shadow-2xl backdrop-blur-md sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <Terminal className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                <span className="font-mono text-sm font-semibold text-slate-200">
                  Live Component Rack Preview
                </span>
                <span className="font-mono text-[13px] text-slate-400">
                  Click any component row to inspect rules
                </span>
              </div>

              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[13px] font-semibold text-emerald-300">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                No-Dues Status: CLEARED
              </div>
            </div>

            <div className="mt-5 grid gap-5 lg:grid-cols-12">
              {/* Interactive Rack Rows */}
              <div className="space-y-2.5 lg:col-span-7" role="listbox" aria-label="Sample hardware rack">
                {RACK_ITEMS.map((item) => {
                  const active = selectedRack === item.id;
                  const statusColor =
                    item.statusTone === "emerald"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : item.statusTone === "amber"
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                        : "border-red-500/30 bg-red-500/10 text-red-300";

                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => setSelectedRack(item.id)}
                      className={`flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-left transition-[border-color,background-color,transform] duration-150 ${
                        active
                          ? "border-cyan-500/60 bg-cyan-500/5"
                          : "border-slate-800 bg-[#090D16]/70 hover:border-slate-700 hover:bg-[#090D16]"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[13px] font-semibold text-cyan-400">
                            {item.sku}
                          </span>
                          <span className="font-mono text-[13px] text-slate-400">
                            {item.voltage} · {item.iface}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-white">{item.name}</p>
                        <p className="text-[13px] text-slate-400">{item.summary}</p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-3 py-1 font-mono text-[13px] font-semibold ${statusColor}`}
                      >
                        {item.statusLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Inspector Panel */}
              <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#090D16] p-5 lg:col-span-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[13px] font-semibold text-cyan-400">
                      {activeRackItem.sku}
                    </span>
                    <span className="font-mono text-[13px] text-slate-400">
                      {activeRackItem.voltage} · {activeRackItem.iface}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-white">{activeRackItem.detailTitle}</h2>
                  <ul className="space-y-2 text-sm leading-relaxed text-slate-300">
                    {activeRackItem.detailLines.map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                          aria-hidden="true"
                        />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 space-y-1.5 border-t border-slate-800 pt-4">
                  <div className="flex items-center justify-between font-mono text-[13px] text-slate-400">
                    <span>14-Day Forecast</span>
                    <span className="text-slate-200">{activeRackItem.name}</span>
                  </div>
                  <div className="flex h-7 items-end gap-1 rounded-lg border border-slate-800 bg-[#111827] px-2 py-1">
                    {activeRackItem.forecast.map((h, i) => (
                      <div
                        key={i}
                        className={`flex-1 rounded-[2px] transition-[height,background-color] duration-200 ${
                          h <= 25
                            ? "bg-red-500/80"
                            : h <= 70
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                        }`}
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main>
        {/* Problem Section: 3-Card Bento Grid with Monospace Tags */}
        <section id="problem" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="max-w-2xl space-y-2.5">
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Why manual lab registers fail during peak semester weeks
            </h2>
            <p className="max-w-[65ch] text-base leading-relaxed text-slate-400">
              Paper sign-out sheets break down when hundreds of students borrow sensors,
              microcontrollers, and measurement tools simultaneously.
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {PROBLEM_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.num}
                  className="group rounded-2xl border border-slate-800 bg-[#111827] p-6 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-cyan-500/40 hover:shadow-[0_12px_30px_rgba(6,182,212,0.08)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-cyan-400">{card.num}</span>
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-lg border ${card.accent}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-white">{card.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{card.detail}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Interactive Workflow Explorer */}
        <section id="workflow" className="border-t border-b border-slate-800 bg-[#0D1320] py-16 lg:py-20">
          <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
            <div className="max-w-3xl space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                End-to-end automated lab workflow
              </h2>
              <p className="max-w-[65ch] text-base leading-relaxed text-slate-400">
                Inspect each deterministic engine from date-window reservation to public No-Dues
                verification.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="LabSync workflow stages"
              className="grid grid-cols-1 gap-1.5 rounded-xl border border-slate-800 bg-[#090D16] p-1.5 sm:grid-cols-2 lg:grid-cols-4"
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
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-4 py-2.5 text-left text-sm font-semibold transition-[background-color,color] duration-150 ${
                      isActive
                        ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/40"
                        : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
                    }`}
                  >
                    <span className="font-mono text-[13px] text-cyan-400">{tab.num}</span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6 sm:p-8">
              {activeWorkflow === "forecasting" && (
                <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                  <div className="space-y-4 lg:col-span-6">
                    <div className="flex items-center gap-2.5 text-cyan-400">
                      <CalendarClock className="h-5 w-5" aria-hidden="true" />
                      <h3 className="text-lg font-bold text-white">
                        Date-window forecasting and overdue protection
                      </h3>
                    </div>
                    <p className="max-w-[65ch] text-sm leading-relaxed text-slate-300">
                      Students pick Needed From and Return By dates before reserving. LabSync
                      evaluates day-by-day commitments across pending, approved, and issued loans
                      inside atomic database transactions.
                    </p>
                    <ul className="space-y-2 text-sm text-slate-300">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        <span>Usable stock automatically subtracts damaged or missing units.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        <span>
                          Overdue issued loans remain held indefinitely until physically returned.
                        </span>
                      </li>
                    </ul>
                  </div>

                  <div className="space-y-4 rounded-xl border border-slate-800 bg-[#090D16] p-5 lg:col-span-6">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-mono text-[13px] text-cyan-400">TEST-FLUKE115</p>
                        <p className="text-base font-semibold text-white">
                          Fluke 115 Digital Multimeter
                        </p>
                      </div>
                      <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-0.5 font-mono text-[13px] font-semibold text-emerald-300">
                        5/6 Free
                      </span>
                    </div>
                    <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[13px] text-red-300">
                      1 overdue unit held in the field; excluded from future restock dates until
                      logged back in.
                    </div>
                  </div>
                </div>
              )}

              {activeWorkflow === "substitution" && (
                <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                  <div className="space-y-4 lg:col-span-6">
                    <div className="flex items-center gap-2.5 text-cyan-400">
                      <GitCompareArrows className="h-5 w-5" aria-hidden="true" />
                      <h3 className="text-lg font-bold text-white">
                        Rule-based compatible hardware substitution
                      </h3>
                    </div>
                    <p className="max-w-[65ch] text-sm leading-relaxed text-slate-300">
                      When an item like DHT11 has zero units free in the chosen window, LabSync
                      ranks in-stock alternatives by category (+50), voltage match (+25/+15), and
                      interface protocol (+25/+10).
                    </p>
                    <ul className="space-y-2 text-sm text-slate-300">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        <span>One-click substitute swap inside the reservation modal.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        <span>Explicit voltage and level-shifter safety warnings surfaced inline.</span>
                      </li>
                    </ul>
                  </div>

                  <div className="space-y-3 rounded-xl border border-slate-800 bg-[#090D16] p-5 lg:col-span-6">
                    <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                      <div>
                        <p className="text-sm font-semibold text-white">DHT22 Precision Sensor</p>
                        <p className="font-mono text-[13px] text-slate-300">
                          SENS-DHT22 · 3.3V-5V · Digital
                        </p>
                      </div>
                      <span className="font-mono text-[13px] font-semibold text-emerald-300">
                        100% Match
                      </span>
                    </div>
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-white">BME280 Environmental</p>
                        <span className="font-mono text-[13px] font-semibold text-amber-300">
                          75% Match
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[13px] text-amber-200">
                        3.3V only; use bidirectional level shifter on 5V boards.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeWorkflow === "priority" && (
                <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                  <div className="space-y-4 lg:col-span-6">
                    <div className="flex items-center gap-2.5 text-amber-400">
                      <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                      <h3 className="text-lg font-bold text-white">
                        Academic priority and low-stock contention triage
                      </h3>
                    </div>
                    <p className="max-w-[65ch] text-sm leading-relaxed text-slate-300">
                      Requests compute a deterministic 0 to 100 priority score from academic purpose
                      and deadline proximity. When usable stock drops below 20%, academic requests
                      receive a +20 contention boost.
                    </p>
                    <ul className="space-y-2 text-sm text-slate-300">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        <span>Final Year Project (+50) and Lab Exam (+45) outrank Hobby Club (+10).</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        <span>Clear contention explanations displayed in the Admin queue.</span>
                      </li>
                    </ul>
                  </div>

                  <div className="space-y-3 rounded-xl border border-slate-800 bg-[#090D16] p-5 lg:col-span-6">
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-white">
                          Priya Patel · Final Year Project
                        </span>
                        <span className="font-mono text-[13px] font-bold text-amber-300">
                          95 / 100
                        </span>
                      </div>
                      <p className="mt-1 text-[13px] text-amber-200">
                        Critical contention (&lt;20% ESP32 stock): ranked above Hobby Club.
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-800 p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-200">
                          Rohan Verma · Hobby Club
                        </span>
                        <span className="font-mono text-[13px] font-semibold text-slate-400">
                          35 / 100
                        </span>
                      </div>
                      <p className="mt-1 text-[13px] text-slate-400">
                        Hobby Club (+10), deadline (+25)
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeWorkflow === "nodues" && (
                <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                  <div className="space-y-4 lg:col-span-6">
                    <div className="flex items-center gap-2.5 text-emerald-400">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                      <h3 className="text-lg font-bold text-white">
                        Return inspection, damage holds, and live No-Dues
                      </h3>
                    </div>
                    <p className="max-w-[65ch] text-sm leading-relaxed text-slate-300">
                      Lab Admins inspect returns as Returned Good, Damaged, or Missing. Damaged
                      returns create an account hold until settled. Once active loans and holds hit
                      zero, a verifiable Reference ID clears automatically.
                    </p>
                    <ul className="space-y-2 text-sm text-slate-300">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        <span>Live check: 0 active loans + 0 unresolved damage flags.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        <span>Faculty verify any Reference ID publicly at /verify.</span>
                      </li>
                    </ul>
                  </div>

                  <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-[#090D16] p-5 lg:col-span-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-mono text-[13px] text-slate-400">
                          ND-2026-CS2026042-477494
                        </p>
                        <p className="text-base font-bold text-white">Cleared: No hardware dues</p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 font-mono text-[13px] font-semibold text-emerald-300">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                        VALID
                      </span>
                    </div>
                    <p className="text-[13px] text-slate-300">
                      Student: Aarav Sharma (CS2026-042) · 0 active loans · 0 unresolved holds.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Sign In / Sign Up & Demo Access */}
        <section id="access" className="mx-auto max-w-6xl space-y-8 px-4 py-16 sm:px-6 lg:py-20">
          <div className="max-w-3xl space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Launch a live demo or sign in with college credentials
            </h2>
            <p className="max-w-[65ch] text-base leading-relaxed text-slate-400">
              Jump directly into the Student or Lab Admin workspace with signed session cookies, or
              register a student account.
            </p>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            {/* Left: One-Click Demo Buttons */}
            <div className="space-y-4 lg:col-span-6">
              <button
                type="button"
                onClick={() => handleDemoLogin("STUDENT")}
                disabled={demoLoading !== null || loading}
                className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border border-cyan-500/40 bg-cyan-500 p-5 text-left text-slate-950 transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-cyan-400 hover:shadow-[0_0_24px_rgba(6,182,212,0.22)] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-60"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-base font-bold">
                    <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>
                      {demoLoading === "STUDENT"
                        ? "Signing in as Student..."
                        : "Enter Student Demo"}
                    </span>
                  </div>
                  <p className="font-mono text-[13px] font-medium text-slate-900">
                    Aarav Sharma · CS2026-042 · Catalog, Substitutions &amp; No-Dues
                  </p>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => handleDemoLogin("ADMIN")}
                disabled={demoLoading !== null || loading}
                className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-700 bg-[#111827] p-5 text-left text-white transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5 hover:border-emerald-500/50 hover:bg-slate-800/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-60"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-base font-bold">
                    <Wrench className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span>
                      {demoLoading === "ADMIN"
                        ? "Signing in as Admin..."
                        : "Enter Lab Admin Demo"}
                    </span>
                  </div>
                  <p className="font-mono text-[13px] text-slate-400">
                    Prof. Vikram Kulkarni · ECE · Priority Triage, Returns &amp; Holds
                  </p>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
              </button>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#111827] p-4">
                <div className="flex items-center gap-2.5 text-sm text-slate-300">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span>Need to verify a student&apos;s No-Dues Reference ID?</span>
                </div>
                <Link
                  href="/verify"
                  className="font-mono text-[13px] font-semibold text-cyan-400 hover:text-cyan-300"
                >
                  Open /verify -&gt;
                </Link>
              </div>
            </div>

            {/* Right: College Sign In / Student Sign Up Box */}
            <div className="rounded-xl border border-slate-800 bg-[#111827] p-6 lg:col-span-6">
              <div
                className="mb-5 flex rounded-lg border border-slate-800 bg-[#090D16] p-1"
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
                  className={`flex-1 cursor-pointer rounded-md py-2 text-sm font-semibold transition-colors duration-150 ${
                    mode === "login"
                      ? "bg-cyan-500 text-slate-950"
                      : "text-slate-400 hover:text-white"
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
                  className={`flex-1 cursor-pointer rounded-md py-2 text-sm font-semibold transition-colors duration-150 ${
                    mode === "register"
                      ? "bg-cyan-500 text-slate-950"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Student sign up
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300"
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
                        className="mb-1.5 block text-[13px] font-medium text-slate-300"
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
                        className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="rollNumber"
                          className="mb-1.5 block text-[13px] font-medium text-slate-300"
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
                          className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 font-mono text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="department"
                          className="mb-1.5 block text-[13px] font-medium text-slate-300"
                        >
                          Department
                        </label>
                        <input
                          id="department"
                          type="text"
                          required
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="email"
                    className="mb-1.5 block text-[13px] font-medium text-slate-300"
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
                    className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="mb-1.5 block text-[13px] font-medium text-slate-300"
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
                    className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || demoLoading !== null}
                  className="w-full cursor-pointer rounded-lg border border-slate-600 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:border-cyan-500/50 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 disabled:opacity-60"
                >
                  {loading
                    ? "Authenticating..."
                    : mode === "login"
                      ? "Sign in to portal"
                      : "Create student account"}
                </button>
              </form>

              <div className="mt-5 space-y-1 border-t border-slate-800 pt-4 font-mono text-[13px] text-slate-400">
                <p className="font-sans font-semibold text-slate-200">Demo accounts</p>
                <p>Student: aarav.sharma@labsync.edu / Student@123</p>
                <p>Admin: admin@labsync.edu / Admin@123</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800 bg-[#090D16]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-slate-400 sm:px-6">
          <div className="flex items-center gap-2 font-semibold text-white">
            <Cpu className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <span>LabSync</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#problem" className="hover:text-cyan-400">
              Problem
            </a>
            <a href="#workflow" className="hover:text-cyan-400">
              Workflow
            </a>
            <a href="#preview" className="hover:text-cyan-400">
              Live Preview
            </a>
            <Link href="/verify" className="hover:text-emerald-400">
              Verify No-Dues
            </Link>
            <a href="#access" className="font-medium text-cyan-400 hover:text-cyan-300">
              Launch Demo
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
