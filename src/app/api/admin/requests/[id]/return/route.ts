import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/rbac";
import { returnCheckSchema } from "@/lib/validation";
import { ApiError, handleApiError } from "@/lib/api-error";
import { syncAndGetStudentNoDues } from "@/lib/no-dues-service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    if (!body) {
      throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON");
    }

    const parsed = returnCheckSchema.parse(body);

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.borrowRequest.findUnique({
        where: { id },
        include: { component: true },
      });

      if (!existing) {
        throw new ApiError(404, "REQUEST_NOT_FOUND", "Borrow request not found");
      }
      if (existing.status !== "ISSUED") {
        throw new ApiError(
          409,
          "INVALID_STATUS",
          "Only ISSUED hardware loans can undergo a return condition check"
        );
      }

      if (parsed.condition === "GOOD") {
        const updatedReq = await tx.borrowRequest.update({
          where: { id },
          data: {
            status: "RETURNED_GOOD",
            returnedAt: new Date(),
            adminNote: parsed.notes.trim() || "Returned in working condition.",
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: admin.userId,
            action: "RETURN_GOOD",
            entityType: "BorrowRequest",
            entityId: id,
            metadata: JSON.stringify({ componentSku: existing.component.sku }),
          },
        });

        return { request: updatedReq, damageFlag: null };
      }

      const qtyDamaged = Math.min(
        existing.quantity,
        parsed.quantityDamaged ?? existing.quantity
      );
      const nextDamagedStock = Math.min(
        existing.component.totalStock,
        existing.component.damagedStock + qtyDamaged
      );

      await tx.component.update({
        where: { id: existing.componentId },
        data: { damagedStock: nextDamagedStock },
      });

      const updatedReq = await tx.borrowRequest.update({
        where: { id },
        data: {
          status: "RETURNED_DAMAGED",
          returnedAt: new Date(),
          adminNote: parsed.notes.trim(),
        },
      });

      const damageFlag = await tx.damageFlag.create({
        data: {
          studentId: existing.studentId,
          requestId: existing.id,
          componentId: existing.componentId,
          quantityDamaged: qtyDamaged,
          severity: parsed.severity ?? "MAJOR_DAMAGE",
          notes: parsed.notes.trim(),
          status: "UNRESOLVED",
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.userId,
          action: "RETURN_DAMAGED",
          entityType: "DamageFlag",
          entityId: damageFlag.id,
          metadata: JSON.stringify({
            requestId: existing.id,
            componentSku: existing.component.sku,
            qtyDamaged,
            severity: damageFlag.severity,
          }),
        },
      });

      return { request: updatedReq, damageFlag };
    });

    const noDues = await syncAndGetStudentNoDues(result.request.studentId);

    return NextResponse.json({
      request: result.request,
      damageFlag: result.damageFlag,
      noDues,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
