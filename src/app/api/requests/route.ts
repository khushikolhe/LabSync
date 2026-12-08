import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAuth, requireStudent } from "@/lib/rbac";
import { createRequestSchema } from "@/lib/validation";
import { ApiError, handleApiError } from "@/lib/api-error";
import {
  checkWindowAvailability,
  computeUsableStock,
  isRequestOverdue,
  toUtcDay,
  type ForecastableRequest,
} from "@/lib/domain/forecasting";
import { calculatePriorityScore } from "@/lib/domain/priority";
import { findCompatibleSubstitutions, type ComponentSpec } from "@/lib/domain/substitution";

export async function GET() {
  try {
    const user = await requireAuth();
    const today = toUtcDay(new Date());

    if (user.role === "STUDENT") {
      const [requests, damageFlags] = await Promise.all([
        prisma.borrowRequest.findMany({
          where: { studentId: user.userId },
          include: {
            component: {
              select: {
                id: true,
                name: true,
                sku: true,
                category: true,
                voltageRange: true,
                interfaceType: true,
                location: true,
              },
            },
            damageFlag: true,
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.damageFlag.findMany({
          where: { studentId: user.userId },
          include: {
            component: {
              select: { id: true, name: true, sku: true },
            },
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);

      const enriched = requests.map((req) => ({
        ...req,
        isOverdue: isRequestOverdue(req, today),
      }));

      return NextResponse.json({ requests: enriched, damageFlags });
    }

    // ADMIN view: fetch all requests + live component commitment summaries
    const [allRequests, allComponents] = await Promise.all([
      prisma.borrowRequest.findMany({
        include: {
          student: {
            select: {
              id: true,
              name: true,
              email: true,
              rollNumber: true,
              department: true,
            },
          },
          component: true,
          damageFlag: true,
        },
        orderBy: [{ priorityScore: "desc" }, { neededFrom: "asc" }, { createdAt: "asc" }],
      }),
      prisma.component.findMany(),
    ]);

    const activeCommittedByComp: Record<string, number> = {};
    for (const r of allRequests) {
      if (r.status === "PENDING" || r.status === "APPROVED" || r.status === "ISSUED") {
        activeCommittedByComp[r.componentId] =
          (activeCommittedByComp[r.componentId] ?? 0) + r.quantity;
      }
    }

    const componentMap = new Map(allComponents.map((c) => [c.id, c]));

    const enriched = allRequests.map((req) => {
      const comp = componentMap.get(req.componentId);
      const usableStock = comp ? computeUsableStock(comp.totalStock, comp.damagedStock) : 0;
      const committed = activeCommittedByComp[req.componentId] ?? 0;
      const availableApprox = Math.max(0, usableStock - committed);
      const isLowStockContention =
        usableStock > 0 && availableApprox / usableStock <= 0.2;

      return {
        ...req,
        isOverdue: isRequestOverdue(req, today),
        componentUsableStock: usableStock,
        componentAvailableApprox: availableApprox,
        isLowStockContention,
      };
    });

    return NextResponse.json({ requests: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const student = await requireStudent();
    const body = await request.json().catch(() => null);
    if (!body) {
      throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON");
    }

    const parsed = createRequestSchema.parse(body);
    const neededFrom = toUtcDay(parsed.neededFrom);
    const returnDate = toUtcDay(parsed.returnDate);
    const today = toUtcDay(new Date());

    const result = await prisma.$transaction(async (tx) => {
      const target = await tx.component.findUnique({
        where: { id: parsed.componentId },
      });

      if (!target) {
        throw new ApiError(404, "COMPONENT_NOT_FOUND", "Selected hardware component does not exist.");
      }

      const unresolvedHolds = await tx.damageFlag.count({
        where: { studentId: student.userId, status: "UNRESOLVED" },
      });
      if (unresolvedHolds > 0) {
        throw new ApiError(
          403,
          "ACCOUNT_ON_HOLD",
          "Your account has an unresolved damage/missing equipment hold. Settle it with the Lab Admin before borrowing new hardware."
        );
      }

      const activeForTarget = await tx.borrowRequest.findMany({
        where: {
          componentId: target.id,
          status: { in: ["PENDING", "APPROVED", "ISSUED"] },
        },
        select: {
          id: true,
          componentId: true,
          quantity: true,
          status: true,
          purposeCategory: true,
          neededFrom: true,
          returnDate: true,
        },
      });

      const usableStock = computeUsableStock(target.totalStock, target.damagedStock);
      const availability = checkWindowAvailability(
        usableStock,
        activeForTarget,
        neededFrom,
        returnDate,
        parsed.quantity,
        today
      );

      if (!availability.canFulfill) {
        const [allComponents, allActive] = await Promise.all([
          tx.component.findMany({ orderBy: { name: "asc" } }),
          tx.borrowRequest.findMany({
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
        for (const r of allActive) {
          if (!requestsByComponent[r.componentId]) requestsByComponent[r.componentId] = [];
          requestsByComponent[r.componentId].push(r);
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

        const substitutions = findCompatibleSubstitutions({
          target: {
            id: target.id,
            name: target.name,
            sku: target.sku,
            category: target.category,
            voltageRange: target.voltageRange,
            interfaceType: target.interfaceType,
            compatibilityNotes: target.compatibilityNotes,
            totalStock: target.totalStock,
            damagedStock: target.damagedStock,
            location: target.location,
          },
          catalog: catalogSpecs,
          requestsByComponent,
          neededFrom,
          returnDate,
          requestedQty: parsed.quantity,
          referenceToday: today,
        });

        return {
          conflict: true as const,
          targetName: target.name,
          availability,
          substitutions,
        };
      }

      const competingLowPriorityCount = activeForTarget.filter(
        (r) => r.status === "PENDING" && r.purposeCategory === "HOBBY_CLUB"
      ).length;

      const priority = calculatePriorityScore({
        purposeCategory: parsed.purposeCategory,
        neededFrom,
        requestedQty: parsed.quantity,
        availableBeforeRequest: availability.minAvailableInWindow,
        usableStock,
        competingLowPriorityCount,
        referenceToday: today,
      });

      const created = await tx.borrowRequest.create({
        data: {
          studentId: student.userId,
          componentId: target.id,
          quantity: parsed.quantity,
          purposeCategory: parsed.purposeCategory,
          purposeDetail: parsed.purposeDetail,
          neededFrom,
          returnDate,
          status: "PENDING",
          priorityScore: priority.priorityScore,
          priorityReason: priority.priorityReason,
        },
        include: {
          component: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: student.userId,
          action: "REQUEST_CREATED",
          entityType: "BorrowRequest",
          entityId: created.id,
          metadata: JSON.stringify({
            componentSku: target.sku,
            quantity: parsed.quantity,
            priorityScore: priority.priorityScore,
          }),
        },
      });

      return {
        conflict: false as const,
        request: created,
        priority,
      };
    });

    if (result.conflict) {
      const restockText = result.availability.nextAvailableDate
        ? `Next projected availability: ${result.availability.nextAvailableDate}.`
        : "Blocked by overdue hardware still out in the field.";

      return NextResponse.json(
        {
          error: {
            code: "INSUFFICIENT_STOCK",
            message: `Only ${result.availability.minAvailableInWindow} unit(s) of ${result.targetName} available during your requested window. ${restockText}`,
            details: {
              availability: result.availability,
              substitutions: result.substitutions,
            },
          },
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        request: result.request,
        priority: result.priority,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
