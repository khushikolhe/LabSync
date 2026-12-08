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
    description: "Your current loans, No-Dues clearance, and quick shortcuts.",
  },
  catalog: {
    title: "Hardware Catalog",
    description: "Check date-window availability and compatible alternatives.",
  },
  requests: {
    title: "My Loans & Requests",
    description: "Track approval status, due dates, and returns.",
  },
  nodues: {
    title: "No-Dues & Holds",
    description: "Verify clearance eligibility and check any equipment holds.",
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
        text: `Reserved ${modalQty}x ${selectedItem.name} (Priority ${data.priority?.priorityScore}/100). Awaiting Lab Admin review.`,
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
      setBanner({ type: "success", text: "Pending request cancelled and stock released." });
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
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      }
    >
      {banner && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
            className="cursor-pointer rounded p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {unresolvedHolds.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/90 p-4 text-red-900"
        >
          <div className="flex items-center gap-2.5 text-sm">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>
              <strong>Borrowing paused:</strong> settle {unresolvedHolds.length} unresolved hold(s)
              with the Lab Admin.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("nodues")}
            className="cursor-pointer rounded-lg border border-red-200 bg-white px-3 py-1.5 text-[13px] font-medium text-red-700 hover:bg-red-100"
          >
            View details
          </button>
        </div>
      )}

      {/* OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <section aria-label="Clearance and loan summary" className="grid gap-4 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-emerald-50/50 p-6 lg:col-span-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-[13px] font-medium text-slate-500">Digital No-Dues Status</p>
                  {loadingPersonal || !noDues ? (
                    <p className="text-sm text-slate-500">Checking live status...</p>
                  ) : noDues.evaluation.isEligible ? (
                    <>
                      <div className="flex items-center gap-2 text-emerald-700">
                        <span className="relative flex h-2 w-2" aria-hidden="true">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                        </span>
                        <span className="text-base font-semibold">Cleared for No-Dues</span>
                      </div>
                      <p className="text-[13px] tabular-nums text-slate-600">
                        Ref: {noDues.certificate?.referenceId}
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 text-red-700">
                        <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                        <span className="text-base font-semibold">Not cleared yet</span>
                      </div>
                      <p className="text-[13px] text-red-700">{noDues.evaluation.blockers[0]}</p>
                    </>
                  )}
                </div>

                {noDues?.certificate && (
                  <Link
                    href={`/verify/${encodeURIComponent(noDues.certificate.referenceId)}`}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-medium transition-colors duration-150 ${
                      noDues.evaluation.isEligible
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {noDues.evaluation.isEligible ? "Open certificate" : "Check status"}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 lg:col-span-6">
              <button
                type="button"
                onClick={() => setActiveTab("requests")}
                className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-5 text-left transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-blue-200"
              >
                <p className="text-[13px] text-slate-500">Active loans</p>
                <p className="mt-1.5 text-xl font-semibold tabular-nums text-slate-900">
                  {loadingPersonal ? "0" : activeLoans.length}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("requests")}
                className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-5 text-left transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-blue-200"
              >
                <p className="text-[13px] text-slate-500">Pending review</p>
                <p className="mt-1.5 text-xl font-semibold tabular-nums text-amber-600">
                  {loadingPersonal ? "0" : pendingRequests.length}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("nodues")}
                className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-5 text-left transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-blue-200"
              >
                <p className="text-[13px] text-slate-500">Overdue &amp; holds</p>
                <p
                  className={`mt-1.5 text-xl font-semibold tabular-nums ${
                    overdueLoans.length + unresolvedHolds.length > 0
                      ? "text-red-600"
                      : "text-slate-900"
                  }`}
                >
                  {loadingPersonal ? "0" : overdueLoans.length + unresolvedHolds.length}
                </p>
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">Quick workflows</h2>
              <button
                type="button"
                onClick={() => jumpToCatalogDemo("")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-[13px] font-medium text-white hover:opacity-95"
              >
                Browse catalog
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 divide-y divide-slate-100">
              <div className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    Hardware substitution (DHT11)
                  </p>
                  <p className="text-[13px] text-slate-500">
                    View compatible in-stock alternatives when a requested sensor is out.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => jumpToCatalogDemo("DHT11")}
                  className="shrink-0 cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-[13px] font-medium text-blue-700 hover:bg-blue-50"
                >
                  Open DHT11
                </button>
              </div>

              <div className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    Low-stock priority booking (ESP32)
                  </p>
                  <p className="text-[13px] text-slate-500">
                    See how academic deadlines prioritize scarce microcontrollers.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => jumpToCatalogDemo("ESP32")}
                  className="shrink-0 cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-[13px] font-medium text-blue-700 hover:bg-blue-50"
                >
                  Open ESP32
                </button>
              </div>

              <div className="flex flex-col justify-between gap-3 py-3.5 last:pb-0 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-medium text-slate-900">Requests &amp; No-Dues</p>
                  <p className="text-[13px] text-slate-500">
                    Review active bookings, cancel pending requests, or check clearance.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("requests")}
                  className="shrink-0 cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  View requests
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-900">Recent activity</h2>
              {requests.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab("requests")}
                  className="cursor-pointer text-[13px] font-medium text-blue-600 hover:text-blue-700"
                >
                  View all ({requests.length})
                </button>
              )}
            </div>

            {loadingPersonal ? (
              <p className="mt-3 text-sm text-slate-500">Loading recent activity...</p>
            ) : requests.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No borrow requests yet. Open Hardware Catalog to book a component.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {requests.slice(0, 3).map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {req.quantity}x {req.component.name}
                      </p>
                      <p className="text-[13px] tabular-nums text-slate-500">
                        {req.neededFrom.slice(0, 10)} to {req.returnDate.slice(0, 10)} ·{" "}
                        {PURPOSE_LABELS[req.purposeCategory] ?? req.purposeCategory}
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

      {/* HARDWARE CATALOG */}
      {activeTab === "catalog" && (
        <div className="space-y-5">
          <section
            aria-label="Catalog filters and reservation window"
            className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-600">
                Select dates and quantity to see live availability and compatible alternatives.
              </p>
              {(search || category !== "ALL" || interfaceType !== "ALL") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCategory("ALL");
                    setInterfaceType("ALL");
                  }}
                  className="cursor-pointer text-[13px] font-medium text-blue-600 hover:text-blue-700"
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
              <div className="sm:col-span-2 lg:col-span-6">
                <label
                  htmlFor="catalog-search"
                  className="mb-1 block text-[13px] font-medium text-slate-600"
                >
                  Search
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="catalog-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Component, category, or protocol..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/60 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="lg:col-span-3">
                <label
                  htmlFor="catalog-category"
                  className="mb-1 block text-[13px] font-medium text-slate-600"
                >
                  Category
                </label>
                <select
                  id="catalog-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                >
                  <option value="ALL">All</option>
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
                  className="mb-1 block text-[13px] font-medium text-slate-600"
                >
                  Interface
                </label>
                <select
                  id="catalog-interface"
                  value={interfaceType}
                  onChange={(e) => setInterfaceType(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                >
                  <option value="ALL">All</option>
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
                  className="mb-1 block text-[13px] font-medium text-slate-600"
                >
                  Needed from
                </label>
                <input
                  id="neededFrom"
                  type="date"
                  value={neededFrom}
                  min={getIsoDateOffset(0)}
                  onChange={(e) => setNeededFrom(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="lg:col-span-5">
                <label
                  htmlFor="returnDate"
                  className="mb-1 block text-[13px] font-medium text-slate-600"
                >
                  Return by
                </label>
                <input
                  id="returnDate"
                  type="date"
                  value={returnDate}
                  min={neededFrom}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="lg:col-span-2">
                <label
                  htmlFor="qtyFilter"
                  className="mb-1 block text-[13px] font-medium text-slate-600"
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
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-2 text-center text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </section>

          {loadingCatalog ? (
            <div className="grid gap-5 md:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
                />
              ))}
            </div>
          ) : catalog.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              No lab components match your filters.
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
                    className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-blue-200"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-[15px] font-semibold text-slate-900">{item.name}</h3>
                          <p className="mt-0.5 text-[13px] text-slate-500">
                            {item.category} · {item.voltageRange} · {item.interfaceType}
                          </p>
                        </div>

                        {avail.canFulfill ? (
                          <span
                            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[13px] font-medium tabular-nums ${
                              isLow
                                ? "border-amber-200 bg-amber-50 text-amber-800"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {avail.minAvailableInWindow} free
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[13px] font-medium tabular-nums text-red-700">
                            {avail.minAvailableInWindow} of {qtyFilter} free
                          </span>
                        )}
                      </div>

                      <ForecastStrip points={item.forecast14d} usableStock={item.usableStock} />

                      {avail.overdueBlockingQty > 0 && (
                        <p className="text-[13px] text-red-700">
                          {avail.overdueBlockingQty} overdue unit(s) held until returned.
                        </p>
                      )}

                      {!avail.canFulfill && avail.nextAvailableDate && (
                        <p className="text-[13px] text-amber-700">
                          Next free: <span className="tabular-nums">{avail.nextAvailableDate}</span>
                        </p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100">
                      {avail.canFulfill ? (
                        <button
                          type="button"
                          onClick={() => openReserveModal(item)}
                          disabled={unresolvedHolds.length > 0}
                          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-medium text-white transition-opacity duration-150 hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Calendar className="h-4 w-4" aria-hidden="true" />
                          Reserve for window
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openReserveModal(item)}
                          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2 text-sm font-medium text-amber-900 transition-colors duration-150 hover:bg-amber-100"
                        >
                          <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
                          {item.substitutions.length > 0
                            ? `View ${item.substitutions.length} compatible substitute(s)`
                            : "Check alternatives"}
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

      {/* MY LOANS & REQUESTS */}
      {activeTab === "requests" && (
        <section
          aria-label="My Requests and Loans"
          className="rounded-2xl border border-slate-200/80 bg-white"
        >
          {loadingPersonal ? (
            <div className="p-6 text-sm text-slate-500">Loading your borrowing history...</div>
          ) : requests.length === 0 ? (
            <div className="space-y-3 p-10 text-center">
              <p className="text-sm text-slate-600">
                You have no borrow requests yet. Browse the catalog to reserve hardware.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("catalog")}
                className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Open Hardware Catalog
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[13px] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Component</th>
                    <th className="px-4 py-3 font-medium">Qty</th>
                    <th className="px-4 py-3 font-medium">Window</th>
                    <th className="px-4 py-3 font-medium">Purpose</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{req.component.name}</p>
                        <p className="text-[13px] text-slate-500">{req.component.location}</p>
                      </td>
                      <td className="px-4 py-3.5 font-medium tabular-nums text-slate-900">
                        {req.quantity}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[13px] tabular-nums text-slate-600">
                        <div>{req.neededFrom.slice(0, 10)}</div>
                        <div className="text-slate-400">to {req.returnDate.slice(0, 10)}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-[13px] font-medium text-slate-800">
                          {PURPOSE_LABELS[req.purposeCategory] ?? req.purposeCategory}
                        </p>
                        <p className="mt-0.5 max-w-xs truncate text-[13px] text-slate-500">
                          {req.purposeDetail}
                        </p>
                        {req.adminNote && (
                          <p className="mt-1 text-[13px] text-slate-600">Note: {req.adminNote}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={req.status} isOverdue={req.isOverdue} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {req.status === "PENDING" ? (
                          <button
                            type="button"
                            onClick={() => handleCancelRequest(req.id)}
                            disabled={cancellingId === req.id}
                            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                          >
                            {cancellingId === req.id ? "Cancelling..." : "Cancel"}
                          </button>
                        ) : (
                          <span className="text-[13px] text-slate-400">None</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* NO-DUES & HOLDS */}
      {activeTab === "nodues" && (
        <div className="space-y-5">
          <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">No-Dues Eligibility</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Cleared automatically when active loans and unresolved damage holds are both zero.
                </p>
              </div>

              {noDues?.certificate && (
                <Link
                  href={`/verify/${encodeURIComponent(noDues.certificate.referenceId)}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-medium text-white hover:opacity-95"
                >
                  Open certificate
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>

            {loadingPersonal || !noDues ? (
              <p className="text-sm text-slate-500">Evaluating clearance record...</p>
            ) : (
              <div
                className={`flex items-start gap-3 rounded-xl border p-4 ${
                  noDues.evaluation.isEligible
                    ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                    : "border-red-200 bg-red-50/70 text-red-900"
                }`}
              >
                {noDues.evaluation.isEligible ? (
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
                )}
                <div className="space-y-1">
                  <p className="text-sm font-semibold">
                    {noDues.evaluation.isEligible
                      ? "Cleared: no hardware dues on record"
                      : "Hold active: clearance blocked"}
                  </p>
                  {noDues.certificate && (
                    <p className="text-[13px] tabular-nums">
                      Reference ID: <span className="font-medium">{noDues.certificate.referenceId}</span>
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
            )}
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">Equipment holds</h2>
            {holds.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No damage or missing equipment flags.</p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {holds.map((hold) => (
                  <div key={hold.id} className="space-y-1 py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900">{hold.component.name}</p>
                      <StatusBadge status={hold.status} />
                    </div>
                    <p className="text-[13px] text-slate-500">
                      {hold.severity.replaceAll("_", " ")} · Qty {hold.quantityDamaged}
                    </p>
                    <p className="text-sm text-slate-700">{hold.notes}</p>
                    {hold.resolutionNote && (
                      <p className="text-[13px] font-medium text-emerald-700">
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

      {/* Reserve / Substitution Modal (secondary details live here cleanly!) */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-2xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reserve-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 id="reserve-modal-title" className="text-lg font-semibold text-slate-900">
                  {selectedItem.name}
                </h2>
                <p className="mt-0.5 text-[13px] tabular-nums text-slate-500">
                  {selectedItem.sku} · {selectedItem.voltageRange} · {selectedItem.interfaceType} ·{" "}
                  {selectedItem.location}
                </p>
                {selectedItem.compatibilityNotes && (
                  <p className="mt-1.5 text-[13px] text-slate-600">
                    {selectedItem.compatibilityNotes}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close reservation modal"
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {(!selectedItem.windowAvailability.canFulfill || conflictSubs.length > 0) && (
              <div className="mt-4 space-y-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                <div className="flex items-start gap-2.5 text-amber-900">
                  <GitCompareArrows className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold">
                      Compatible in-stock alternatives
                    </h3>
                    <p className="mt-0.5 text-[13px] text-amber-800">
                      {modalError ||
                        `Only ${selectedItem.windowAvailability.minAvailableInWindow} unit(s) free in this window.${
                          selectedItem.windowAvailability.nextAvailableDate
                            ? ` Next available: ${selectedItem.windowAvailability.nextAvailableDate}.`
                            : " Blocked by overdue units."
                        }`}
                    </p>
                  </div>
                </div>

                {conflictSubs.length === 0 ? (
                  <p className="rounded-lg bg-white px-3 py-2 text-[13px] text-slate-600">
                    No compatible in-stock alternatives found for this date window.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {conflictSubs.map((sub) => (
                      <div
                        key={sub.component.id}
                        className="rounded-xl border border-amber-200 bg-white p-3.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {sub.component.name}{" "}
                              <span className="ml-1 text-[13px] font-medium text-emerald-700">
                                ({sub.matchScore}% match)
                              </span>
                            </p>
                            <p className="mt-0.5 text-[13px] text-slate-500">
                              {sub.component.voltageRange} · {sub.component.interfaceType} ·{" "}
                              {sub.availableInWindow} free
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => switchToSubstitute(sub)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-emerald-700"
                          >
                            Use alternative
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <ul className="mt-2 space-y-1">
                          {sub.matchReasons.map((reason) => (
                            <li
                              key={reason}
                              className="flex items-center gap-1.5 text-[13px] text-slate-600"
                            >
                              <CheckCircle2
                                className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                                aria-hidden="true"
                              />
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>

                        <p className="mt-2 rounded-md bg-amber-50 px-3 py-1.5 text-[13px] text-amber-900">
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
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleReserveSubmit} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="modalQty"
                    className="mb-1 block text-[13px] font-medium text-slate-600"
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
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="modalFrom"
                    className="mb-1 block text-[13px] font-medium text-slate-600"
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
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="modalTo"
                    className="mb-1 block text-[13px] font-medium text-slate-600"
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
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="purposeCategory"
                  className="mb-1 block text-[13px] font-medium text-slate-600"
                >
                  Purpose tier
                </label>
                <select
                  id="purposeCategory"
                  value={purposeCategory}
                  onChange={(e) =>
                    setPurposeCategory(e.target.value as (typeof PURPOSE_CATEGORIES)[number])
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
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
                  className="mb-1 block text-[13px] font-medium text-slate-600"
                >
                  Project description
                </label>
                <textarea
                  id="purposeDetail"
                  required
                  minLength={5}
                  maxLength={300}
                  rows={2}
                  value={purposeDetail}
                  onChange={(e) => setPurposeDetail(e.target.value)}
                  placeholder="Describe your lab project or course requirement..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="cursor-pointer rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-medium text-white hover:opacity-95 disabled:opacity-60"
                >
                  {submitting ? "Reserving..." : "Submit request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
