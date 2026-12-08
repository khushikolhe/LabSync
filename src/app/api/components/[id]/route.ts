import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/rbac";
import { updateComponentSchema } from "@/lib/validation";
import { ApiError, handleApiError } from "@/lib/api-error";

export async function PATCH(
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

    const parsed = updateComponentSchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.component.findUnique({ where: { id } });
      if (!existing) {
        throw new ApiError(404, "COMPONENT_NOT_FOUND", "Component not found");
      }

      const nextTotal = parsed.totalStock ?? existing.totalStock;
      const nextDamaged = parsed.damagedStock ?? existing.damagedStock;
      if (nextDamaged > nextTotal) {
        throw new ApiError(400, "INVALID_STOCK", "Damaged stock cannot exceed total stock");
      }

      const comp = await tx.component.update({
        where: { id },
        data: {
          totalStock: nextTotal,
          damagedStock: nextDamaged,
          location: parsed.location ?? existing.location,
          compatibilityNotes: parsed.compatibilityNotes ?? existing.compatibilityNotes,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.userId,
          action: "COMPONENT_UPDATED",
          entityType: "Component",
          entityId: comp.id,
          metadata: JSON.stringify({ totalStock: comp.totalStock, damagedStock: comp.damagedStock }),
        },
      });

      return comp;
    });

    return NextResponse.json({ component: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
