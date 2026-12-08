"use client";

import type { DailyForecastPoint } from "@/lib/domain/forecasting";

interface ForecastStripProps {
  points: DailyForecastPoint[];
  usableStock: number;
}

export function ForecastStrip({ points, usableStock }: ForecastStripProps) {
  const maxVal = Math.max(usableStock, 1);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[13px] text-slate-400">
        <span>14-day stock forecast</span>
        <span className="font-mono font-medium tabular-nums text-slate-200">
          {points[0]?.availableQty ?? 0}/{usableStock} free today
        </span>
      </div>
      <div
        className="flex h-7 items-end gap-1 rounded-lg border border-slate-800 bg-[#090D16] px-2 py-1.5"
        role="img"
        aria-label={`14-day stock forecast starting at ${points[0]?.availableQty ?? 0} of ${usableStock} usable units`}
      >
        {points.map((pt) => {
          const pct = Math.max(12, Math.round((pt.availableQty / maxVal) * 100));
          let barColor = "bg-emerald-500";
          if (pt.availableQty === 0) {
            barColor = pt.overdueHeldQty > 0 ? "bg-red-500" : "bg-red-500/40";
          } else if (pt.isLowStock) {
            barColor = "bg-amber-500";
          }

          return (
            <div
              key={pt.date}
              title={`${pt.date}: ${pt.availableQty}/${usableStock} available${
                pt.overdueHeldQty > 0 ? ` (${pt.overdueHeldQty} overdue held)` : ""
              }`}
              className="flex h-full flex-1 items-end"
            >
              <div
                className={`w-full rounded-[2px] transition-[height,background-color] duration-150 ease-out ${barColor}`}
                style={{ height: `${pt.availableQty === 0 ? 18 : pct}%` }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
