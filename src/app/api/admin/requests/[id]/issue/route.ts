import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/rbac";
import { ApiError, handleApiError } from "@/lib/api-error";
import { syncAndGetStudentNoDues } from "@/lib/no-dues-service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.borrowRequest.findUnique({ where: { id } });
      if (!existing) {
        throw new ApiError(404, "REQUEST_NOT_FOUND", "Borrow request not found");
      }
      if (existing.status !== "APPROVED") {
        throw new ApiError(
          409,
          "INVALID_STATUS",
          "Only APPROVED requests can be marked as ISSUED upon handover"
        );
      }

      const issued = await tx.borrowRequest.update({
        where: { id },
        data: {
          status: "ISSUED",
          issuedAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.userId,
          action: "HARDWARE_ISSUED",
          entityType: "BorrowRequest",
          entityId: id,
          metadata: JSON.stringify({ quantity: existing.quantity }),
        },
      });

      return issued;
    });

    await syncAndGetStudentNoDues(updated.studentId);

    return NextResponse.json({ request: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
