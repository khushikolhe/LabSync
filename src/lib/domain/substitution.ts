import {
  checkWindowAvailability,
  computeUsableStock,
  type ForecastableRequest,
} from "./forecasting";

export interface ComponentSpec {
  id: string;
  name: string;
  sku: string;
  category: string;
  voltageRange: string;
  interfaceType: string;
  compatibilityNotes: string;
  totalStock: number;
  damagedStock: number;
  location: string;
}

export interface SubstitutionMatch {
  component: ComponentSpec;
  matchScore: number;
  availableInWindow: number;
  matchReasons: string[];
  compatibilityNotes: string;
}

function parseVoltages(range: string): number[] {
  const matches = range.match(/\d+(\.\d+)?/g);
  if (!matches) return [];
  return matches.map((v) => Number.parseFloat(v)).filter((n) => !Number.isNaN(n));
}

function scoreVoltage(targetVoltage: string, candidateVoltage: string): {
  points: number;
  reason: string | null;
} {
  const t = targetVoltage.trim().toLowerCase();
  const c = candidateVoltage.trim().toLowerCase();
  if (t === c) {
    return { points: 25, reason: `Exact voltage match (${candidateVoltage})` };
  }

  const tNums = parseVoltages(t);
  const cNums = parseVoltages(c);
  if (tNums.length === 0 || cNums.length === 0) {
    return { points: 0, reason: null };
  }

  const tMin = Math.min(...tNums);
  const tMax = Math.max(...tNums);
  const cMin = Math.min(...cNums);
  const cMax = Math.max(...cNums);

  // Overlapping voltage ranges (e.g. 3.3V-5V supports 3.3V or 5V)
  if (cMin <= tMax && tMin <= cMax) {
    return {
      points: 15,
      reason: `Compatible voltage range (${candidateVoltage} vs ${targetVoltage})`,
    };
  }

  return { points: 0, reason: null };
}

function tokenizeProtocols(iface: string): string[] {
  return iface
    .split(/[/,&+\s]+/)
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
}

function scoreInterface(targetIface: string, candidateIface: string): {
  points: number;
  reason: string | null;
} {
  const t = targetIface.trim().toLowerCase();
  const c = candidateIface.trim().toLowerCase();

  if (t === c) {
    return { points: 25, reason: `Exact interface match (${candidateIface})` };
  }

  const tTokens = tokenizeProtocols(t);
  const cTokens = tokenizeProtocols(c);
  const shared = tTokens.filter((token) => cTokens.includes(token));

  if (shared.length > 0) {
    return {
      points: 18,
      reason: `Shared protocol support (${shared.join(", ").toUpperCase()})`,
    };
  }

  if (cTokens.length > 1) {
    return {
      points: 10,
      reason: `Multi-protocol interface (${candidateIface})`,
    };
  }

  return { points: 0, reason: null };
}

function detectFunctionalFamily(comp: ComponentSpec): string | null {
  const text = `${comp.name} ${comp.sku} ${comp.compatibilityNotes}`.toLowerCase();
  if (/(temp|humidity|dht|bme|bmp|env|therm)/.test(text)) return "thermal_env";
  if (/(ultrasonic|distance|rangefinder|hc-sr04|lidar|tof)/.test(text)) return "distance";
  if (/(imu|gyro|accel|mpu6050)/.test(text)) return "motion_imu";
  if (/(current|ina219|watt|ammeter)/.test(text)) return "power_sense";
  if (/(servo|sg90)/.test(text)) return "servo";
  if (/(motor|h-bridge|l298n|stepper)/.test(text)) return "motor_driver";
  if (/(level shifter|lvlshift|logic converter)/.test(text)) return "level_shifter";
  if (/(breadboard|jumper)/.test(text)) return "prototyping_board";
  if (/(power supply|mb102)/.test(text)) return "power_supply";
  return null;
}

export function findCompatibleSubstitutions(params: {
  target: ComponentSpec;
  catalog: ComponentSpec[];
  requestsByComponent: Record<string, ForecastableRequest[]>;
  neededFrom: Date | string;
  returnDate: Date | string;
  requestedQty: number;
  referenceToday?: Date | string;
  limit?: number;
}): SubstitutionMatch[] {
  const {
    target,
    catalog,
    requestsByComponent,
    neededFrom,
    returnDate,
    requestedQty,
    referenceToday = new Date(),
    limit = 3,
  } = params;

  const targetFamily = detectFunctionalFamily(target);
  const matches: SubstitutionMatch[] = [];

  for (const candidate of catalog) {
    if (candidate.id === target.id) continue;

    if (candidate.category.trim().toLowerCase() !== target.category.trim().toLowerCase()) {
      // Do not recommend unrelated component categories (e.g. multimeters for sensors)
      continue;
    }

    const candidateFamily = detectFunctionalFamily(candidate);
    if (targetFamily && candidateFamily && targetFamily !== candidateFamily) {
      // Avoid suggesting functionally unrelated parts within broad categories (e.g. ultrasonic for temp sensor)
      continue;
    }

    const usable = computeUsableStock(candidate.totalStock, candidate.damagedStock);
    const candidateRequests = requestsByComponent[candidate.id] ?? [];
    const availability = checkWindowAvailability(
      usable,
      candidateRequests,
      neededFrom,
      returnDate,
      requestedQty,
      referenceToday
    );

    if (!availability.canFulfill) continue;

    let matchScore = 50;
    const matchReasons: string[] = [`Same category (${candidate.category})`];

    if (targetFamily && candidateFamily === targetFamily) {
      matchReasons.push("Equivalent measurement/function");
    }

    const vScore = scoreVoltage(target.voltageRange, candidate.voltageRange);
    if (vScore.points > 0 && vScore.reason) {
      matchScore += vScore.points;
      matchReasons.push(vScore.reason);
    }

    const iScore = scoreInterface(target.interfaceType, candidate.interfaceType);
    if (iScore.points > 0 && iScore.reason) {
      matchScore += iScore.points;
      matchReasons.push(iScore.reason);
    }

    if (matchScore >= 50) {
      matches.push({
        component: candidate,
        matchScore,
        availableInWindow: availability.minAvailableInWindow,
        matchReasons,
        compatibilityNotes:
          candidate.compatibilityNotes ||
          `Verify pinout and ${candidate.voltageRange} (${candidate.interfaceType}) wiring before integration.`,
      });
    }
  }

  matches.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    return b.availableInWindow - a.availableInWindow;
  });

  return matches.slice(0, limit);
}
