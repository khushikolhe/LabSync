"use client";

import { useState, useEffect, useCallback } from "react";
import {
  LayoutDashboard,
  CheckCircle2,
  XCircle,
  PackageCheck,
  AlertTriangle,
  Wrench,
  Plus,
  RefreshCw,
  ClipboardCheck,
  ShieldAlert,
  X,
  Boxes,
  Search,
  ArrowRight,
} from "lucide-react";
import type { SessionUser } from "@/lib/session-token";
import {
  COMPONENT_CATEGORIES,
  INTERFACE_TYPES,
  VOLTAGE_RANGES,
} from "@/lib/validation";
import type { DailyForecastPoint } from "@/lib/domain/forecasting";
import { DashboardShell, type DashboardNavItem } from "./DashboardShell";
import { StatusBadge } from "./StatusBadge";
import { ForecastStrip } from "./ForecastStrip";

interface AdminRequestItem {
  id: string;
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
  componentUsableStock: number;
  componentAvailableApprox: number;
  isLowStockContention: boolean;
  student: {
    id: string;
    name: string;
    email: string;
    rollNumber: string | null;
    department: string;
  };
  component: {
    id: string;
    name: string;
    sku: string;
    location: string;
    totalStock: number;
    damagedStock: number;
  };
}

interface AdminHoldItem {
  id: string;
  quantityDamaged: number;
  severity: string;
  notes: string;
  status: string;
  resolutionNote: string | null;
  restoredToStock: boolean;
  createdAt: string;
  resolvedAt: string | null;
  student: {
    id: string;
    name: string;
    email: string;
    rollNumber: string | null;
    department: string;
  };
  component: {
    id: string;
    name: string;
    sku: string;
  };
}

interface AdminComponentItem {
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
  forecast14d: DailyForecastPoint[];
}

type AdminTab = "overview" | "triage" | "loans" | "holds" | "inventory";

const TAB_META: Record<AdminTab, { title: string; description: string }> = {
  overview: {
    title: "Lab Operations Overview",
    description: "Urgent requests, overdue returns, and active student holds.",
  },
  triage: {
    title: "Priority Triage Queue",
    description: "Approve, reject, or hand over bookings sorted by priority score.",
  },
  loans: {
    title: "Active Loans & Returns",
    description: "Track issued hardware and log return condition checks.",
  },
  holds: {
    title: "Damage Holds",
    description: "Resolve equipment damage flags and recalculate student clearance.",
  },
  inventory: {
    title: "Hardware Inventory",
    description: "Monitor 14-day stock projections and manage component counts.",
  },
};

