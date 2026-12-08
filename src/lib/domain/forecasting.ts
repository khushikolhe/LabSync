export type CommitmentStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "ISSUED"
  | "RETURNED_GOOD"
  | "RETURNED_DAMAGED"
  | "CANCELLED";

export interface ForecastableRequest {
  id?: string;
  componentId?: string;
  quantity: number;
  status: CommitmentStatus | string;
  neededFrom: Date | string;
  returnDate: Date | string;
}

export interface DailyForecastPoint {
  date: string;
  committedQty: number;
  availableQty: number;
  overdueHeldQty: number;
  isLowStock: boolean;
}

export interface WindowAvailabilityResult {
  canFulfill: boolean;
  usableStock: number;
  minAvailableInWindow: number;
  maxCommittedInWindow: number;
  overdueBlockingQty: number;
  nextAvailableDate: string | null;
}

const ACTIVE_COMMITMENT_STATUSES = new Set(["PENDING", "APPROVED", "ISSUED"]);

/** Normalizes any Date or ISO string to UTC midnight for deterministic day comparisons. */
export function toUtcDay(input: Date | string): Date {
  const d = typeof input === "string" ? new Date(input) : new Date(input.getTime());
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function addUtcDays(date: Date, days: number): Date {
  const d = toUtcDay(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

export function formatUtcDate(date: Date): string {
  return toUtcDay(date).toISOString().slice(0, 10);
}

export function computeUsableStock(totalStock: number, damagedStock: number): number {
  return Math.max(0, totalStock - damagedStock);
}

/**
 * An ISSUED loan whose returnDate has passed relative to referenceToday
 * remains held indefinitely until physically returned, preventing phantom restocks.
 */
export function isRequestOverdue(
  req: Pick<ForecastableRequest, "status" | "returnDate">,
  referenceToday: Date | string = new Date()
): boolean {
  if (req.status !== "ISSUED") return false;
  return toUtcDay(req.returnDate).getTime() < toUtcDay(referenceToday).getTime();
}

function isCommittedOnDay(
  req: ForecastableRequest,
  day: Date,
  referenceToday: Date
): { committed: boolean; isOverdue: boolean } {
  if (!ACTIVE_COMMITMENT_STATUSES.has(req.status)) {
    return { committed: false, isOverdue: false };
  }

  const dayTime = day.getTime();
  const start = toUtcDay(req.neededFrom).getTime();
  const end = toUtcDay(req.returnDate).getTime();
  const overdue = isRequestOverdue(req, referenceToday);

  if (overdue) {
    // Overdue ISSUED hardware blocks stock from its original start date onwards across the horizon
    return { committed: dayTime >= start, isOverdue: dayTime >= start };
  }

  return { committed: dayTime >= start && dayTime <= end, isOverdue: false };
}

export function getDailyAvailabilityForecast(
  usableStock: number,
  requests: ForecastableRequest[],
  startDate: Date | string,
  days = 14,
  referenceToday: Date | string = startDate
): DailyForecastPoint[] {
  const safeUsable = Math.max(0, usableStock);
  const start = toUtcDay(startDate);
  const today = toUtcDay(referenceToday);
  const forecast: DailyForecastPoint[] = [];

  for (let i = 0; i < days; i++) {
    const day = addUtcDays(start, i);
    let committedQty = 0;
    let overdueHeldQty = 0;

    for (const req of requests) {
      const { committed, isOverdue } = isCommittedOnDay(req, day, today);
      if (committed) {
        committedQty += req.quantity;
        if (isOverdue) {
          overdueHeldQty += req.quantity;
        }
      }
    }

    const availableQty = Math.max(0, safeUsable - committedQty);
    const isLowStock = safeUsable > 0 ? availableQty / safeUsable < 0.2 : true;

    forecast.push({
      date: formatUtcDate(day),
      committedQty,
      availableQty,
      overdueHeldQty,
      isLowStock,
    });
  }

  return forecast;
}

export function checkWindowAvailability(
  usableStock: number,
  requests: ForecastableRequest[],
  neededFrom: Date | string,
  returnDate: Date | string,
  requestedQty: number,
  referenceToday: Date | string = new Date()
): WindowAvailabilityResult {
  const safeUsable = Math.max(0, usableStock);
  const start = toUtcDay(neededFrom);
  const end = toUtcDay(returnDate);
  const today = toUtcDay(referenceToday);

  if (requestedQty <= 0 || end.getTime() < start.getTime()) {
    return {
      canFulfill: false,
      usableStock: safeUsable,
      minAvailableInWindow: 0,
      maxCommittedInWindow: 0,
      overdueBlockingQty: 0,
      nextAvailableDate: null,
    };
  }

  const windowDays =
    Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const points = getDailyAvailabilityForecast(
    safeUsable,
    requests,
    start,
    windowDays,
    today
  );

  let minAvailableInWindow = safeUsable;
  let maxCommittedInWindow = 0;
  let overdueBlockingQty = 0;

  for (const pt of points) {
    if (pt.availableQty < minAvailableInWindow) minAvailableInWindow = pt.availableQty;
    if (pt.committedQty > maxCommittedInWindow) maxCommittedInWindow = pt.committedQty;
    if (pt.overdueHeldQty > overdueBlockingQty) overdueBlockingQty = pt.overdueHeldQty;
  }

  const canFulfill = minAvailableInWindow >= requestedQty;

  let nextAvailableDate: string | null = null;
  if (canFulfill) {
    nextAvailableDate = formatUtcDate(start);
  } else if (safeUsable - overdueBlockingQty >= requestedQty) {
    // Scan up to 60 days ahead to find the earliest date where at least requestedQty is free
    const horizon = getDailyAvailabilityForecast(safeUsable, requests, start, 60, today);
    const firstMatch = horizon.find((pt) => pt.availableQty >= requestedQty);
    nextAvailableDate = firstMatch ? firstMatch.date : null;
  }

  return {
    canFulfill,
    usableStock: safeUsable,
    minAvailableInWindow,
    maxCommittedInWindow,
    overdueBlockingQty,
    nextAvailableDate,
  };
}
