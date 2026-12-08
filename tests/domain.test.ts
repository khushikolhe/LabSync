import { describe, it, expect, beforeAll } from "vitest";
import {
  addUtcDays,
  checkWindowAvailability,
  computeUsableStock,
  formatUtcDate,
  getDailyAvailabilityForecast,
  toUtcDay,
  type ForecastableRequest,
} from "@/lib/domain/forecasting";
import { findCompatibleSubstitutions, type ComponentSpec } from "@/lib/domain/substitution";
import { calculatePriorityScore } from "@/lib/domain/priority";
import { evaluateNoDuesEligibility, generateNoDuesReferenceId } from "@/lib/domain/no-dues";
import { createRequestSchema, returnCheckSchema } from "@/lib/validation";
import { assertAuthenticated, assertRole } from "@/lib/rbac";
import { ApiError } from "@/lib/api-error";
import { signSessionToken, verifySessionToken } from "@/lib/session-token";

describe("1. Stock Deduction, Forecasting & Overbooking Prevention", () => {
  const today = toUtcDay("2026-12-08");

  it("subtracts damagedStock from totalStock to compute usableStock", () => {
    expect(computeUsableStock(10, 2)).toBe(8);
    expect(computeUsableStock(3, 5)).toBe(0);
  });

  it("blocks overlapping date-range reservations that exceed usable stock and allows non-overlapping future windows", () => {
    const requests: ForecastableRequest[] = [
      {
        quantity: 4,
        status: "ISSUED",
        neededFrom: addUtcDays(today, 0),
        returnDate: addUtcDays(today, 3),
      },
      {
        quantity: 1,
        status: "PENDING",
        neededFrom: addUtcDays(today, 1),
        returnDate: addUtcDays(today, 4),
      },
    ];

    // Usable stock = 6. On days +1..+3, 5 are committed (1 free). Requesting 2 must fail.
    const overlapping = checkWindowAvailability(
      6,
      requests,
      addUtcDays(today, 1),
      addUtcDays(today, 3),
      2,
      today
    );
    expect(overlapping.canFulfill).toBe(false);
    expect(overlapping.minAvailableInWindow).toBe(1);
    expect(overlapping.nextAvailableDate).toBe(formatUtcDate(addUtcDays(today, 4)));

    // After day +4, all 6 units are free. Requesting 6 on days +5..+8 must succeed.
    const futureWindow = checkWindowAvailability(
      6,
      requests,
      addUtcDays(today, 5),
      addUtcDays(today, 8),
      6,
      today
    );
    expect(futureWindow.canFulfill).toBe(true);
    expect(futureWindow.minAvailableInWindow).toBe(6);
  });

  it("holds overdue ISSUED loans indefinitely across future dates to prevent phantom restocks", () => {
    const requests: ForecastableRequest[] = [
      {
        quantity: 3,
        status: "ISSUED",
        neededFrom: addUtcDays(today, -6),
        returnDate: addUtcDays(today, -1), // Overdue relative to today!
      },
    ];

    // Usable stock = 4, 3 overdue held -> only 1 unit available even 10 days from now
    const forecast = getDailyAvailabilityForecast(4, requests, today, 14, today);
    expect(forecast.every((pt) => pt.overdueHeldQty === 3 && pt.availableQty === 1)).toBe(true);

    const check = checkWindowAvailability(
      4,
      requests,
      addUtcDays(today, 5),
      addUtcDays(today, 7),
      2,
      today
    );
    expect(check.canFulfill).toBe(false);
    expect(check.overdueBlockingQty).toBe(3);
    expect(check.nextAvailableDate).toBeNull();
  });
});