export function AdminDashboard({ user }: { user: SessionUser }) {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [requests, setRequests] = useState<AdminRequestItem[]>([]);
  const [holds, setHolds] = useState<AdminHoldItem[]>([]);
  const [components, setComponents] = useState<AdminComponentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [invSearch, setInvSearch] = useState("");
  const [invCategory, setInvCategory] = useState("ALL");

  const [rejectTarget, setRejectTarget] = useState<AdminRequestItem | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  const [returnTarget, setReturnTarget] = useState<AdminRequestItem | null>(null);
  const [returnCondition, setReturnCondition] = useState<"GOOD" | "DAMAGED" | "MISSING">("GOOD");
  const [returnSeverity, setReturnSeverity] = useState<"MINOR_DAMAGE" | "MAJOR_DAMAGE" | "MISSING">(
    "MAJOR_DAMAGE"
  );
  const [returnDamagedQty, setReturnDamagedQty] = useState(1);
  const [returnNotes, setReturnNotes] = useState("");

  const [resolveTarget, setResolveTarget] = useState<AdminHoldItem | null>(null);
  const [resolutionNote, setResolutionNote] = useState("Replaced with working unit");
  const [restoredToStock, setRestoredToStock] = useState(true);

  const [showAddComp, setShowAddComp] = useState(false);
  const [newComp, setNewComp] = useState({
    name: "",
    sku: "",
    category: "Sensors" as (typeof COMPONENT_CATEGORIES)[number],
    voltageRange: "3.3V-5V" as (typeof VOLTAGE_RANGES)[number],
    interfaceType: "I2C" as (typeof INTERFACE_TYPES)[number],
    compatibilityNotes: "",
    totalStock: 5,
    location: "Rack B1 - Tray 05",
    description: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [reqRes, holdRes, compRes] = await Promise.all([
        fetch("/api/requests"),
        fetch("/api/admin/holds"),
        fetch("/api/components"),
      ]);
      if (reqRes.ok) {
        const d = await reqRes.json();
        setRequests(d.requests || []);
      }
      if (holdRes.ok) {
        const d = await holdRes.json();
        setHolds(d.holds || []);
      }
      if (compRes.ok) {
        const d = await compRes.json();
        setComponents(d.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleApprove(req: AdminRequestItem) {
    setBusyId(req.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/requests/${req.id}/decide`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision: "APPROVE", adminNote: "Approved by Lab Admin" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error?.message || "Approval failed." });
        return;
      }
      setBanner({
        type: "success",
        text: `Approved ${req.quantity}x ${req.component.name} for ${req.student.name}. Ready for handover.`,
      });
      await loadAll();
    } finally {
      setBusyId(null);
    }
  }

  async function handleRejectSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/requests/${rejectTarget.id}/decide`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision: "REJECT", adminNote: rejectNote }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error?.message || "Rejection failed." });
        return;
      }
      setBanner({ type: "success", text: `Rejected request from ${rejectTarget.student.name}.` });
      setRejectTarget(null);
      setRejectNote("");
      await loadAll();
    } finally {
      setBusyId(null);
    }
  }

  async function handleIssue(req: AdminRequestItem) {
    setBusyId(req.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/requests/${req.id}/issue`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error?.message || "Could not mark as issued." });
        return;
      }
      setBanner({
        type: "success",
        text: `Handed over ${req.quantity}x ${req.component.name} to ${req.student.name}.`,
      });
      await loadAll();
    } finally {
      setBusyId(null);
    }
  }

  async function handleReturnSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!returnTarget) return;
    setBusyId(returnTarget.id);
    setBanner(null);
    try {
      const payload =
        returnCondition === "GOOD"
          ? { condition: "GOOD", notes: returnNotes || "Verified functional upon return." }
          : {
              condition: returnCondition,
              quantityDamaged: returnDamagedQty,
              severity: returnCondition === "MISSING" ? "MISSING" : returnSeverity,
              notes: returnNotes,
            };

      const res = await fetch(`/api/admin/requests/${returnTarget.id}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error?.message || "Return check failed." });
        return;
      }
      setBanner({
        type: "success",
        text:
          returnCondition === "GOOD"
            ? `Returned ${returnTarget.component.name} in good condition.`
            : `Logged ${returnCondition.toLowerCase()} return for ${returnTarget.student.name} and created an account hold.`,
      });
      setReturnTarget(null);
      setReturnNotes("");
      await loadAll();
    } finally {
      setBusyId(null);
    }
  }

  async function handleResolveHoldSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!resolveTarget) return;
    setBusyId(resolveTarget.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/holds/${resolveTarget.id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolutionNote, restoredToStock }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error?.message || "Failed to resolve hold." });
        return;
      }
      setBanner({
        type: "success",
        text: `Resolved damage hold for ${resolveTarget.student.name}. No-Dues recalculated.`,
      });
      setResolveTarget(null);
      await loadAll();
    } finally {
      setBusyId(null);
    }
  }

  async function handleAdjustStock(comp: AdminComponentItem, delta: number) {
    const nextTotal = Math.max(comp.damagedStock, comp.totalStock + delta);
    setBusyId(comp.id);
    try {
      const res = await fetch(`/api/components/${comp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ totalStock: nextTotal }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error?.message || "Stock update failed." });
        return;
      }
      await loadAll();
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddComponentSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("add-comp");
    setBanner(null);
    try {
      const res = await fetch("/api/components", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newComp),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error?.message || "Failed to add component." });
        return;
      }
      setBanner({ type: "success", text: `Added ${newComp.name} (${newComp.sku}) to catalog.` });
      setShowAddComp(false);
      setNewComp({
        name: "",
        sku: "",
        category: "Sensors",
        voltageRange: "3.3V-5V",
        interfaceType: "I2C",
        compatibilityNotes: "",
        totalStock: 5,
        location: "Rack B1 - Tray 05",
        description: "",
      });
      await loadAll();
    } finally {
      setBusyId(null);
    }
  }

  const pendingQueue = requests.filter((r) => r.status === "PENDING" || r.status === "APPROVED");
  const activeAndReturned = requests.filter(
    (r) =>
      r.status === "ISSUED" ||
      r.status === "RETURNED_GOOD" ||
      r.status === "RETURNED_DAMAGED" ||
      r.status === "REJECTED"
  );
  const issuedLoans = requests.filter((r) => r.status === "ISSUED");
  const overdueLoans = issuedLoans.filter((r) => r.isOverdue);
  const contentionAlerts = requests.filter(
    (r) =>
      r.status === "PENDING" &&
      (r.priorityScore >= 80 ||
        (r.isLowStockContention && r.purposeCategory !== "HOBBY_CLUB"))
  );
  const unresolvedHolds = holds.filter((h) => h.status === "UNRESOLVED");

  const filteredComponents = components.filter((c) => {
    if (invCategory !== "ALL" && c.category !== invCategory) return false;
    const q = invSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.sku.toLowerCase().includes(q) ||
      c.location.toLowerCase().includes(q)
    );
  });

  const navItems: DashboardNavItem[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    {
      id: "triage",
      label: "Priority Triage",
      icon: ClipboardCheck,
      count: pendingQueue.length || undefined,
    },
    {
      id: "loans",
      label: "Active Loans & Returns",
      icon: PackageCheck,
      count: issuedLoans.length || undefined,
      alert: overdueLoans.length > 0,
    },
    {
      id: "holds",
      label: "Damage Holds",
      icon: ShieldAlert,
      count: unresolvedHolds.length || undefined,
      alert: unresolvedHolds.length > 0,
    },
    {
      id: "inventory",
      label: "Inventory",
      icon: Boxes,
      count: components.length || undefined,
    },
  ];

  const meta = TAB_META[tab];

  return (
    <DashboardShell
      user={user}
      portalLabel="Lab Admin"
      navItems={navItems}
      activeId={tab}
      onSelect={(id) => setTab(id as AdminTab)}
      pageTitle={meta.title}
      pageDescription={meta.description}
      headerActions={
        <div className="flex items-center gap-2">
          {tab === "inventory" && (
            <button
              type="button"
              onClick={() => setShowAddComp(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white hover:opacity-95"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Add component</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Sync</span>
          </button>
        </div>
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

      {/* OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-6">
          <section aria-label="Lab KPI overview" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setTab("triage")}
              className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-5 text-left transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-blue-200"
            >
              <p className="text-[13px] text-slate-500">Triage queue</p>
              <p className="mt-1.5 text-xl font-semibold tabular-nums text-slate-900">
                {loading ? "0" : pendingQueue.length}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTab("triage")}
              className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-5 text-left transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-amber-200"
            >
              <p className="text-[13px] text-slate-500">Low-stock alerts</p>
              <p
                className={`mt-1.5 text-xl font-semibold tabular-nums ${
                  contentionAlerts.length > 0 ? "text-amber-600" : "text-slate-900"
                }`}
              >
                {loading ? "0" : contentionAlerts.length}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTab("loans")}
              className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-5 text-left transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-blue-200"
            >
              <p className="text-[13px] text-slate-500">Issued &amp; overdue</p>
              <p className="mt-1.5 text-xl font-semibold tabular-nums text-slate-900">
                {loading ? "0" : issuedLoans.length}{" "}
                {overdueLoans.length > 0 && (
                  <span className="text-[13px] font-medium text-red-600">
                    ({overdueLoans.length} overdue)
                  </span>
                )}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTab("holds")}
              className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-5 text-left transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-red-200"
            >
              <p className="text-[13px] text-slate-500">Unresolved holds</p>
              <p
                className={`mt-1.5 text-xl font-semibold tabular-nums ${
                  unresolvedHolds.length > 0 ? "text-red-600" : "text-emerald-600"
                }`}
              >
                {loading ? "0" : unresolvedHolds.length}
              </p>
            </button>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">Items needing attention</h2>
              <button
                type="button"
                onClick={() => setTab("triage")}
                className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium text-blue-600 hover:text-blue-700"
              >
                Open triage queue
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {loading ? (
              <p className="mt-4 text-sm text-slate-500">Syncing lab queue...</p>
            ) : contentionAlerts.length === 0 && overdueLoans.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                No urgent contention alerts or overdue loans right now.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {contentionAlerts.slice(0, 3).map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-0"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-slate-900">
                        {req.quantity}x {req.component.name} for {req.student.name}
                      </p>
                      <p className="text-[13px] text-amber-700">
                        Priority {req.priorityScore}/100 · Low-stock contention
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("triage")}
                      className="cursor-pointer rounded-lg bg-blue-600 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-blue-700"
                    >
                      Review
                    </button>
                  </div>
                ))}

                {overdueLoans.slice(0, 3).map((loan) => (
                  <div
                    key={loan.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5 last:pb-0"
                  >
                    <div className="space-y-1">
                      <StatusBadge status={loan.status} isOverdue />
                      <p className="text-sm font-medium text-slate-900">
                        {loan.quantity}x {loan.component.name} · {loan.student.name}
                      </p>
                      <p className="text-[13px] tabular-nums text-slate-500">
                        Due {loan.returnDate.slice(0, 10)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setReturnTarget(loan);
                        setReturnCondition("GOOD");
                        setReturnDamagedQty(1);
                        setReturnNotes("");
                      }}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Process return
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* PRIORITY TRIAGE QUEUE */}
      {tab === "triage" && (
        <section className="rounded-2xl border border-slate-200/80 bg-white">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading triage queue...</div>
          ) : pendingQueue.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No pending or awaiting-pickup requests in the queue.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingQueue.map((req) => {
                const isCritical =
                  req.priorityScore >= 80 ||
                  (req.isLowStockContention && req.purposeCategory !== "HOBBY_CLUB");
                return (
                  <div
                    key={req.id}
                    className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[13px] font-medium tabular-nums ${
                            isCritical
                              ? "border-amber-200 bg-amber-50 text-amber-800"
                              : "border-slate-200 bg-slate-50 text-slate-700"
                          }`}
                        >
                          Priority {req.priorityScore}/100
                        </span>

                        {isCritical && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[13px] font-medium text-red-700">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            Low-stock contention
                          </span>
                        )}

                        <StatusBadge status={req.status} />
                      </div>

                      <h3 className="text-[15px] font-semibold text-slate-900">
                        {req.quantity}x {req.component.name}
                      </h3>

                      <p className="text-sm text-slate-600">
                        {req.student.name} ({req.student.rollNumber}) ·{" "}
                        <span className="tabular-nums">
                          {req.neededFrom.slice(0, 10)} to {req.returnDate.slice(0, 10)}
                        </span>
                      </p>

                      <p className="text-[13px] text-slate-500">{req.purposeDetail}</p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {req.status === "PENDING" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleApprove(req)}
                            disabled={busyId === req.id}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget(req);
                              setRejectNote("");
                            }}
                            disabled={busyId === req.id}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-[13px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            Reject
                          </button>
                        </>
                      )}

                      {req.status === "APPROVED" && (
                        <button
                          type="button"
                          onClick={() => handleIssue(req)}
                          disabled={busyId === req.id}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          <PackageCheck className="h-4 w-4" aria-hidden="true" />
                          Mark handed over
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ACTIVE LOANS & RETURNS */}
      {tab === "loans" && (
        <section className="rounded-2xl border border-slate-200/80 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[13px] text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-4 py-3 font-medium">Hardware</th>
                  <th className="px-4 py-3 font-medium">Qty</th>
                  <th className="px-4 py-3 font-medium">Return due</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeAndReturned.map((req) => (
                  <tr
                    key={req.id}
                    className={req.isOverdue ? "bg-red-50/40" : "hover:bg-slate-50/60"}
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{req.student.name}</p>
                      <p className="text-[13px] tabular-nums text-slate-500">
                        {req.student.rollNumber}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900">{req.component.name}</p>
                    </td>
                    <td className="px-4 py-3.5 font-medium tabular-nums">{req.quantity}</td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-[13px] tabular-nums text-slate-600">
                      {req.returnDate.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={req.status} isOverdue={req.isOverdue} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {req.status === "ISSUED" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReturnTarget(req);
                            setReturnCondition("GOOD");
                            setReturnDamagedQty(1);
                            setReturnNotes("");
                          }}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-blue-700"
                        >
                          <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                          Process return
                        </button>
                      ) : (
                        <span className="text-[13px] text-slate-500">
                          {req.adminNote || "Logged"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* DAMAGE HOLDS */}
      {tab === "holds" && (
        <section className="rounded-2xl border border-slate-200/80 bg-white">
          {holds.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No damage flags recorded.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {holds.map((hold) => (
                <div
                  key={hold.id}
                  className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={hold.status} />
                      <span className="text-[13px] text-slate-500">
                        {hold.severity.replaceAll("_", " ")} · Qty {hold.quantityDamaged}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {hold.student.name} ({hold.student.rollNumber}) · {hold.component.name}
                    </h3>
                    <p className="text-sm text-slate-600">{hold.notes}</p>
                    {hold.resolutionNote && (
                      <p className="text-[13px] font-medium text-emerald-700">
                        Resolution: {hold.resolutionNote}
                        {hold.restoredToStock ? " (Restored to stock)" : ""}
                      </p>
                    )}
                  </div>

                  {hold.status === "UNRESOLVED" && (
                    <button
                      type="button"
                      onClick={() => {
                        setResolveTarget(hold);
                        setResolutionNote("Replaced with new unit");
                        setRestoredToStock(true);
                      }}
                      className="shrink-0 cursor-pointer rounded-lg bg-emerald-600 px-4 py-2 text-[13px] font-medium text-white hover:bg-emerald-700"
                    >
                      Resolve hold
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* INVENTORY MANAGEMENT */}
      {tab === "inventory" && (
        <section className="space-y-5">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="inv-search"
                  className="mb-1 block text-[13px] font-medium text-slate-600"
                >
                  Search inventory
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="inv-search"
                    type="search"
                    value={invSearch}
                    onChange={(e) => setInvSearch(e.target.value)}
                    placeholder="Filter by component name or rack location..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/60 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="inv-category"
                  className="mb-1 block text-[13px] font-medium text-slate-600"
                >
                  Category
                </label>
                <select
                  id="inv-category"
                  value={invCategory}
                  onChange={(e) => setInvCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                >
                  <option value="ALL">All categories</option>
                  {COMPONENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {filteredComponents.map((comp) => (
              <div
                key={comp.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-blue-200"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-[15px] font-semibold text-slate-900">{comp.name}</h3>
                      <p className="mt-0.5 text-[13px] text-slate-500">
                        {comp.category} · {comp.location}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[13px] font-medium tabular-nums text-slate-700">
                      {comp.usableStock}/{comp.totalStock} usable
                    </span>
                  </div>

                  {comp.damagedStock > 0 && (
                    <p className="text-[13px] font-medium text-red-700">
                      {comp.damagedStock} unit(s) marked damaged
                    </p>
                  )}

                  <ForecastStrip points={comp.forecast14d} usableStock={comp.usableStock} />
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-[13px] text-slate-500">Adjust stock</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAdjustStock(comp, -1)}
                      disabled={busyId === comp.id || comp.totalStock <= comp.damagedStock}
                      aria-label={`Decrease stock for ${comp.name}`}
                      className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1 text-[13px] font-medium tabular-nums text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdjustStock(comp, 1)}
                      disabled={busyId === comp.id}
                      aria-label={`Increase stock for ${comp.name}`}
                      className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1 text-[13px] font-medium tabular-nums text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      +1
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modals */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-2xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-title"
        >
          <form
            onSubmit={handleRejectSubmit}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2 id="reject-title" className="text-lg font-semibold text-slate-900">
              Reject hardware request
            </h2>
            <p className="text-sm text-slate-600">
              Provide a reason for {rejectTarget.student.name} ({rejectTarget.component.name}).
            </p>
            <div>
              <label
                htmlFor="rejectNote"
                className="mb-1 block text-[13px] font-medium text-slate-600"
              >
                Rejection reason
              </label>
              <textarea
                id="rejectNote"
                required
                minLength={3}
                rows={3}
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder="Reserved for Final Year Project contention; please request DHT22 substitute."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === rejectTarget.id}
                className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                Confirm rejection
              </button>
            </div>
          </form>
        </div>
      )}

      {returnTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-2xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="return-title"
        >
          <form
            onSubmit={handleReturnSubmit}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2 id="return-title" className="text-lg font-semibold text-slate-900">
              Return condition check
            </h2>
            <p className="text-sm text-slate-600">
              {returnTarget.quantity}x {returnTarget.component.name} ·{" "}
              <span className="font-medium text-slate-900">{returnTarget.student.name}</span>
            </p>

            <div className="grid grid-cols-3 gap-2">
              {(["GOOD", "DAMAGED", "MISSING"] as const).map((cond) => (
                <button
                  key={cond}
                  type="button"
                  onClick={() => setReturnCondition(cond)}
                  className={`cursor-pointer rounded-lg border py-2 text-[13px] font-medium transition-colors duration-150 ${
                    returnCondition === cond
                      ? cond === "GOOD"
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                        : "border-red-500 bg-red-50 text-red-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {cond === "GOOD" ? "Returned good" : cond === "DAMAGED" ? "Damaged" : "Missing"}
                </button>
              ))}
            </div>

            {returnCondition !== "GOOD" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="returnQty"
                    className="mb-1 block text-[13px] font-medium text-slate-600"
                  >
                    Affected qty
                  </label>
                  <input
                    id="returnQty"
                    type="number"
                    min={1}
                    max={returnTarget.quantity}
                    value={returnDamagedQty}
                    onChange={(e) =>
                      setReturnDamagedQty(
                        Math.max(1, Math.min(returnTarget.quantity, Number(e.target.value) || 1))
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                {returnCondition === "DAMAGED" && (
                  <div>
                    <label
                      htmlFor="returnSeverity"
                      className="mb-1 block text-[13px] font-medium text-slate-600"
                    >
                      Severity
                    </label>
                    <select
                      id="returnSeverity"
                      value={returnSeverity}
                      onChange={(e) =>
                        setReturnSeverity(
                          e.target.value as "MINOR_DAMAGE" | "MAJOR_DAMAGE" | "MISSING"
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="MINOR_DAMAGE">Minor damage</option>
                      <option value="MAJOR_DAMAGE">Major damage</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="returnNotes"
                className="mb-1 block text-[13px] font-medium text-slate-600"
              >
                Inspection notes {returnCondition !== "GOOD" && "(Required)"}
              </label>
              <textarea
                id="returnNotes"
                rows={2}
                required={returnCondition !== "GOOD"}
                value={returnNotes}
                onChange={(e) => setReturnNotes(e.target.value)}
                placeholder={
                  returnCondition === "GOOD"
                    ? "Optional inspection remark..."
                    : "Describe damaged pins, burnt board, or missing parts..."
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === returnTarget.id}
                className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Log return
              </button>
            </div>
          </form>
        </div>
      )}

      {resolveTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-2xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="resolve-title"
        >
          <form
            onSubmit={handleResolveHoldSubmit}
            className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2 id="resolve-title" className="text-lg font-semibold text-slate-900">
              Resolve damage hold
            </h2>
            <p className="text-sm text-slate-600">
              Clear hold for <span className="font-medium text-slate-900">{resolveTarget.student.name}</span>{" "}
              on {resolveTarget.component.name}.
            </p>

            <div className="flex flex-wrap gap-2">
              {["Replaced with new unit", "Lab fine paid & receipt verified"].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setResolutionNote(preset)}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[13px] text-slate-700 hover:bg-slate-100"
                >
                  {preset}
                </button>
              ))}
            </div>

            <div>
              <label
                htmlFor="resNote"
                className="mb-1 block text-[13px] font-medium text-slate-600"
              >
                Resolution note
              </label>
              <input
                id="resNote"
                type="text"
                required
                minLength={3}
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={restoredToStock}
                onChange={(e) => setRestoredToStock(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Restore {resolveTarget.quantityDamaged} unit(s) back to usable stock
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResolveTarget(null)}
                className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === resolveTarget.id}
                className="cursor-pointer rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Clear hold &amp; sync No-Dues
              </button>
            </div>
          </form>
        </div>
      )}

      {showAddComp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-2xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-comp-title"
        >
          <form
            onSubmit={handleAddComponentSubmit}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2 id="add-comp-title" className="text-lg font-semibold text-slate-900">
              Add hardware component
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[13px] font-medium text-slate-600">Name</label>
                <input
                  type="text"
                  required
                  value={newComp.name}
                  onChange={(e) => setNewComp({ ...newComp, name: e.target.value })}
                  placeholder="BMP280 Pressure Sensor"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[13px] font-medium text-slate-600">SKU</label>
                <input
                  type="text"
                  required
                  value={newComp.sku}
                  onChange={(e) => setNewComp({ ...newComp, sku: e.target.value })}
                  placeholder="SENS-BMP280"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-[13px] font-medium text-slate-600">
                  Category
                </label>
                <select
                  value={newComp.category}
                  onChange={(e) =>
                    setNewComp({
                      ...newComp,
                      category: e.target.value as (typeof COMPONENT_CATEGORIES)[number],
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {COMPONENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[13px] font-medium text-slate-600">Voltage</label>
                <select
                  value={newComp.voltageRange}
                  onChange={(e) =>
                    setNewComp({
                      ...newComp,
                      voltageRange: e.target.value as (typeof VOLTAGE_RANGES)[number],
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {VOLTAGE_RANGES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[13px] font-medium text-slate-600">
                  Interface
                </label>
                <select
                  value={newComp.interfaceType}
                  onChange={(e) =>
                    setNewComp({
                      ...newComp,
                      interfaceType: e.target.value as (typeof INTERFACE_TYPES)[number],
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {INTERFACE_TYPES.map((i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[13px] font-medium text-slate-600">
                  Total stock
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  required
                  value={newComp.totalStock}
                  onChange={(e) =>
                    setNewComp({ ...newComp, totalStock: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-medium text-slate-600">
                Shelf location
              </label>
              <input
                type="text"
                required
                value={newComp.location}
                onChange={(e) => setNewComp({ ...newComp, location: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-medium text-slate-600">
                Compatibility notes
              </label>
              <input
                type="text"
                value={newComp.compatibilityNotes}
                onChange={(e) => setNewComp({ ...newComp, compatibilityNotes: e.target.value })}
                placeholder="3.3V logic only; use level shifter with 5V Uno"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddComp(false)}
                className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === "add-comp"}
                className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Save component
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}
