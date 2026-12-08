import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireStudent } from "@/lib/rbac";
import { ApiError, handleApiError } from "@/lib/api-error";

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const student = await requireStudent();
    const { id } = await context.params;

    const cancelled = await prisma.$transaction(async (tx) => {
      const existing = await tx.borrowRequest.findUnique({ where: { id } });
      if (!existing) {
        throw new ApiError(404, "REQUEST_NOT_FOUND", "Borrow request not found");
      }
      if (existing.studentId !== student.userId) {
        throw new ApiError(403, "FORBIDDEN", "You can only cancel your own requests");
      }
      if (existing.status !== "PENDING") {
        throw new ApiError(
          409,
          "INVALID_STATUS",
          "Only pending requests can be cancelled by the student"
        );
      }

      const updated = await tx.borrowRequest.update({
        where: { id },
        data: { status: "CANCELLED" },
      });

      await tx.auditLog.create({
        data: {
          actorId: student.userId,
          action: "REQUEST_CANCELLED",
          entityType: "BorrowRequest",
          entityId: id,
          metadata: JSON.stringify({ previousStatus: existing.status }),
        },
      });

      return updated;
    });

    return NextResponse.json({ request: cancelled });
  } catch (err) {
    return handleApiError(err);
  }
}
