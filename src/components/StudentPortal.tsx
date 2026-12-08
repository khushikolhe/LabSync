"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Cpu,
  ClipboardList,
  ShieldCheck,
  ShieldAlert,
  Search,
  AlertTriangle,
  CheckCircle2,
  GitCompareArrows,
  Calendar,
  MapPin,
  X,
  ArrowRight,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import type { SessionUser } from "@/lib/session-token";
import type { DailyForecastPoint, WindowAvailabilityResult } from "@/lib/domain/forecasting";
import type { SubstitutionMatch } from "@/lib/domain/substitution";
import { COMPONENT_CATEGORIES, INTERFACE_TYPES, PURPOSE_CATEGORIES } from "@/lib/validation";
import { DashboardShell, type DashboardNavItem } from "./DashboardShell";
import { ForecastStrip } from "./ForecastStrip";
import { StatusBadge } from "./StatusBadge";

interface CatalogItem {
  id: string;
  name: string;
  sku: string;
  category: string;
  voltageRange: string;
  interfaceType: string;
  compatibilityNotes: string;
  totalStock: number;
  damagedStock: number;
  usableStock: number;
  availableToday: number;
  location: string;
  description: string;
  windowAvailability: WindowAvailabilityResult;
  forecast14d: DailyForecastPoint[];
  substitutions: SubstitutionMatch[];
}

interface StudentRequestItem {
  id: string;
  componentId: string;
  quantity: number;
  purposeCategory: string;
  purposeDetail: string;
  neededFrom: string;
  returnDate: string;
  status: string;
  priorityScore: number;
  priorityReason: string;
  adminNote: string | null;
  isOverdue: boolean;
  createdAt: string;
  component: {
    id: string;
    name: string;
    sku: string;
    category: string;
    voltageRange: string;
    interfaceType: string;
    location: string;
  };
}

interface DamageHoldItem {
  id: string;
  severity: string;
  notes: string;
  status: string;
  quantityDamaged: number;
  resolutionNote: string | null;
  createdAt: string;
  component: {
    id: string;
    name: string;
    sku: string;
  };
}

interface NoDuesPayload {
  evaluation: {
    isEligible: boolean;
    activeLoansCount: number;
    pendingRequestsCount: number;
    unresolvedDamageFlagsCount: number;
    blockers: string[];
    advisories: string[];
  };
  certificate: {
    referenceId: string;
    issuedAt: string;
    isValid: boolean;
  } | null;
}

type StudentTab = "overview" | "catalog" | "requests" | "nodues";

