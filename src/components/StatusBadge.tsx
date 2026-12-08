interface StatusBadgeProps {
  status: string;
  isOverdue?: boolean;
}

const STATUS_STYLES: Record<string, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-800",
  APPROVED: "border-blue-200 bg-blue-50 text-blue-800",
  ISSUED: "border-sky-200 bg-sky-50 text-sky-800",
  RETURNED_GOOD: "border-emerald-200 bg-emerald-50 text-emerald-800",
  RETURNED_DAMAGED: "border-red-200 bg-red-50 text-red-800",
  REJECTED: "border-red-200 bg-red-50 text-red-800",
  CANCELLED: "border-slate-200 bg-slate-100 text-slate-600",
  UNRESOLVED: "border-red-200 bg-red-50 text-red-800",
  RESOLVED: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending review",
  APPROVED: "Approved",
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
      <span className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[13px] font-medium text-red-700">
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
        </span>
        Overdue
      </span>
    );
  }

  const cls = STATUS_STYLES[status] ?? "border-slate-200 bg-slate-100 text-slate-700";
  const label = STATUS_LABELS[status] ?? status;

  return (
    <span
      className={`inline-flex whitespace-nowrap items-center rounded-full border px-2.5 py-0.5 text-[13px] font-medium ${cls}`}
    >
      {label}
    </span>
  );
}
