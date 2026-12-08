import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/rbac";
import { handleApiError } from "@/lib/api-error";

export async function GET() {
  try {
    await requireAdmin();

    const holds = await prisma.damageFlag.findMany({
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
        component: {
          select: {
            id: true,
            name: true,
            sku: true,
            totalStock: true,
            damagedStock: true,
          },
        },
        request: {
          select: {
            id: true,
            quantity: true,
            purposeCategory: true,
            returnedAt: true,
          },
        },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({ holds });
  } catch (err) {
    return handleApiError(err);
  }
}
