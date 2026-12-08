import { prisma } from "./db";
import {
  evaluateNoDuesEligibility,
  generateNoDuesReferenceId,
} from "./domain/no-dues";

export async function syncAndGetStudentNoDues(studentId: string) {
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      name: true,
      email: true,
      rollNumber: true,
      department: true,
      role: true,
      noDuesCert: true,
    },
  });

  if (!student) return null;

  const [activeLoansCount, pendingRequestsCount, unresolvedDamageFlagsCount] =
    await Promise.all([
      prisma.borrowRequest.count({
        where: {
          studentId,
          status: { in: ["APPROVED", "ISSUED"] },
        },
      }),
      prisma.borrowRequest.count({
        where: {
          studentId,
          status: "PENDING",
        },
      }),
      prisma.damageFlag.count({
        where: {
          studentId,
          status: "UNRESOLVED",
        },
      }),
    ]);

  const evaluation = evaluateNoDuesEligibility({
    activeLoansCount,
    pendingRequestsCount,
    unresolvedDamageFlagsCount,
  });

  let certificate = student.noDuesCert;

  if (evaluation.isEligible) {
    const referenceId =
      certificate?.referenceId ||
      generateNoDuesReferenceId(student.id, student.rollNumber);

    certificate = await prisma.noDuesCertificate.upsert({
      where: { studentId },
      update: {
        isValid: true,
        issuedAt: new Date(),
      },
      create: {
        studentId,
        referenceId,
        isValid: true,
      },
    });
  } else if (certificate && certificate.isValid) {
    certificate = await prisma.noDuesCertificate.update({
      where: { studentId },
      data: { isValid: false },
    });
  }

  return {
    student: {
      id: student.id,
      name: student.name,
      email: student.email,
      rollNumber: student.rollNumber,
      department: student.department,
    },
    evaluation,
    certificate,
  };
}
