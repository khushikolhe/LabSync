import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { registerSchema } from "@/lib/validation";
import { ApiError, handleApiError } from "@/lib/api-error";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body) {
      throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON");
    }

    const parsed = registerSchema.parse(body);

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: parsed.email }, { rollNumber: parsed.rollNumber.toUpperCase() }],
      },
    });

    if (existing) {
      throw new ApiError(
        409,
        "USER_EXISTS",
        "An account with this email or roll number already exists."
      );
    }

    const passwordHash = await hashPassword(parsed.password);
    const user = await prisma.user.create({
      data: {
        name: parsed.name,
        email: parsed.email,
        passwordHash,
        role: "STUDENT",
        rollNumber: parsed.rollNumber.toUpperCase(),
        department: parsed.department,
      },
    });

    const sessionUser = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: "STUDENT",
      rollNumber: user.rollNumber,
      department: user.department,
    } as const;

    await setSessionCookie(sessionUser);

    return NextResponse.json({ user: sessionUser }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
