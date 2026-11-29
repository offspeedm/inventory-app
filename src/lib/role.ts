// src/lib/role.ts
export type UserRole = "Admin" | "User";
export type AppRole = UserRole;

const ADMIN_ONLY_PATHS = [
  "/troubleshooting",
  "/jenis-devices",
  "/import",
  "/laporan",
  "/report",
  "/reports",
];

export function normalizeRole(raw: unknown): UserRole {
  return String(raw ?? "").trim().toUpperCase() === "ADMIN" ? "Admin" : "User";
}

export function canAccessPath(role: string | undefined, href: string): boolean {
  if (normalizeRole(role) === "Admin") return true;

  return !ADMIN_ONLY_PATHS.some(
    (restricted) => href === restricted || href.startsWith(`${restricted}/`),
  );
}