describe("2. Rule-Based Component Substitution Engine", () => {
  const today = toUtcDay("2026-12-08");

  const dht11: ComponentSpec = {
    id: "comp-dht11",
    name: "DHT11 Temperature & Humidity Sensor",
    sku: "SENS-DHT11",
    category: "Sensors",
    voltageRange: "3.3V-5V",
    interfaceType: "Digital",
    compatibilityNotes: "Basic accuracy",
    totalStock: 6,
    damagedStock: 0,
    location: "Rack B2",
  };

  const dht22: ComponentSpec = {
    id: "comp-dht22",
    name: "DHT22 Precision Temp/Humidity Sensor",
    sku: "SENS-DHT22",
    category: "Sensors",
    voltageRange: "3.3V-5V",
    interfaceType: "Digital",
    compatibilityNotes: "Direct upgrade for DHT11; update library type to DHT22.",
    totalStock: 8,
    damagedStock: 0,
    location: "Rack B2",
  };

  const bme280: ComponentSpec = {
    id: "comp-bme280",
    name: "BME280 Environmental Sensor",
    sku: "SENS-BME280",
    category: "Sensors",
    voltageRange: "3.3V",
    interfaceType: "I2C/SPI",
    compatibilityNotes: "3.3V logic only — use a bidirectional level shifter with 5V boards.",
    totalStock: 5,
    damagedStock: 0,
    location: "Rack B2",
  };

  const multimeter: ComponentSpec = {
    id: "comp-fluke",
    name: "Fluke 115 Digital Multimeter",
    sku: "TEST-FLUKE115",
    category: "Test & Measurement",
    voltageRange: "9V Battery",
    interfaceType: "Probe",
    compatibilityNotes: "True-RMS multimeter",
    totalStock: 6,
    damagedStock: 0,
    location: "Cabinet E1",
  };

  const outOfStockSensor: ComponentSpec = {
    id: "comp-hcsr04",
    name: "HC-SR04 Ultrasonic Distance Sensor",
    sku: "SENS-HCSR04",
    category: "Sensors",
    voltageRange: "5V",
    interfaceType: "Digital",
    compatibilityNotes: "5V echo",
    totalStock: 2,
    damagedStock: 2, // 0 usable!
    location: "Rack B1",
  };

  it("recommends ranked compatible in-stock alternatives and excludes unrelated or out-of-stock parts", () => {
    const subs = findCompatibleSubstitutions({
      target: dht11,
      catalog: [dht11, dht22, bme280, multimeter, outOfStockSensor],
      requestsByComponent: {},
      neededFrom: today,
      returnDate: addUtcDays(today, 3),
      requestedQty: 2,
      referenceToday: today,
    });

    expect(subs.length).toBe(2);
    expect(subs[0].component.sku).toBe("SENS-DHT22");
    expect(subs[0].matchScore).toBe(100);
    expect(subs[1].component.sku).toBe("SENS-BME280");
    expect(subs[1].compatibilityNotes).toContain("level shifter");
    expect(subs.some((s) => s.component.sku === "TEST-FLUKE115")).toBe(false);
    expect(subs.some((s) => s.component.sku === "SENS-HCSR04")).toBe(false);
  });
});

describe("3. Priority Contention Scoring & No-Dues Clearance", () => {
  const today = toUtcDay("2026-12-08");

  it("elevates Final Year Project above Hobby Club with contention boost when remaining stock drops below 20%", () => {
    const fyp = calculatePriorityScore({
      purposeCategory: "FINAL_YEAR_PROJECT",
      neededFrom: addUtcDays(today, 1),
      requestedQty: 2,
      availableBeforeRequest: 3, // Remaining = 1 / 10 = 10% < 20%
      usableStock: 10,
      competingLowPriorityCount: 1,
      referenceToday: today,
    });

    const hobby = calculatePriorityScore({
      purposeCategory: "HOBBY_CLUB",
      neededFrom: addUtcDays(today, 1),
      requestedQty: 2,
      availableBeforeRequest: 3,
      usableStock: 10,
      referenceToday: today,
    });

    expect(fyp.isLowStockContention).toBe(true);
    expect(fyp.priorityTier).toBe("CRITICAL_CONTENTION");
    expect(fyp.priorityScore).toBe(95);
    expect(hobby.priorityScore).toBe(35);
    expect(fyp.priorityScore).toBeGreaterThan(hobby.priorityScore);
  });

  it("grants No-Dues eligibility only when activeLoans === 0 and unresolvedDamageFlags === 0", () => {
    const eligible = evaluateNoDuesEligibility({
      activeLoansCount: 0,
      pendingRequestsCount: 1,
      unresolvedDamageFlagsCount: 0,
    });
    expect(eligible.isEligible).toBe(true);
    expect(eligible.blockers).toHaveLength(0);

    const blockedByLoan = evaluateNoDuesEligibility({
      activeLoansCount: 1,
      pendingRequestsCount: 0,
      unresolvedDamageFlagsCount: 0,
    });
    expect(blockedByLoan.isEligible).toBe(false);

    const blockedByFlag = evaluateNoDuesEligibility({
      activeLoansCount: 0,
      pendingRequestsCount: 0,
      unresolvedDamageFlagsCount: 1,
    });
    expect(blockedByFlag.isEligible).toBe(false);

    const ref = generateNoDuesReferenceId("user-123", "CS2026-042", 2026);
    expect(ref).toMatch(/^ND-2026-CS2026042-[A-F0-9]{6}$/);
  });
});

