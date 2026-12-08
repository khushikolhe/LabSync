import { ApiError } from "./api-error";
import { getSessionUser, type SessionRole, type SessionUser } from "./auth";

export function assertAuthenticated(user: SessionUser | null): SessionUser {
  if (!user) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication required. Please sign in.");
  }
  return user;
}

export function assertRole(user: SessionUser | null, role: SessionRole): SessionUser {
  const authed = assertAuthenticated(user);
  if (authed.role !== role) {
    throw new ApiError(
      403,
      "FORBIDDEN",
      role === "ADMIN"
        ? "Lab Admin privileges are required for this action."
        : "Student account access is required for this action."
    );
  }
  return authed;
}

export async function requireAuth(): Promise<SessionUser> {
  const user = await getSessionUser();
  return assertAuthenticated(user);
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  return assertRole(user, "ADMIN");
}

export async function requireStudent(): Promise<SessionUser> {
  const user = await getSessionUser();
  return assertRole(user, "STUDENT");
}
