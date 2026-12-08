import { z } from "zod";
import { toUtcDay } from "./domain/forecasting";

export const PURPOSE_CATEGORIES = [
  "FINAL_YEAR_PROJECT",
  "COURSE_LAB_EXAM",
  "CAPSTONE_PROJECT",
  "RESEARCH",
  "HOBBY_CLUB",
] as const;

export const COMPONENT_CATEGORIES = [
  "Microcontrollers",
  "Sensors",
  "Displays",
  "Actuators & Drivers",
  "Test & Measurement",
  "Power & Prototyping",
  "RF & Modules",
] as const;

export const VOLTAGE_RANGES = ["3.3V", "5V", "3.3V-5V", "5V-12V", "9V Battery", "Passive"] as const;

export const INTERFACE_TYPES = [
  "Digital",
  "Analog",
  "I2C",
  "SPI",
  "UART",
  "I2C/SPI",
  "PWM",
  "GPIO/WiFi/BLE",
  "Probe",
  "Passive",
] as const;

const safeTextRegex = /^[^<>]*$/;

function safeString(min: number, max: number, label: string) {
  return z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`)
    .refine((val) => safeTextRegex.test(val) && !/javascript:/i.test(val), {
      message: `${label} contains disallowed HTML or script characters`,
    });
}

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid college email address").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
});

export const registerSchema = z.object({
  name: safeString(2, 80, "Full name"),
  email: z.string().trim().email("Enter a valid college email address").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  rollNumber: z
    .string()
    .trim()
    .min(3, "Roll number must be at least 3 characters")
    .max(24)
    .regex(/^[A-Za-z0-9-]+$/, "Roll number can only contain letters, numbers, and hyphens"),
  department: safeString(2, 80, "Department").default("Electronics & Computer Engineering"),
});

export const demoLoginSchema = z.object({
  role: z.enum(["STUDENT", "ADMIN"]),
});

export const createRequestSchema = z
  .object({
    componentId: z.string().trim().min(1, "Component selection is required"),
    quantity: z.coerce
      .number()
      .int("Quantity must be a whole number")
      .min(1, "Quantity must be at least 1")
      .max(50, "Cannot request more than 50 units in a single booking"),
    purposeCategory: z.enum(PURPOSE_CATEGORIES),
    purposeDetail: safeString(5, 300, "Project / lab purpose detail"),
    neededFrom: z.string().trim().min(1, "Needed From date is required"),
    returnDate: z.string().trim().min(1, "Return By date is required"),
  })
  .superRefine((data, ctx) => {
    const start = new Date(data.neededFrom);
    const end = new Date(data.returnDate);

    if (Number.isNaN(start.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["neededFrom"],
        message: "Invalid Needed From date",
      });
      return;
    }

    if (Number.isNaN(end.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["returnDate"],
        message: "Invalid Return By date",
      });
      return;
    }

    const startDay = toUtcDay(start);
    const endDay = toUtcDay(end);
    const today = toUtcDay(new Date());

    if (startDay.getTime() < today.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["neededFrom"],
        message: "Needed From date cannot be in the past",
      });
    }

    if (endDay.getTime() <= startDay.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["returnDate"],
        message: "Return By date must be at least 1 day after Needed From",
      });
    }

    const diffDays = Math.round(
      (endDay.getTime() - startDay.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays > 90) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["returnDate"],
        message: "Loan duration cannot exceed 90 days",
      });
    }
  });

export const componentSchema = z.object({
  name: safeString(2, 100, "Component name"),
  sku: z
    .string()
    .trim()
    .min(3, "SKU must be at least 3 characters")
    .max(32)
    .regex(/^[A-Za-z0-9-_]+$/, "SKU can only contain letters, numbers, hyphens, and underscores")
    .transform((s) => s.toUpperCase()),
  category: z.enum(COMPONENT_CATEGORIES),
  voltageRange: z.enum(VOLTAGE_RANGES),
  interfaceType: z.enum(INTERFACE_TYPES),
  compatibilityNotes: safeString(0, 300, "Compatibility notes").optional().default(""),
  totalStock: z.coerce.number().int().min(0, "Total stock cannot be negative").max(500),
  damagedStock: z.coerce.number().int().min(0, "Damaged stock cannot be negative").max(500).default(0),
  location: safeString(2, 80, "Lab shelf location"),
  description: safeString(0, 400, "Description").optional().default(""),
}).refine((data) => data.damagedStock <= data.totalStock, {
  message: "Damaged stock cannot exceed total stock",
  path: ["damagedStock"],
});

export const updateComponentSchema = z.object({
  totalStock: z.coerce.number().int().min(0).max(500).optional(),
  damagedStock: z.coerce.number().int().min(0).max(500).optional(),
  location: safeString(2, 80, "Location").optional(),
  compatibilityNotes: safeString(0, 300, "Compatibility notes").optional(),
});

export const decideRequestSchema = z
  .object({
    decision: z.enum(["APPROVE", "REJECT"]),
    adminNote: safeString(0, 300, "Admin note").optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.decision === "REJECT" && data.adminNote.trim().length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["adminNote"],
        message: "Please provide a short reason when rejecting a request",
      });
    }
  });

export const returnCheckSchema = z
  .object({
    condition: z.enum(["GOOD", "DAMAGED", "MISSING"]),
    quantityDamaged: z.coerce.number().int().min(1).max(50).optional(),
    severity: z.enum(["MINOR_DAMAGE", "MAJOR_DAMAGE", "MISSING"]).optional(),
    notes: safeString(0, 300, "Condition notes").optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.condition !== "GOOD") {
      if (!data.notes || data.notes.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["notes"],
          message: "Describe the damage or missing part details",
        });
      }
      if (!data.severity) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["severity"],
          message: "Select severity for damaged or missing items",
        });
      }
    }
  });

export const resolveHoldSchema = z.object({
  resolutionNote: safeString(3, 300, "Resolution note"),
  restoredToStock: z.boolean().default(true),
});
