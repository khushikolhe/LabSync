import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "labsync_session";

export type SessionRole = "STUDENT" | "ADMIN";

export interface SessionUser {
  userId: string;
  email: string;
  name: string;
  role: SessionRole;
  rollNumber: string | null;
  department: string;
}

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("JWT_SECRET environment variable must be configured (>= 16 chars).");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    userId: user.userId,
    email: user.email,
    name: user.name,
    role: user.role,
    rollNumber: user.rollNumber,
    department: user.department,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.userId)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey(), {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.userId !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      (payload.role !== "STUDENT" && payload.role !== "ADMIN")
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
      role: payload.role,
      rollNumber: typeof payload.rollNumber === "string" ? payload.rollNumber : null,
      department:
        typeof payload.department === "string"
          ? payload.department
          : "Electronics & Computer Engineering",
    };
  } catch {
    return null;
  }
}
