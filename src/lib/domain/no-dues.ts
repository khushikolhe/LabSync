import { createHash } from "crypto";

export interface NoDuesEvaluationInput {
  activeLoansCount: number;
  pendingRequestsCount: number;
  unresolvedDamageFlagsCount: number;
}

export interface NoDuesEvaluationResult {
  isEligible: boolean;
  activeLoansCount: number;
  pendingRequestsCount: number;
  unresolvedDamageFlagsCount: number;
  blockers: string[];
  advisories: string[];
}

export function evaluateNoDuesEligibility(
  input: NoDuesEvaluationInput
): NoDuesEvaluationResult {
  const { activeLoansCount, pendingRequestsCount, unresolvedDamageFlagsCount } = input;
  const blockers: string[] = [];
  const advisories: string[] = [];

  if (activeLoansCount > 0) {
    blockers.push(
      `${activeLoansCount} active hardware loan(s) (Approved/Issued) must be returned first.`
    );
  }

  if (unresolvedDamageFlagsCount > 0) {
    blockers.push(
      `${unresolvedDamageFlagsCount} unresolved damage/missing equipment hold(s) require Lab Admin settlement.`
    );
  }

  if (pendingRequestsCount > 0) {
    advisories.push(
      `${pendingRequestsCount} pending request(s) await review (cancel or wait if no longer needed).`
    );
  }

  return {
    isEligible: activeLoansCount === 0 && unresolvedDamageFlagsCount === 0,
    activeLoansCount,
    pendingRequestsCount,
    unresolvedDamageFlagsCount,
    blockers,
    advisories,
  };
}

export function generateNoDuesReferenceId(
  studentId: string,
  rollNumber: string | null | undefined,
  year = new Date().getUTCFullYear()
): string {
  const cleanRoll = (rollNumber || "STUDENT")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10);
  const digest = createHash("sha256")
    .update(`${studentId}:${cleanRoll}:${year}`)
    .digest("hex")
    .slice(0, 6)
    .toUpperCase();

  return `ND-${year}-${cleanRoll || "LAB"}-${digest}`;
}
