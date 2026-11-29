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

const secretKey = process.env.JWT_SECRET;
const key = new TextEncoder().encode(secretKey);

export async function encrypt(payload: any) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1d")
    .sign(key);
}

export async function decrypt(input: string): Promise<any> {
  const { payload } = await jwtVerify(input, key, {
    algorithms: ["HS256"],
  });
  return payload;
}

export async function createSession(userId: string, role: string = "User") {
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const normalizedRole = normalizeRole(role);
  const session = await encrypt({ userId, role: normalizedRole, expiresAt });

  (await cookies()).set("session", session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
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
  } catch (error) {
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