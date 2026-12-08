"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  Printer,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";

interface VerificationPayload {
  referenceId: string;
  verifiedAt: string;
  isValid: boolean;
  issuedAt: string;
  student: {
    name: string;
    rollNumber: string | null;
    department: string;
  };
  evaluation: {
    isEligible: boolean;
    activeLoansCount: number;
    pendingRequestsCount: number;
    unresolvedDamageFlagsCount: number;
    blockers: string[];
    advisories: string[];
  };
}

export function VerifyClient({ initialRefId }: { initialRefId?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialRefId || "");
  const [loading, setLoading] = useState(Boolean(initialRefId));
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerificationPayload | null>(null);

  const verifyId = useCallback(async (refId: string) => {
    const clean = refId.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/verify/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        setResult(null);
        setError(data.error?.message || "Certificate not found.");
        return;
      }
      setResult(data);
    } catch {
      setResult(null);
      setError("Failed to contact verification endpoint.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialRefId) {
      verifyId(initialRefId);
    }
  }, [initialRefId, verifyId]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const clean = query.trim().toUpperCase();
    if (!clean) return;
    router.push(`/verify/${encodeURIComponent(clean)}`);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <div className="no-print space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Public Lab No-Dues Verification
        </h1>
        <p className="max-w-[65ch] text-sm text-slate-400">
          Faculty and exam coordinators can enter a student&apos;s Digital No-Dues Reference ID to
          verify live hardware clearance against the campus laboratory database.
        </p>
      </div>

      <form onSubmit={handleSearch} className="no-print flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ND-2026-CS2026042-XXXXXX"
            aria-label="Digital No-Dues Reference ID"
            className="w-full rounded-lg border border-slate-700 bg-[#111827] py-2.5 pl-9 pr-3 font-mono text-sm tabular-nums text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="cursor-pointer rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-cyan-400 disabled:opacity-60"
        >
          {loading ? "Verifying..." : "Verify ID"}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300"
        >
          {error}
        </div>
      )}

      {result && (
        <article className="rounded-xl border border-slate-800 bg-[#111827] p-6 sm:p-8 print:border-slate-300 print:bg-white print:text-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5 print:border-slate-200">
            <div className="flex items-center gap-3.5">
              {result.isValid ? (
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
                  <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                </div>
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-red-500/40 bg-red-500/15 text-red-400">
                  <ShieldAlert className="h-6 w-6" aria-hidden="true" />
                </div>
              )}
              <div>
                <p className="font-mono text-[13px] font-medium text-cyan-400 print:text-slate-600">
                  LabSync official clearance record
                </p>
                <h2 className="text-xl font-bold text-white print:text-slate-900">
                  {result.isValid ? "Cleared: No hardware dues" : "Hold active: Not cleared"}
                </h2>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[13px] font-semibold ${
                result.isValid
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 print:text-emerald-800"
                  : "border-red-500/40 bg-red-500/15 text-red-300 print:text-red-800"
              }`}
            >
              {result.isValid ? (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <XCircle className="h-4 w-4" aria-hidden="true" />
              )}
              {result.isValid ? "Valid" : "Revoked / On hold"}
            </span>
          </div>

          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-[#090D16] p-4 print:border-slate-200 print:bg-slate-50">
              <dt className="text-[13px] font-medium text-slate-400">Student name</dt>
              <dd className="mt-1 text-base font-semibold text-white print:text-slate-900">
                {result.student.name}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#090D16] p-4 print:border-slate-200 print:bg-slate-50">
              <dt className="text-[13px] font-medium text-slate-400">Roll number</dt>
              <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-white print:text-slate-900">
                {result.student.rollNumber || "N/A"}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#090D16] p-4 print:border-slate-200 print:bg-slate-50">
              <dt className="text-[13px] font-medium text-slate-400">Department</dt>
              <dd className="mt-1 text-sm font-medium text-white print:text-slate-900">
                {result.student.department}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#090D16] p-4 print:border-slate-200 print:bg-slate-50">
              <dt className="text-[13px] font-medium text-slate-400">Certificate Reference ID</dt>
              <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-cyan-300 print:text-slate-900">
                {result.referenceId}
              </dd>
            </div>
          </dl>

          {!result.isValid && result.evaluation.blockers.length > 0 && (
            <div className="mt-5 rounded-lg border border-red-500/40 bg-red-500/10 p-4">
              <h3 className="text-[13px] font-semibold text-red-300">Clearance blockers</h3>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-red-200">
                {result.evaluation.blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          )}

          {result.isValid && (
            <p className="mt-5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200 print:text-emerald-900">
              Verified against live campus lab database: 0 active hardware loans and 0 unresolved
              damage or missing equipment holds.
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-[13px] text-slate-400 print:border-slate-200">
            <div className="flex items-center gap-1.5 font-mono tabular-nums">
              <Clock className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              Verified at {new Date(result.verifiedAt).toLocaleString()}
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#090D16] px-3.5 py-1.5 text-[13px] font-medium text-slate-200 hover:border-cyan-500/50 hover:text-white"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print certificate
            </button>
          </div>
        </article>
      )}
    </div>
  );
}
