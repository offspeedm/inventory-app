// src/lib/auth.ts
import prisma from "./prisma";
import { getSession, requireSession } from "./session";
import { normalizeRole, type AppRole } from "./role";

export { requireSession };

export async function getCurrentUser() {
  const session = await getSession();
  if (!session?.userId) return null;

  const id = Number(session.userId);
  if (!Number.isInteger(id) || id <= 0) return null;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      nama: true,
      email: true,
      role: true,
      divisi: true,
      status: true,
      company: { select: { nama: true } },
      branch: { select: { nama: true } },
    },
  });

  if (!user) return null;

  return {
    ...user,
    role: normalizeRole(user.role),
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