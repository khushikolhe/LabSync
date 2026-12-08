import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/rbac";
import { componentSchema } from "@/lib/validation";
import { ApiError, handleApiError } from "@/lib/api-error";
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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const category = (searchParams.get("category") || "").trim();
    const interfaceType = (searchParams.get("interfaceType") || "").trim();
    const qtyRaw = Number.parseInt(searchParams.get("qty") || "1", 10);
    const requestedQty = Number.isNaN(qtyRaw) || qtyRaw < 1 ? 1 : Math.min(qtyRaw, 50);

    const today = toUtcDay(new Date());
    const fromParam = searchParams.get("neededFrom");
    const toParam = searchParams.get("returnDate");

    const neededFrom = fromParam && !Number.isNaN(new Date(fromParam).getTime())
      ? toUtcDay(fromParam)
      : today;
    const returnDate = toParam && !Number.isNaN(new Date(toParam).getTime())
      ? toUtcDay(toParam)
      : addUtcDays(neededFrom, 3);

    const effectiveReturnDate =
      returnDate.getTime() <= neededFrom.getTime()
        ? addUtcDays(neededFrom, 1)
        : returnDate;

    const [allComponents, activeRequests] = await Promise.all([
      prisma.component.findMany({ orderBy: { name: "asc" } }),
      prisma.borrowRequest.findMany({
        where: { status: { in: ["PENDING", "APPROVED", "ISSUED"] } },
        select: {
          id: true,
          componentId: true,
          quantity: true,
          status: true,
          neededFrom: true,
          returnDate: true,
        },
      }),
    ]);

    const requestsByComponent: Record<string, ForecastableRequest[]> = {};
    for (const req of activeRequests) {
      if (!requestsByComponent[req.componentId]) {
        requestsByComponent[req.componentId] = [];
      }
      requestsByComponent[req.componentId].push(req);
    }

    const catalogSpecs: ComponentSpec[] = allComponents.map((c) => ({
      id: c.id,
      name: c.name,
      sku: c.sku,
      category: c.category,
      voltageRange: c.voltageRange,
      interfaceType: c.interfaceType,
      compatibilityNotes: c.compatibilityNotes,
      totalStock: c.totalStock,
      damagedStock: c.damagedStock,
      location: c.location,
    }));

    const filtered = allComponents.filter((comp) => {
      if (category && category !== "ALL" && comp.category !== category) return false;
      if (interfaceType && interfaceType !== "ALL" && comp.interfaceType !== interfaceType) {
        return false;
      }
      if (!q) return true;
      return (
        comp.name.toLowerCase().includes(q) ||
        comp.sku.toLowerCase().includes(q) ||
        comp.category.toLowerCase().includes(q) ||
        comp.interfaceType.toLowerCase().includes(q) ||
        comp.voltageRange.toLowerCase().includes(q) ||
        comp.description.toLowerCase().includes(q)
      );
    });

    const items = filtered.map((comp) => {
      const usableStock = computeUsableStock(comp.totalStock, comp.damagedStock);
      const compRequests = requestsByComponent[comp.id] ?? [];
      const forecast14d = getDailyAvailabilityForecast(usableStock, compRequests, today, 14, today);
      const availableToday = forecast14d[0]?.availableQty ?? usableStock;
      const windowAvailability = checkWindowAvailability(
        usableStock,
        compRequests,
        neededFrom,
        effectiveReturnDate,
        requestedQty,
        today
      );

      const substitutions = !windowAvailability.canFulfill
        ? findCompatibleSubstitutions({
            target: {
              id: comp.id,
              name: comp.name,
              sku: comp.sku,
              category: comp.category,
              voltageRange: comp.voltageRange,
              interfaceType: comp.interfaceType,
              compatibilityNotes: comp.compatibilityNotes,
              totalStock: comp.totalStock,
              damagedStock: comp.damagedStock,
              location: comp.location,
            },
            catalog: catalogSpecs,
            requestsByComponent,
            neededFrom,
            returnDate: effectiveReturnDate,
            requestedQty,
            referenceToday: today,
          })
        : [];

      return {
        ...comp,
        usableStock,
        availableToday,
        windowAvailability,
        forecast14d,
        substitutions,
      };
    });

    return NextResponse.json({
      items,
      queryWindow: {
        neededFrom: formatUtcDate(neededFrom),
        returnDate: formatUtcDate(effectiveReturnDate),
        qty: requestedQty,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await request.json().catch(() => null);
    if (!body) {
      throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON");
    }

    const parsed = componentSchema.parse(body);

    const existingSku = await prisma.component.findUnique({
      where: { sku: parsed.sku },
    });
    if (existingSku) {
      throw new ApiError(409, "SKU_EXISTS", `Component with SKU ${parsed.sku} already exists.`);
    }

    const created = await prisma.$transaction(async (tx) => {
      const comp = await tx.component.create({ data: parsed });
      await tx.auditLog.create({
        data: {
          actorId: admin.userId,
          action: "COMPONENT_CREATED",
          entityType: "Component",
          entityId: comp.id,
          metadata: JSON.stringify({ sku: comp.sku, totalStock: comp.totalStock }),
        },
      });
      return comp;
    });

    return NextResponse.json({ component: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
