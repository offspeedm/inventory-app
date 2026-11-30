// src/lib/session.ts
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import {
  type UserRole,
  type AppRole,
  normalizeRole,
  canAccessPath,
} from "./role";

export type { UserRole, AppRole };
export { normalizeRole, canAccessPath };

function getJwtKey() {
  const secretKey = process.env.JWT_SECRET;
  if (!secretKey || secretKey.length < 32) {
    throw new Error(
      "JWT_SECRET belum dikonfigurasi atau terlalu pendek (minimal 32 karakter).",
    );
  }
  return new TextEncoder().encode(secretKey);
}

function isCookieSecure() {
  if (process.env.COOKIE_SECURE === "false") return false;
  if (process.env.COOKIE_SECURE === "true") return true;
  return process.env.NODE_ENV === "production";
}

export async function encrypt(payload: Record<string, unknown>) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1d")
    .sign(getJwtKey());
}

export async function decrypt(input: string): Promise<Record<string, unknown>> {
  const { payload } = await jwtVerify(input, getJwtKey(), {
    algorithms: ["HS256"],
  });
  return payload;
}

export async function createSession(userId: string, role: string = "User") {
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const normalizedRole = normalizeRole(role);
  const session = await encrypt({
    userId,
    role: normalizedRole,
    expiresAt: expiresAt.toISOString(),
  });

  (await cookies()).set("session", session, {
    httpOnly: true,
    secure: isCookieSecure(),
    expires: expiresAt,
    sameSite: "lax",
    path: "/",
  });
}

export async function deleteSession() {
  (await cookies()).delete("session");
}

export async function getSession() {
  const session = (await cookies()).get("session")?.value;
  if (!session) return null;
  try {
    return await decrypt(session);
  } catch {
    return null;
  }
}

export async function requireSession() {
  const session = await getSession();
  if (!session || !session.userId) {
    throw new Error("Unauthorized");
  }

  return {
    userId: String(session.userId),
    role: normalizeRole(session.role),
  };
}

export async function requireRole(allowedRoles: AppRole | AppRole[]) {
  const session = await requireSession();
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  if (!roles.includes(session.role)) {
    throw new Error(
      "Akses ditolak. Hanya Admin yang dapat melakukan tindakan ini.",
    );
  }

  return session;
}