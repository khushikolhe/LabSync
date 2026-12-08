interface StatusBadgeProps {
  status: string;
  isOverdue?: boolean;
}

const STATUS_STYLES: Record<string, string> = {
  PENDING: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  APPROVED: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
  ISSUED: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  RETURNED_GOOD: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  RETURNED_DAMAGED: "border-red-500/30 bg-red-500/10 text-red-300",
  REJECTED: "border-red-500/30 bg-red-500/10 text-red-300",
  CANCELLED: "border-slate-700 bg-slate-800/70 text-slate-400",
  UNRESOLVED: "border-red-500/30 bg-red-500/10 text-red-300",
  RESOLVED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
};

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending review",
  APPROVED: "Approved for pickup",
  ISSUED: "Issued",
  RETURNED_GOOD: "Returned good",
  RETURNED_DAMAGED: "Returned damaged",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  UNRESOLVED: "Unresolved hold",
  RESOLVED: "Hold resolved",
};

export function StatusBadge({ status, isOverdue }: StatusBadgeProps) {
  if (isOverdue) {
    return (
      <span className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-0.5 font-mono text-[13px] font-semibold text-red-300">
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
        </span>
        Overdue
      </span>
    );
  }

  const cls = STATUS_STYLES[status] ?? "border-slate-700 bg-slate-800 text-slate-300";
  const label = STATUS_LABELS[status] ?? status;

  return (
    <span
      className={`inline-flex whitespace-nowrap items-center rounded-full border px-2.5 py-0.5 text-[13px] font-medium ${cls}`}
    >
      {label}
    </span>
  );
}