function getIsoDateOffset(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const PURPOSE_OPTIONS: { value: (typeof PURPOSE_CATEGORIES)[number]; label: string }[] = [
  { value: "FINAL_YEAR_PROJECT", label: "Final Year Project (Highest Priority)" },
  { value: "COURSE_LAB_EXAM", label: "Course Lab Exam" },
  { value: "CAPSTONE_PROJECT", label: "Capstone / Mini-Project" },
  { value: "RESEARCH", label: "Faculty / Student Research" },
  { value: "HOBBY_CLUB", label: "Hobby / Robotics Club" },
];

const PURPOSE_LABELS: Record<string, string> = {
  FINAL_YEAR_PROJECT: "Final Year Project",
  COURSE_LAB_EXAM: "Course Lab Exam",
  CAPSTONE_PROJECT: "Capstone Project",
  RESEARCH: "Research",
  HOBBY_CLUB: "Hobby Club",
};

const TAB_META: Record<StudentTab, { title: string; description: string }> = {
  overview: {
    title: "Student Overview",
    description:
      "Track your active hardware loans, Digital No-Dues status, and recent activity.",
  },
  catalog: {
    title: "Hardware Catalog & Forecasting",
    description:
      "Check date-window availability, inspect 14-day stock projections, and swap out-of-stock parts.",
  },
  requests: {
    title: "My Loans & Requests",
    description:
      "Follow every booking from pending priority review through pickup, issue, and return.",
  },
  nodues: {
    title: "No-Dues Clearance & Holds",
    description:
      "View real-time clearance eligibility, your public verification ID, and any damage holds.",
  },
};

export function StudentPortal({ user }: { user: SessionUser }) {
  const [activeTab, setActiveTab] = useState<StudentTab>("overview");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [interfaceType, setInterfaceType] = useState("ALL");
  const [neededFrom, setNeededFrom] = useState(() => getIsoDateOffset(0));
  const [returnDate, setReturnDate] = useState(() => getIsoDateOffset(4));
  const [qtyFilter, setQtyFilter] = useState(1);

  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [requests, setRequests] = useState<StudentRequestItem[]>([]);
  const [holds, setHolds] = useState<DamageHoldItem[]>([]);
  const [noDues, setNoDues] = useState<NoDuesPayload | null>(null);

  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingPersonal, setLoadingPersonal] = useState(true);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [modalQty, setModalQty] = useState(1);
  const [purposeCategory, setPurposeCategory] =
    useState<(typeof PURPOSE_CATEGORIES)[number]>("CAPSTONE_PROJECT");
  const [purposeDetail, setPurposeDetail] = useState("");
  const [modalFrom, setModalFrom] = useState(neededFrom);
  const [modalTo, setModalTo] = useState(returnDate);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [conflictSubs, setConflictSubs] = useState<SubstitutionMatch[]>([]);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const fetchCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const params = new URLSearchParams({
        q: search,
        category,
        interfaceType,
        neededFrom,
        returnDate,
        qty: String(qtyFilter),
      });
      const res = await fetch(`/api/components?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setCatalog(data.items || []);
      }
    } finally {
      setLoadingCatalog(false);
    }
  }, [search, category, interfaceType, neededFrom, returnDate, qtyFilter]);

  const fetchPersonalData = useCallback(async () => {
    setLoadingPersonal(true);
    try {
      const [reqRes, ndRes] = await Promise.all([
        fetch("/api/requests"),
        fetch("/api/no-dues"),
      ]);
      if (reqRes.ok) {
        const reqData = await reqRes.json();
        setRequests(reqData.requests || []);
        setHolds(reqData.damageFlags || []);
      }
      if (ndRes.ok) {
        const ndData = await ndRes.json();
        setNoDues(ndData);
      }
    } finally {
      setLoadingPersonal(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCatalog();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchCatalog]);

  useEffect(() => {
    fetchPersonalData();
  }, [fetchPersonalData]);

  function openReserveModal(item: CatalogItem) {
    setSelectedItem(item);
    setModalQty(qtyFilter);
    setModalFrom(neededFrom);
    setModalTo(returnDate);
    setModalError(null);
    setConflictSubs(item.substitutions || []);
  }

  function jumpToCatalogDemo(queryText: string) {
    setSearch(queryText);
    setCategory("ALL");
    setInterfaceType("ALL");
    setActiveTab("catalog");
  }

  function switchToSubstitute(sub: SubstitutionMatch) {
    const matchInCatalog = catalog.find((c) => c.id === sub.component.id);
    if (matchInCatalog) {
      setSelectedItem(matchInCatalog);
      setConflictSubs([]);
      setModalError(null);
    } else {
      setSelectedItem({
        ...sub.component,
        usableStock: Math.max(0, sub.component.totalStock - sub.component.damagedStock),
        availableToday: sub.availableInWindow,
        description: "",
        windowAvailability: {
          canFulfill: true,
          usableStock: Math.max(0, sub.component.totalStock - sub.component.damagedStock),
          minAvailableInWindow: sub.availableInWindow,
          maxCommittedInWindow: 0,
          overdueBlockingQty: 0,
          nextAvailableDate: modalFrom,
        },
        forecast14d: [],
        substitutions: [],
      });
      setConflictSubs([]);
      setModalError(null);
    }
  }

  async function handleReserveSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedItem) return;
    setSubmitting(true);
    setModalError(null);

    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          componentId: selectedItem.id,
          quantity: modalQty,
          purposeCategory,
          purposeDetail,
          neededFrom: modalFrom,
          returnDate: modalTo,
        }),
      });
      const data = await res.json();

      if (res.status === 409 && data.error?.code === "INSUFFICIENT_STOCK") {
        setModalError(data.error.message);
        setConflictSubs(data.error.details?.substitutions || []);
        return;
      }

      if (!res.ok) {
        setModalError(data.error?.message || "Could not submit reservation.");
        return;
      }

      setSelectedItem(null);
      setPurposeDetail("");
      setBanner({
        type: "success",
        text: `Reserved ${modalQty}x ${selectedItem.name} (Priority Score: ${data.priority?.priorityScore}/100). Awaiting Lab Admin approval.`,
      });
      setActiveTab("requests");
      await Promise.all([fetchCatalog(), fetchPersonalData()]);
    } catch {
      setModalError("Network error while submitting request.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelRequest(id: string) {
    setCancellingId(id);
    setBanner(null);
    try {
      const res = await fetch(`/api/requests/${id}/cancel`, { method: "PATCH" });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error?.message || "Failed to cancel request." });
        return;
      }
      setBanner({ type: "success", text: "Pending request cancelled and reserved stock released." });
      await Promise.all([fetchCatalog(), fetchPersonalData()]);
    } finally {
      setCancellingId(null);
    }
  }

  const activeLoans = requests.filter((r) => r.status === "APPROVED" || r.status === "ISSUED");
  const pendingRequests = requests.filter((r) => r.status === "PENDING");
  const overdueLoans = activeLoans.filter((r) => r.isOverdue);
  const unresolvedHolds = holds.filter((h) => h.status === "UNRESOLVED");

  const navItems: DashboardNavItem[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "catalog", label: "Hardware Catalog", icon: Cpu, count: catalog.length || undefined },
    {
      id: "requests",
      label: "My Loans & Requests",
      icon: ClipboardList,
      count: activeLoans.length + pendingRequests.length || undefined,
    },
    {
      id: "nodues",
      label: "No-Dues & Holds",
      icon: ShieldCheck,
      count: unresolvedHolds.length || undefined,
      alert: unresolvedHolds.length > 0,
    },
  ];

  const meta = TAB_META[activeTab];

  return (
    <DashboardShell
      user={user}
      portalLabel="Student Portal"
      navItems={navItems}
      activeId={activeTab}
      onSelect={(id) => setActiveTab(id as StudentTab)}
      pageTitle={meta.title}
      pageDescription={meta.description}
      headerActions={
        <button
          type="button"
          onClick={() => Promise.all([fetchCatalog(), fetchPersonalData()])}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111827] px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors duration-150 hover:border-cyan-500/40 hover:text-white"
        >
          <RefreshCw className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      }
    >
      {banner && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-red-500/30 bg-red-500/10 text-red-200"
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
            className="cursor-pointer rounded p-1 hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {unresolvedHolds.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-red-200"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Borrowing paused: unresolved damage hold
              </h2>
              <p className="mt-0.5 text-[13px] text-red-200">
                Settle {unresolvedHolds.length} damage flag(s) with the Lab Admin to unlock new
                requests and restore No-Dues clearance.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("nodues")}
            className="cursor-pointer rounded-lg border border-red-500/40 bg-[#090D16] px-3 py-1.5 text-[13px] font-semibold text-red-300 hover:bg-red-500/20"
          >
            View hold details
          </button>
        </div>
      )}

      {/* VIEW 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <section aria-label="Clearance and loan summary" className="grid gap-4 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-800 bg-[#111827] p-6 lg:col-span-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-white">Digital No-Dues Clearance</h2>
                  {loadingPersonal || !noDues ? (
                    <p className="text-sm text-slate-400">Checking live database status...</p>
                  ) : noDues.evaluation.isEligible ? (
                    <>
                      <div className="flex items-center gap-2.5 text-emerald-400">
                        <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                        </span>
                        <span className="text-lg font-bold">Cleared: eligible for No-Dues</span>
                      </div>
                      <p className="text-sm text-slate-400">
                        0 active hardware loans and 0 unresolved damage holds.
                      </p>
                      <p className="font-mono text-[13px] font-medium tabular-nums text-cyan-300">
                        Ref: {noDues.certificate?.referenceId}
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 text-red-400">
                        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                        <span className="text-lg font-bold">Not cleared yet</span>
                      </div>
                      <p className="text-sm text-red-300">{noDues.evaluation.blockers[0]}</p>
                    </>
                  )}
                </div>

                {noDues?.certificate && (
                  <Link
                    href={`/verify/${encodeURIComponent(noDues.certificate.referenceId)}`}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors duration-150 ${
                      noDues.evaluation.isEligible
                        ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                        : "border border-slate-700 bg-[#090D16] text-slate-200 hover:border-slate-600"
                    }`}
                  >
                    {noDues.evaluation.isEligible ? "Open certificate" : "Check live status"}
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 lg:col-span-6">
              <button
                type="button"
                onClick={() => setActiveTab("requests")}
                className="cursor-pointer rounded-xl border border-slate-800 bg-[#111827] p-5 text-left transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-cyan-500/40"
              >
                <p className="text-[13px] font-medium text-slate-400">Active loans</p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
                  {loadingPersonal ? "0" : activeLoans.length}
                </p>
                <p className="mt-1 text-[13px] text-slate-400">Approved or issued</p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("requests")}
                className="cursor-pointer rounded-xl border border-slate-800 bg-[#111827] p-5 text-left transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-cyan-500/40"
              >
                <p className="text-[13px] font-medium text-slate-400">Pending review</p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-400">
                  {loadingPersonal ? "0" : pendingRequests.length}
                </p>
                <p className="mt-1 text-[13px] text-slate-400">Awaiting lab approval</p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("nodues")}
                className="cursor-pointer rounded-xl border border-slate-800 bg-[#111827] p-5 text-left transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-cyan-500/40"
              >
                <p className="text-[13px] font-medium text-slate-400">Overdue &amp; holds</p>
                <p
                  className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                    overdueLoans.length + unresolvedHolds.length > 0
                      ? "text-red-400"
                      : "text-emerald-400"
                  }`}
                >
                  {loadingPersonal ? "0" : overdueLoans.length + unresolvedHolds.length}
                </p>
                <p className="mt-1 text-[13px] text-slate-400">
                  {overdueLoans.length} overdue, {unresolvedHolds.length} holds
                </p>
              </button>
            </div>
          </section>

          {/* Guided Feature Shortcuts */}
          <section className="rounded-xl border border-slate-800 bg-[#111827] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-white">Quick feature shortcuts</h2>
                <p className="text-sm text-slate-400">
                  Jump directly to core LabSync workflows across stock forecasting, substitutions,
                  and No-Dues.
                </p>
              </div>
              <button
                type="button"
                onClick={() => jumpToCatalogDemo("")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-cyan-400"
              >
                Browse full catalog
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 divide-y divide-slate-800">
              <div className="flex flex-col justify-between gap-3 py-4 first:pt-0 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    <span className="mr-2 font-mono text-cyan-400">01</span>
                    Compatible part substitution (<span className="font-mono">DHT11</span>)
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-400">
                    When DHT11 is out of stock, LabSync recommends compatible DHT22 and BME280
                    alternatives with voltage notes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => jumpToCatalogDemo("DHT11")}
                  className="shrink-0 cursor-pointer rounded-lg border border-slate-700 bg-[#090D16] px-3.5 py-2 text-sm font-medium text-cyan-300 transition-colors duration-150 hover:border-cyan-500/50 hover:bg-cyan-500/10"
                >
                  View DHT11
                </button>
              </div>

              <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    <span className="mr-2 font-mono text-cyan-400">02</span>
                    Low-stock priority scoring (<span className="font-mono">ESP32</span>)
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-400">
                    Reserve ESP32 boards and see how academic tier and deadline urgency rank
                    competing requests.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => jumpToCatalogDemo("ESP32")}
                  className="shrink-0 cursor-pointer rounded-lg border border-slate-700 bg-[#090D16] px-3.5 py-2 text-sm font-medium text-cyan-300 transition-colors duration-150 hover:border-cyan-500/50 hover:bg-cyan-500/10"
                >
                  View ESP32
                </button>
              </div>

              <div className="flex flex-col justify-between gap-3 py-4 last:pb-0 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    <span className="mr-2 font-mono text-cyan-400">03</span>
                    Borrowing history &amp; No-Dues rules
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-400">
                    Review active bookings, cancel pending requests, or check your No-Dues
                    clearance status.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("requests")}
                  className="shrink-0 cursor-pointer rounded-lg border border-slate-700 bg-[#090D16] px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors duration-150 hover:border-slate-600"
                >
                  View my requests
                </button>
              </div>
            </div>
          </section>

          {/* Recent Activity */}
          <section className="rounded-xl border border-slate-800 bg-[#111827] p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-white">Recent activity</h2>
                <p className="text-sm text-slate-400">
                  Latest hardware requests and returns on your account.
                </p>
              </div>
              {requests.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab("requests")}
                  className="cursor-pointer text-sm font-semibold text-cyan-400 hover:text-cyan-300"
                >
                  View all ({requests.length})
                </button>
              )}
            </div>

            {loadingPersonal ? (
              <p className="mt-4 text-sm text-slate-400">Loading recent activity...</p>
            ) : requests.length === 0 ? (
              <p className="mt-4 text-sm text-slate-400">
                No borrow requests recorded yet. Open Hardware Catalog to book a component.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-800">
                {requests.slice(0, 3).map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {req.quantity}x {req.component.name}
                      </p>
                      <p className="font-mono text-[13px] tabular-nums text-slate-400">
                        {req.neededFrom.slice(0, 10)} to {req.returnDate.slice(0, 10)} ·{" "}
                        {PURPOSE_LABELS[req.purposeCategory] ?? req.purposeCategory} (Score{" "}
                        {req.priorityScore}/100)
                      </p>
                    </div>
                    <StatusBadge status={req.status} isOverdue={req.isOverdue} />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* VIEW 2: HARDWARE CATALOG */}
      {activeTab === "catalog" && (
        <div className="space-y-6">
          <section
            aria-label="Catalog filters and reservation window"
            className="space-y-4 rounded-xl border border-slate-800 bg-[#111827] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Filter hardware &amp; choose your borrowing dates
                </h2>
                <p className="text-sm text-slate-400">
                  Projected free units and compatible alternatives update live for the date window
                  below.
                </p>
              </div>
              {(search || category !== "ALL" || interfaceType !== "ALL") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCategory("ALL");
                    setInterfaceType("ALL");
                  }}
                  className="cursor-pointer rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-[13px] font-medium text-cyan-300 hover:bg-cyan-500/20"
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
              <div className="sm:col-span-2 lg:col-span-6">
                <label
                  htmlFor="catalog-search"
                  className="mb-1.5 block text-[13px] font-medium text-slate-300"
                >
                  Search component
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="catalog-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Name, SKU, voltage, protocol..."
                    className="w-full rounded-lg border border-slate-700 bg-[#090D16] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                </div>
              </div>

              <div className="lg:col-span-3">
                <label
                  htmlFor="catalog-category"
                  className="mb-1.5 block text-[13px] font-medium text-slate-300"
                >
                  Category
                </label>
                <select
                  id="catalog-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                >
                  <option value="ALL">All categories</option>
                  {COMPONENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <label
                  htmlFor="catalog-interface"
                  className="mb-1.5 block text-[13px] font-medium text-slate-300"
                >
                  Interface
                </label>
                <select
                  id="catalog-interface"
                  value={interfaceType}
                  onChange={(e) => setInterfaceType(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                >
                  <option value="ALL">All interfaces</option>
                  {INTERFACE_TYPES.map((iface) => (
                    <option key={iface} value={iface}>
                      {iface}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-5">
                <label
                  htmlFor="neededFrom"
                  className="mb-1.5 block text-[13px] font-medium text-slate-300"
                >
                  Needed from
                </label>
                <input
                  id="neededFrom"
                  type="date"
                  value={neededFrom}
                  min={getIsoDateOffset(0)}
                  onChange={(e) => setNeededFrom(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="lg:col-span-5">
                <label
                  htmlFor="returnDate"
                  className="mb-1.5 block text-[13px] font-medium text-slate-300"
                >
                  Return by
                </label>
                <input
                  id="returnDate"
                  type="date"
                  value={returnDate}
                  min={neededFrom}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="lg:col-span-2">
                <label
                  htmlFor="qtyFilter"
                  className="mb-1.5 block text-[13px] font-medium text-slate-300"
                >
                  Qty
                </label>
                <input
                  id="qtyFilter"
                  type="number"
                  min={1}
                  max={20}
                  value={qtyFilter}
                  onChange={(e) =>
                    setQtyFilter(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-center font-mono text-sm tabular-nums text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {loadingCatalog ? (
            <div className="grid gap-5 md:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-56 animate-pulse rounded-xl border border-slate-800 bg-[#111827] p-6"
                />
              ))}
            </div>
          ) : catalog.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#111827] p-10 text-center text-sm text-slate-400">
              No lab components match your search filters.
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {catalog.map((item) => {
                const avail = item.windowAvailability;
                const isLow =
                  avail.usableStock > 0 &&
                  avail.minAvailableInWindow > 0 &&
                  avail.minAvailableInWindow / avail.usableStock <= 0.25;

                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#111827] p-6 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-cyan-500/40"
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-[13px] font-medium tabular-nums text-cyan-400">
                            {item.sku} · <span className="font-sans text-slate-400">{item.category}</span>
                          </p>
                          <h3 className="mt-1 text-base font-semibold text-white">{item.name}</h3>
                        </div>

                        {avail.canFulfill ? (
                          <span
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[13px] font-semibold tabular-nums ${
                              isLow
                                ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                            }`}
                          >
                            {!isLow && (
                              <span className="relative flex h-2 w-2" aria-hidden="true">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                              </span>
                            )}
                            {avail.minAvailableInWindow} free
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 font-mono text-[13px] font-semibold tabular-nums text-red-300">
                            {avail.minAvailableInWindow} / {qtyFilter} needed
                          </span>
                        )}
                      </div>

                      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[13px] text-slate-300">
                        <span>{item.voltageRange}</span>
                        <span className="text-slate-600">·</span>
                        <span>{item.interfaceType}</span>
                        <span className="text-slate-600">·</span>
                        <span className="inline-flex items-center gap-1 font-sans text-slate-400">
                          <MapPin className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                          {item.location}
                        </span>
                      </p>

                      <ForecastStrip points={item.forecast14d} usableStock={item.usableStock} />

                      {avail.overdueBlockingQty > 0 && (
                        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[13px] text-red-300">
                          {avail.overdueBlockingQty} unit(s) overdue in the field and held until
                          physically returned.
                        </p>
                      )}

                      {!avail.canFulfill && avail.nextAvailableDate && (
                        <p className="text-[13px] font-medium text-amber-300">
                          Next projected availability:{" "}
                          <span className="font-mono tabular-nums">{avail.nextAvailableDate}</span>
                        </p>
                      )}

                      {item.compatibilityNotes && (
                        <p className="text-[13px] leading-relaxed text-slate-400">
                          {item.compatibilityNotes}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 border-t border-slate-800 pt-4">
                      {avail.canFulfill ? (
                        <button
                          type="button"
                          onClick={() => openReserveModal(item)}
                          disabled={unresolvedHolds.length > 0}
                          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Calendar className="h-4 w-4" aria-hidden="true" />
                          Reserve for window
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openReserveModal(item)}
                          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-300 transition-colors duration-150 hover:bg-amber-500/20"
                        >
                          <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
                          {item.substitutions.length > 0
                            ? `View ${item.substitutions.length} compatible substitute(s)`
                            : "Check availability & alternatives"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: MY LOANS & REQUESTS */}
      {activeTab === "requests" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#111827] px-5 py-4">
            <h2 className="text-base font-semibold text-white">Borrowing lifecycle</h2>
            <p className="mt-1 text-sm text-slate-400">
              Requests move from Pending review to Approved for pickup, then Issued upon lab desk
              handover, and finally Returned good or Returned damaged after inspection.
            </p>
          </div>

          <section
            aria-label="My Requests and Loans"
            className="rounded-xl border border-slate-800 bg-[#111827]"
          >
            {loadingPersonal ? (
              <div className="p-6 text-sm text-slate-400">Loading your borrowing history...</div>
            ) : requests.length === 0 ? (
              <div className="space-y-3 p-10 text-center">
                <p className="text-sm text-slate-400">
                  You have no borrow requests yet. Browse the catalog to reserve hardware.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("catalog")}
                  className="cursor-pointer rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Open Hardware Catalog
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-800 bg-[#090D16] text-[13px] text-slate-400">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Component</th>
                      <th className="px-4 py-3.5 font-semibold">Qty</th>
                      <th className="px-4 py-3.5 font-semibold">Date window</th>
                      <th className="px-4 py-3.5 font-semibold">Purpose &amp; priority</th>
                      <th className="px-4 py-3.5 font-semibold">Status</th>
                      <th className="px-5 py-3.5 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {requests.map((req) => (
                      <tr key={req.id} className="hover:bg-slate-800/30">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-white">{req.component.name}</p>
                          <p className="font-mono text-[13px] tabular-nums text-slate-400">
                            {req.component.sku} · {req.component.location}
                          </p>
                        </td>
                        <td className="px-4 py-4 font-mono font-semibold tabular-nums text-white">
                          {req.quantity}
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 font-mono text-[13px] tabular-nums text-slate-300">
                          <div>{req.neededFrom.slice(0, 10)}</div>
                          <div className="text-slate-400">to {req.returnDate.slice(0, 10)}</div>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-[13px] font-semibold text-white">
                            {PURPOSE_LABELS[req.purposeCategory] ?? req.purposeCategory} ·{" "}
                            <span className="font-mono text-cyan-300 tabular-nums">
                              {req.priorityScore}/100
                            </span>
                          </p>
                          <p className="mt-0.5 max-w-xs truncate text-[13px] text-slate-400">
                            {req.purposeDetail}
                          </p>
                          {req.adminNote && (
                            <p className="mt-1 text-[13px] text-slate-300">
                              <span className="font-semibold text-slate-200">Lab note:</span>{" "}
                              {req.adminNote}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <StatusBadge status={req.status} isOverdue={req.isOverdue} />
                        </td>
                        <td className="px-5 py-4 text-right">
                          {req.status === "PENDING" ? (
                            <button
                              type="button"
                              onClick={() => handleCancelRequest(req.id)}
                              disabled={cancellingId === req.id}
                              className="cursor-pointer rounded-lg border border-slate-700 bg-[#090D16] px-3 py-1.5 text-[13px] font-medium text-slate-300 hover:border-slate-500 hover:text-white disabled:opacity-50"
                            >
                              {cancellingId === req.id ? "Cancelling..." : "Cancel"}
                            </button>
                          ) : (
                            <span className="text-[13px] text-slate-500">None</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* VIEW 4: NO-DUES & HOLDS */}
      {activeTab === "nodues" && (
        <div className="space-y-6">
          <section className="space-y-5 rounded-xl border border-slate-800 bg-[#111827] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-white">Automated No-Dues Eligibility</h2>
                <p className="max-w-[65ch] text-sm text-slate-400">
                  LabSync issues a live Reference ID only when your account has 0 active hardware
                  loans (approved or issued) and 0 unresolved damage flags.
                </p>
              </div>

              {noDues?.certificate && (
                <Link
                  href={`/verify/${encodeURIComponent(noDues.certificate.referenceId)}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-emerald-400"
                >
                  Open verification record
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>

            {loadingPersonal || !noDues ? (
              <p className="text-sm text-slate-400">Evaluating clearance record...</p>
            ) : (
              <div className="space-y-4">
                <div
                  className={`flex items-start gap-3 rounded-xl border p-4 ${
                    noDues.evaluation.isEligible
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                      : "border-red-500/30 bg-red-500/10 text-red-200"
                  }`}
                >
                  {noDues.evaluation.isEligible ? (
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
                  )}
                  <div className="space-y-1">
                    <p className="text-base font-semibold text-white">
                      {noDues.evaluation.isEligible
                        ? "Cleared: no hardware dues on record"
                        : "Hold active: clearance blocked"}
                    </p>
                    {noDues.certificate && (
                      <p className="font-mono text-sm tabular-nums text-cyan-300">
                        Reference ID: <span className="font-semibold">{noDues.certificate.referenceId}</span>
                      </p>
                    )}
                    {!noDues.evaluation.isEligible && noDues.evaluation.blockers.length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm">
                        {noDues.evaluation.blockers.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {noDues.evaluation.advisories.length > 0 && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
                    <p className="font-semibold text-amber-300">Advisory notes</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4">
                      {noDues.evaluation.advisories.map((adv) => (
                        <li key={adv}>{adv}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-800 bg-[#111827] p-6">
            <h2 className="text-lg font-semibold text-white">Damage &amp; missing item holds</h2>
            <p className="mt-1 text-sm text-slate-400">
              Any hardware returned damaged or missing creates a hold until the Lab Admin logs a
              replacement or fine settlement.
            </p>

            {holds.length === 0 ? (
              <p className="mt-4 text-sm text-slate-400">
                No damage or missing equipment flags on your account.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-800">
                {holds.map((hold) => (
                  <div key={hold.id} className="space-y-1.5 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-white">
                        {hold.component.name} (<span className="font-mono text-cyan-400">{hold.component.sku}</span>)
                      </p>
                      <StatusBadge status={hold.status} />
                    </div>
                    <p className="font-mono text-[13px] text-slate-400">
                      Severity: {hold.severity.replaceAll("_", " ")} · Affected qty:{" "}
                      <span className="tabular-nums text-slate-200">{hold.quantityDamaged}</span>
                    </p>
                    <p className="text-sm text-slate-300">{hold.notes}</p>
                    {hold.resolutionNote && (
                      <p className="text-[13px] font-medium text-emerald-400">
                        Resolution: {hold.resolutionNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Reserve / Substitution Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reserve-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-700 bg-[#111827] p-6 text-slate-100">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <p className="font-mono text-[13px] font-medium tabular-nums text-cyan-400">
                  {selectedItem.sku} · {selectedItem.voltageRange} · {selectedItem.interfaceType}
                </p>
                <h2 id="reserve-modal-title" className="mt-0.5 text-lg font-bold text-white">
                  {selectedItem.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close reservation modal"
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {(!selectedItem.windowAvailability.canFulfill || conflictSubs.length > 0) && (
              <div className="mt-4 space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                <div className="flex items-start gap-2.5 text-amber-200">
                  <GitCompareArrows className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-bold text-amber-300">
                      Insufficient stock: compatible alternatives ranked below
                    </h3>
                    <p className="mt-0.5 text-[13px] text-amber-200/90">
                      {modalError ||
                        `Only ${selectedItem.windowAvailability.minAvailableInWindow} unit(s) free in this window.${
                          selectedItem.windowAvailability.nextAvailableDate
                            ? ` Next projected availability: ${selectedItem.windowAvailability.nextAvailableDate}.`
                            : " Currently blocked by overdue field units."
                        }`}
                    </p>
                  </div>
                </div>

                {conflictSubs.length === 0 ? (
                  <p className="rounded-lg bg-[#090D16] px-3 py-2 text-[13px] text-slate-300">
                    No compatible in-stock alternatives found in the {selectedItem.category}{" "}
                    category for this window. Try adjusting your dates or quantity.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {conflictSubs.map((sub) => (
                      <div
                        key={sub.component.id}
                        className="rounded-lg border border-slate-700 bg-[#090D16] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-white">
                              {sub.component.name}{" "}
                              <span className="ml-1 font-mono text-[13px] font-semibold tabular-nums text-emerald-400">
                                ({sub.matchScore}% match)
                              </span>
                            </p>
                            <p className="mt-0.5 font-mono text-[13px] tabular-nums text-slate-400">
                              {sub.component.sku} · {sub.component.voltageRange} ·{" "}
                              {sub.component.interfaceType} · {sub.availableInWindow} free
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => switchToSubstitute(sub)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-[13px] font-semibold text-slate-950 hover:bg-emerald-400"
                          >
                            Use alternative
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <ul className="mt-2.5 space-y-1">
                          {sub.matchReasons.map((reason) => (
                            <li
                              key={reason}
                              className="flex items-center gap-1.5 text-[13px] text-slate-300"
                            >
                              <CheckCircle2
                                className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                                aria-hidden="true"
                              />
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>

                        <p className="mt-2.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[13px] text-amber-200">
                          <span className="font-semibold text-amber-300">Compatibility note:</span>{" "}
                          {sub.compatibilityNotes}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {modalError && selectedItem.windowAvailability.canFulfill && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleReserveSubmit} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="modalQty"
                    className="mb-1.5 block text-[13px] font-medium text-slate-300"
                  >
                    Quantity
                  </label>
                  <input
                    id="modalQty"
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={modalQty}
                    onChange={(e) => setModalQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="modalFrom"
                    className="mb-1.5 block text-[13px] font-medium text-slate-300"
                  >
                    Needed from
                  </label>
                  <input
                    id="modalFrom"
                    type="date"
                    required
                    min={getIsoDateOffset(0)}
                    value={modalFrom}
                    onChange={(e) => setModalFrom(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="modalTo"
                    className="mb-1.5 block text-[13px] font-medium text-slate-300"
                  >
                    Return by
                  </label>
                  <input
                    id="modalTo"
                    type="date"
                    required
                    min={modalFrom}
                    value={modalTo}
                    onChange={(e) => setModalTo(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 font-mono text-sm tabular-nums text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="purposeCategory"
                  className="mb-1.5 block text-[13px] font-medium text-slate-300"
                >
                  Academic or project purpose tier
                </label>
                <select
                  id="purposeCategory"
                  value={purposeCategory}
                  onChange={(e) =>
                    setPurposeCategory(e.target.value as (typeof PURPOSE_CATEGORIES)[number])
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                >
                  {PURPOSE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="purposeDetail"
                  className="mb-1.5 block text-[13px] font-medium text-slate-300"
                >
                  Project or lab course description
                </label>
                <textarea
                  id="purposeDetail"
                  required
                  minLength={5}
                  maxLength={300}
                  rows={2}
                  value={purposeDetail}
                  onChange={(e) => setPurposeDetail(e.target.value)}
                  placeholder="Final Year IoT telemetry node for cold-chain monitoring"
                  className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="cursor-pointer rounded-lg border border-slate-700 bg-[#090D16] px-4 py-2 text-sm font-medium text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="cursor-pointer rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                >
                  {submitting ? "Reserving..." : "Submit hardware request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
