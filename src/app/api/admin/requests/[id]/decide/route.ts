import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/rbac";
import { decideRequestSchema } from "@/lib/validation";
import { ApiError, handleApiError } from "@/lib/api-error";
import {
  checkWindowAvailability,
  computeUsableStock,
  toUtcDay,
} from "@/lib/domain/forecasting";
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

    const parsed = decideRequestSchema.parse(body);
    const today = toUtcDay(new Date());

    const updated = await prisma.$transaction(async (tx) => {
      const targetReq = await tx.borrowRequest.findUnique({
        where: { id },
        include: { component: true },
      });

      if (!targetReq) {
        throw new ApiError(404, "REQUEST_NOT_FOUND", "Borrow request not found");
      }

      if (targetReq.status !== "PENDING") {
        throw new ApiError(
          409,
          "INVALID_STATUS",
          `Cannot decide a request that is already ${targetReq.status}`
        );
      }

      if (parsed.decision === "REJECT") {
        const rejected = await tx.borrowRequest.update({
          where: { id },
          data: {
            status: "REJECTED",
            adminNote: parsed.adminNote.trim(),
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: admin.userId,
            action: "REQUEST_REJECTED",
            entityType: "BorrowRequest",
            entityId: id,
            metadata: JSON.stringify({ adminNote: parsed.adminNote }),
          },
        });

        return rejected;
      }

      // APPROVE: re-verify stock against committed APPROVED and ISSUED loans atomically
      const committedLoans = await tx.borrowRequest.findMany({
        where: {
          componentId: targetReq.componentId,
          id: { not: targetReq.id },
          status: { in: ["APPROVED", "ISSUED"] },
        },
        select: {
          id: true,
          quantity: true,
          status: true,
          neededFrom: true,
          returnDate: true,
        },
      });

      const usableStock = computeUsableStock(
        targetReq.component.totalStock,
        targetReq.component.damagedStock
      );

      const availability = checkWindowAvailability(
        usableStock,
        committedLoans,
        targetReq.neededFrom,
        targetReq.returnDate,
        targetReq.quantity,
        today
      );

      if (!availability.canFulfill) {
        throw new ApiError(
          409,
          "INSUFFICIENT_STOCK_ON_APPROVAL",
          `Only ${availability.minAvailableInWindow} unit(s) remain unallocated for this window. Reject or ask the student to use a substitute.`
        );
      }

      const approved = await tx.borrowRequest.update({
        where: { id },
        data: {
          status: "APPROVED",
          approvedAt: new Date(),
          adminNote: parsed.adminNote.trim() || null,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.userId,
          action: "REQUEST_APPROVED",
          entityType: "BorrowRequest",
          entityId: id,
          metadata: JSON.stringify({
            componentSku: targetReq.component.sku,
            quantity: targetReq.quantity,
          }),
        },
      });

      return approved;
    });

    await syncAndGetStudentNoDues(updated.studentId);

    return NextResponse.json({ request: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
