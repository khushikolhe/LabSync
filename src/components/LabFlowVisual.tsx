"use client";

import { useState, useEffect } from "react";
import { Calendar, GitCompareArrows, Layers, ShieldCheck, ArrowRight } from "lucide-react";

interface StageSpec {
  id: string;
  title: string;
  subtitle: string;
  icon: typeof Calendar;
  metricLabel: string;
  metricValue: string;
  bars: number[];
  highlightNote: string;
}

const STAGES: StageSpec[] = [
  {
    id: "forecast",
    title: "Date-window booking",
    subtitle: "Checks day-by-day availability before reserving",
    icon: Calendar,
    metricLabel: "14-day window",
    metricValue: "6 units free",
    bars: [90, 90, 75, 75, 60, 60, 80, 95, 95, 100, 100, 100, 100, 100],
    highlightNote: "Overdue field loans stay locked so future dates never double-book.",
  },
  {
    id: "substitute",
    title: "Compatible substitute",
    subtitle: "Suggests working alternatives when parts run out",
    icon: GitCompareArrows,
    metricLabel: "DHT11 unavailable",
    metricValue: "DHT22 · 100% match",
    bars: [20, 20, 20, 20, 65, 80, 80, 95, 95, 100, 100, 100, 100, 100],
    highlightNote: "Matches voltage and protocol, surfacing safety notes like 3.3V level shifting.",
  },
  {
    id: "priority",
    title: "Priority triage",
    subtitle: "Ranks exam and capstone work first during shortages",
    icon: Layers,
    metricLabel: "Low-stock rule",
    metricValue: "FYP prioritized",
    bars: [35, 35, 25, 25, 20, 20, 50, 70, 85, 85, 90, 90, 100, 100],
    highlightNote: "When stock drops below 20%, academic deadlines automatically rank ahead of clubs.",
  },
  {
    id: "nodues",
    title: "Digital No-Dues",
    subtitle: "Clears automatically once loans and holds hit zero",
    icon: ShieldCheck,
    metricLabel: "Clearance status",
    metricValue: "Cleared",
    bars: [60, 60, 70, 70, 85, 85, 95, 100, 100, 100, 100, 100, 100, 100],
    highlightNote: "Faculty can verify any student certificate live with a single Reference ID.",
  },
];

export function LabFlowVisual() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % STAGES.length);
    }, 3400);
    return () => clearInterval(id);
  }, [paused]);

  const active = STAGES[activeIdx];
  const ActiveIcon = active.icon;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="animate-float-gentle mx-auto max-w-4xl rounded-2xl border border-slate-200/90 bg-white/90 p-5 shadow-[0_14px_40px_-15px_rgba(37,99,235,0.14)] backdrop-blur-md sm:p-7"
    >
      {/* Animated Route Flow Header */}
      <div className="relative">
        <svg
          aria-hidden="true"
          viewBox="0 0 800 36"
          className="pointer-events-none hidden w-full sm:block"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="flowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.6" />
              <stop offset="50%" stopColor="#6366F1" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          <path
            id="labRoutePath"
            d="M 80 18 C 220 4, 340 32, 400 18 C 460 4, 580 32, 720 18"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="2"
          />
          <path
            d="M 80 18 C 220 4, 340 32, 400 18 C 460 4, 580 32, 720 18"
            fill="none"
            stroke="url(#flowGrad)"
            strokeWidth="2.5"
            className="animate-dash-flow"
          />
          <circle r="4.5" fill="#2563EB" opacity="0.9">
            <animateMotion
              dur="4.5s"
              repeatCount="indefinite"
              path="M 80 18 C 220 4, 340 32, 400 18 C 460 4, 580 32, 720 18"
            />
          </circle>
        </svg>

        <div
          role="tablist"
          aria-label="Interactive lab lifecycle"
          className="grid gap-2.5 sm:grid-cols-4"
        >
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const isActive = idx === activeIdx;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setActiveIdx(idx);
                  setPaused(true);
                }}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-[border-color,background-color,transform,box-shadow] duration-200 ${
                  isActive
                    ? " -translate-y-0.5 border-blue-200 bg-gradient-to-br from-blue-50/90 to-indigo-50/70 text-blue-800 shadow-xs"
                    : "border-slate-200/80 bg-white text-slate-600 hover:-translate-y-0.5 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                    isActive ? "scale-110 text-blue-600" : "text-slate-400"
                  }`}
                  aria-hidden="true"
                />
                <span className="text-[13px] font-medium leading-tight">{stage.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Animated Stage Preview */}
      <div className="mt-5 grid gap-5 rounded-xl border border-slate-200/80 bg-subtle-wash p-5 sm:grid-cols-12 sm:items-center">
        <div key={active.id} className="animate-fade-up space-y-2 sm:col-span-7">
          <div className="flex items-center gap-2 text-blue-700">
            <ActiveIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold text-slate-900">{active.title}</span>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">{active.subtitle}</p>
          <p className="text-[13px] leading-relaxed text-slate-500">{active.highlightNote}</p>
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:col-span-5">
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <span className="text-slate-500">{active.metricLabel}</span>
            <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-emerald-700">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              {active.metricValue}
            </span>
          </div>

          <div className="flex h-10 items-end gap-1 rounded-lg bg-slate-50 px-2 py-1.5">
            {active.bars.map((height, i) => (
              <div
                key={i}
                className={`flex-1 rounded-[2px] transition-[height,background-color] duration-500 ease-out ${
                  height <= 25
                    ? "bg-amber-400"
                    : height <= 70
                      ? "bg-blue-400"
                      : "bg-emerald-500"
                }`}
                style={{ height: `${height}%` }}
              />
            ))}
          </div>

          <div className="flex items-center justify-between text-[13px] text-slate-500">
            <span>Live inventory sync</span>
            <span className="inline-flex items-center gap-1 font-medium text-blue-600">
              Interactive <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
