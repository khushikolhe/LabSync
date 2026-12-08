import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/rbac";
import { resolveHoldSchema } from "@/lib/validation";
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

    const parsed = resolveHoldSchema.parse(body);

    const resolvedHold = await prisma.$transaction(async (tx) => {
      const hold = await tx.damageFlag.findUnique({
        where: { id },
        include: { component: true },
      });

      if (!hold) {
        throw new ApiError(404, "HOLD_NOT_FOUND", "Damage hold record not found");
      }

      if (hold.status === "RESOLVED") {
        throw new ApiError(409, "ALREADY_RESOLVED", "This damage hold has already been resolved");
      }

      if (parsed.restoredToStock && hold.component.damagedStock > 0) {
        const nextDamaged = Math.max(
          0,
          hold.component.damagedStock - hold.quantityDamaged
        );
        await tx.component.update({
          where: { id: hold.componentId },
          data: { damagedStock: nextDamaged },
        });
      }

      const updated = await tx.damageFlag.update({
        where: { id },
        data: {
          status: "RESOLVED",
          resolutionNote: parsed.resolutionNote.trim(),
          restoredToStock: parsed.restoredToStock,
          resolvedAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.userId,
          action: "HOLD_RESOLVED",
          entityType: "DamageFlag",
          entityId: id,
          metadata: JSON.stringify({
            restoredToStock: parsed.restoredToStock,
            resolutionNote: parsed.resolutionNote,
          }),
        },
      });

      return updated;
    });

    const noDues = await syncAndGetStudentNoDues(resolvedHold.studentId);

    return NextResponse.json({ hold: resolvedHold, noDues });
  } catch (err) {
    return handleApiError(err);
  }
}
