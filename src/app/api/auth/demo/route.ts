import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import { demoLoginSchema } from "@/lib/validation";
import { ApiError, handleApiError } from "@/lib/api-error";

const DEMO_EMAILS = {
  STUDENT: "aarav.sharma@labsync.edu",
  ADMIN: "admin@labsync.edu",
} as const;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body) {
      throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON");
    }

    const { role } = demoLoginSchema.parse(body);
    const email = DEMO_EMAILS[role];

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new ApiError(
        404,
        "DEMO_USER_MISSING",
        `Demo ${role.toLowerCase()} account is not seeded in the database.`
      );
    }

    const sessionUser = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      rollNumber: user.rollNumber,
      department: user.department,
    } as const;

    await setSessionCookie(sessionUser);

    return NextResponse.json({ user: sessionUser });
  } catch (err) {
    return handleApiError(err);
  }
}