describe("4. Input Validation & RBAC Security Guards", () => {
  beforeAll(() => {
    process.env.JWT_SECRET = "test-secret-key-at-least-32-characters-long";
  });

  it("rejects negative quantities, past neededFrom dates, inverted returnDate, and XSS payloads", () => {
    const todayStr = formatUtcDate(new Date());
    const futureStr = formatUtcDate(addUtcDays(new Date(), 4));
    const pastStr = formatUtcDate(addUtcDays(new Date(), -2));

    expect(
      createRequestSchema.safeParse({
        componentId: "c1",
        quantity: 0,
        purposeCategory: "RESEARCH",
        purposeDetail: "Valid research project",
        neededFrom: todayStr,
        returnDate: futureStr,
      }).success
    ).toBe(false);

    expect(
      createRequestSchema.safeParse({
        componentId: "c1",
        quantity: 2,
        purposeCategory: "RESEARCH",
        purposeDetail: "Valid research project",
        neededFrom: pastStr,
        returnDate: futureStr,
      }).success
    ).toBe(false);

    expect(
      createRequestSchema.safeParse({
        componentId: "c1",
        quantity: 2,
        purposeCategory: "RESEARCH",
        purposeDetail: "Valid research project",
        neededFrom: futureStr,
        returnDate: todayStr,
      }).success
    ).toBe(false);

    expect(
      createRequestSchema.safeParse({
        componentId: "c1",
        quantity: 1,
        purposeCategory: "HOBBY_CLUB",
        purposeDetail: "<script>alert('xss')</script>",
        neededFrom: todayStr,
        returnDate: futureStr,
      }).success
    ).toBe(false);

    expect(
      returnCheckSchema.safeParse({
        condition: "DAMAGED",
        notes: "",
      }).success
    ).toBe(false);
  });

  it("enforces 401 UNAUTHORIZED and 403 FORBIDDEN on RBAC guards and verifies JWT integrity", async () => {
    expect(() => assertAuthenticated(null)).toThrowError(ApiError);
    try {
      assertAuthenticated(null);
    } catch (e) {
      expect((e as ApiError).status).toBe(401);
    }

    const studentUser = {
      userId: "u1",
      email: "student@labsync.edu",
      name: "Student",
      role: "STUDENT" as const,
      rollNumber: "CS2026-042",
      department: "CSE",
    };

    expect(() => assertRole(studentUser, "ADMIN")).toThrowError(ApiError);
    try {
      assertRole(studentUser, "ADMIN");
    } catch (e) {
      expect((e as ApiError).status).toBe(403);
    }

    const token = await signSessionToken(studentUser);
    const verified = await verifySessionToken(token);
    expect(verified?.email).toBe("student@labsync.edu");
    expect(verified?.role).toBe("STUDENT");

    const tampered = await verifySessionToken(`${token}tamper`);
    expect(tampered).toBeNull();
  });
});
