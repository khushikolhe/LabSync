import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/api-error";
import { syncAndGetStudentNoDues } from "@/lib/no-dues-service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ refId: string }> }
) {
  try {
    const { refId } = await context.params;
    const normalized = refId.trim().toUpperCase();

    const cert = await prisma.noDuesCertificate.findUnique({
      where: { referenceId: normalized },
    });

    if (!cert) {
      throw new ApiError(
        404,
        "CERTIFICATE_NOT_FOUND",
        `No Digital No-Dues Certificate found for Reference ID "${normalized}".`
      );
    }

    const liveStatus = await syncAndGetStudentNoDues(cert.studentId);
    if (!liveStatus) {
      throw new ApiError(404, "STUDENT_NOT_FOUND", "Associated student record not found.");
    }

    return NextResponse.json({
      referenceId: normalized,
      verifiedAt: new Date().toISOString(),
      isValid: liveStatus.evaluation.isEligible,
      issuedAt: liveStatus.certificate?.issuedAt ?? cert.issuedAt,
      student: {
        name: liveStatus.student.name,
        rollNumber: liveStatus.student.rollNumber,
        department: liveStatus.student.department,
      },
      evaluation: liveStatus.evaluation,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
