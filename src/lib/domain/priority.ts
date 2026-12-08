import { toUtcDay } from "./forecasting";

export type PurposeTier =
  | "FINAL_YEAR_PROJECT"
  | "COURSE_LAB_EXAM"
  | "CAPSTONE_PROJECT"
  | "RESEARCH"
  | "HOBBY_CLUB";

export type PriorityTier = "CRITICAL_CONTENTION" | "HIGH" | "STANDARD";

export interface PriorityCalculationInput {
  purposeCategory: PurposeTier;
  neededFrom: Date | string;
  requestedQty: number;
  availableBeforeRequest: number;
  usableStock: number;
  competingLowPriorityCount?: number;
  referenceToday?: Date | string;
}

export interface PriorityCalculationResult {
  priorityScore: number;
  priorityTier: PriorityTier;
  isLowStockContention: boolean;
  priorityReason: string;
}

const PURPOSE_WEIGHTS: Record<PurposeTier, number> = {
  FINAL_YEAR_PROJECT: 50,
  COURSE_LAB_EXAM: 45,
  CAPSTONE_PROJECT: 35,
  RESEARCH: 25,
  HOBBY_CLUB: 10,
};

const PURPOSE_LABELS: Record<PurposeTier, string> = {
  FINAL_YEAR_PROJECT: "Final Year Project",
  COURSE_LAB_EXAM: "Course Lab Exam",
  CAPSTONE_PROJECT: "Capstone Project",
  RESEARCH: "Faculty/Student Research",
  HOBBY_CLUB: "Hobby / Club Build",
};

const ACADEMIC_PRIORITY_PURPOSES = new Set<PurposeTier>([
  "FINAL_YEAR_PROJECT",
  "COURSE_LAB_EXAM",
  "CAPSTONE_PROJECT",
  "RESEARCH",
]);

export function calculatePriorityScore(
  input: PriorityCalculationInput
): PriorityCalculationResult {
  const {
    purposeCategory,
    neededFrom,
    requestedQty,
    availableBeforeRequest,
    usableStock,
    competingLowPriorityCount = 0,
    referenceToday = new Date(),
  } = input;

  const baseWeight = PURPOSE_WEIGHTS[purposeCategory] ?? 10;
  const startDay = toUtcDay(neededFrom);
  const today = toUtcDay(referenceToday);
  const diffDays = Math.round(
    (startDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  let urgencyWeight = 5;
  let urgencyLabel = "standard timeline (>5 days)";
  if (diffDays <= 2) {
    urgencyWeight = 25;
    urgencyLabel = "urgent deadline (within 48h)";
  } else if (diffDays <= 5) {
    urgencyWeight = 15;
    urgencyLabel = "near-term deadline (within 5 days)";
  }

  const remainingAfter = Math.max(0, availableBeforeRequest - requestedQty);
  const isBelowTwentyPercent =
    usableStock > 0 && remainingAfter / usableStock < 0.2;

  let contentionWeight = 0;
  const isAcademic = ACADEMIC_PRIORITY_PURPOSES.has(purposeCategory);
  const isLowStockContention = isBelowTwentyPercent && isAcademic;

  if (isLowStockContention) {
    contentionWeight = 20;
  }

  const priorityScore = Math.min(
    100,
    baseWeight + urgencyWeight + contentionWeight
  );

  let priorityTier: PriorityTier = "STANDARD";
  if (isLowStockContention || priorityScore >= 80) {
    priorityTier = "CRITICAL_CONTENTION";
  } else if (priorityScore >= 55) {
    priorityTier = "HIGH";
  }

  const purposeLabel = PURPOSE_LABELS[purposeCategory];
  let priorityReason = `${purposeLabel} (+${baseWeight}), ${urgencyLabel} (+${urgencyWeight})`;

  if (isLowStockContention) {
    const pctRemaining = Math.round((remainingAfter / usableStock) * 100);
    const conflictNote =
      competingLowPriorityCount > 0
        ? ` prioritized over ${competingLowPriorityCount} lower-tier request(s)`
        : " flagged for priority allocation";
    priorityReason = `Low stock (${pctRemaining}% left): ${purposeLabel}${conflictNote} (+${contentionWeight} contention)`;
  } else if (isBelowTwentyPercent && !isAcademic) {
    priorityReason = `Low stock (<20%): ${purposeLabel} ranked behind academic/exam deadlines`;
  }

  return {
    priorityScore,
    priorityTier,
    isLowStockContention,
    priorityReason,
  };
}
