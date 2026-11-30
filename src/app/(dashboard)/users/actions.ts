// src/app/(dashboard)/users/actions.ts
"use server";

import { randomBytes } from "node:crypto";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { normalizeRole } from "@/lib/session";

export type UserActionResult =
  | { ok: true }
  | { ok: false; error: string };

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeStatus(raw: string | null | undefined): string {
  const s = (raw ?? "").trim().toLowerCase();
  if (s === "non-aktif" || s === "nonaktif") return "Non-Aktif";
  return "Aktif";
}

function parseOptionalInt(raw: FormDataEntryValue | null): number | null {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim();
  if (!str) return null;
  const num = Number(str);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function getStr(formData: FormData, ...keys: string[]): string {
  for (const key of keys) {
    const val = formData.get(key);
    if (typeof val === "string") return val;
  }
  return "";
}

function getActorId(actor: unknown): number | null {
  if (!actor || typeof actor !== "object") return null;
  const record = actor as Record<string, unknown>;
  const num = Number(record.id ?? record.userId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function generateSecureFallbackPassword(): string {
  return `${randomBytes(12).toString("base64url")}A1!`;
}

function revalidateUserPaths(userId?: number) {
  revalidatePath("/users");
  if (userId) revalidatePath(`/users/${userId}`);
  revalidatePath("/devices");
  revalidatePath("/dashboard");
  revalidatePath("/report");
}

export async function tambahUser(
  formData: FormData,
): Promise<UserActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const nama = getStr(formData, "nama").trim();
  const email = getStr(formData, "email").trim().toLowerCase();
  const noTelpRaw = getStr(formData, "no_telp", "noTelp").trim();
  const divisiRaw = getStr(formData, "divisi").trim();
  const role = normalizeRole(getStr(formData, "role"));
  const status = normalizeStatus(getStr(formData, "status") || "Aktif");
  const companyId = parseOptionalInt(
    formData.get("company_id") ?? formData.get("companyId"),
  );
  let branchId = parseOptionalInt(
    formData.get("branch_id") ?? formData.get("branchId"),
  );
  const passwordRaw = getStr(formData, "password", "passwordBaru").trim();

  if (!nama) {
    return { ok: false, error: "Nama lengkap wajib diisi." };
  }
  if (!email || !EMAIL_REGEX.test(email)) {
    return { ok: false, error: "Format email tidak valid." };
  }
  if (passwordRaw && passwordRaw.length < 6) {
    return { ok: false, error: "Password minimal 6 karakter." };
  }

  try {
    const existing = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    });
    if (existing) {
      return { ok: false, error: `Email "${email}" sudah digunakan user lain.` };
    }

    if (!companyId) {
      branchId = null;
    } else if (branchId) {
      const validBranch = await prisma.branch.findFirst({
        where: { id: branchId, companyId },
      });
      if (!validBranch) branchId = null;
    }

    const plainPassword = passwordRaw || generateSecureFallbackPassword();
    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    await prisma.user.create({
      data: {
        nama,
        email,
        noTelp: noTelpRaw && noTelpRaw !== "-" ? noTelpRaw : null,
        divisi: divisiRaw || null,
        role,
        status,
        companyId,
        branchId,
        password: hashedPassword,
      },
    });

    revalidateUserPaths();
    return { ok: true };
  } catch (error) {
    console.error("Error tambahUser:", error);
    return { ok: false, error: "Gagal menambahkan user baru." };
  }
}

export async function updateUser(
  idOrFormData: number | FormData,
  maybeFormData?: FormData,
): Promise<UserActionResult> {
  let actor;
  try {
    actor = await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const formData =
    idOrFormData instanceof FormData ? idOrFormData : maybeFormData;
  const id =
    typeof idOrFormData === "number"
      ? idOrFormData
      : parseOptionalInt(formData?.get("id") ?? null);

  if (!formData || !id) {
    return { ok: false, error: "ID user tidak valid." };
  }

  const nama = getStr(formData, "nama").trim();
  const email = getStr(formData, "email").trim().toLowerCase();
  const noTelpRaw = getStr(formData, "no_telp", "noTelp").trim();
  const divisiRaw = getStr(formData, "divisi").trim();
  const role = normalizeRole(getStr(formData, "role"));
  const status = normalizeStatus(getStr(formData, "status"));
  const companyId = parseOptionalInt(
    formData.get("company_id") ?? formData.get("companyId"),
  );
  let branchId = parseOptionalInt(
    formData.get("branch_id") ?? formData.get("branchId"),
  );
  const passwordBaru = getStr(formData, "password", "passwordBaru").trim();

  if (!nama) {
    return { ok: false, error: "Nama lengkap wajib diisi." };
  }
  if (!email || !EMAIL_REGEX.test(email)) {
    return { ok: false, error: "Format email tidak valid." };
  }
  if (passwordBaru && passwordBaru.length < 6) {
    return { ok: false, error: "Password baru minimal 6 karakter." };
  }

  const actorId = getActorId(actor);
  if (actorId === id) {
    if (role !== "Admin") {
      return {
        ok: false,
        error: "Tidak dapat menurunkan role akun Anda sendiri.",
      };
    }
    if (status !== "Aktif") {
      return {
        ok: false,
        error: "Tidak dapat menonaktifkan akun Anda sendiri.",
      };
    }
  }

  try {
    const duplikat = await prisma.user.findFirst({
      where: {
        id: { not: id },
        email: { equals: email, mode: "insensitive" },
      },
    });

    if (duplikat) {
      return {
        ok: false,
        error: `Email "${email}" sudah digunakan oleh ${duplikat.nama}.`,
      };
    }

    if (!companyId) {
      branchId = null;
    } else if (branchId) {
      const validBranch = await prisma.branch.findFirst({
        where: { id: branchId, companyId },
      });
      if (!validBranch) branchId = null;
    }

    const updateData: {
      nama: string;
      email: string;
      noTelp: string | null;
      divisi: string | null;
      role: string;
      status: string;
      companyId: number | null;
      branchId: number | null;
      password?: string;
    } = {
      nama,
      email,
      noTelp: noTelpRaw && noTelpRaw !== "-" ? noTelpRaw : null,
      divisi: divisiRaw || null,
      role,
      status,
      companyId,
      branchId,
    };

    if (passwordBaru) {
      updateData.password = await bcrypt.hash(passwordBaru, 10);
    }

    await prisma.user.update({
      where: { id },
      data: updateData,
    });

    revalidateUserPaths(id);
    return { ok: true };
  } catch (error) {
    console.error("Error updateUser:", error);
    return { ok: false, error: "Gagal menyimpan perubahan." };
  }
}

export async function toggleStatusUser(
  idOrFormData: number | FormData,
): Promise<UserActionResult> {
  let actor;
  try {
    actor = await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const id =
    typeof idOrFormData === "number"
      ? idOrFormData
      : parseOptionalInt(idOrFormData.get("id"));

  if (!id) return { ok: false, error: "ID user tidak valid." };

  if (getActorId(actor) === id) {
    return {
      ok: false,
      error: "Tidak dapat menonaktifkan akun Anda sendiri.",
    };
  }

  try {
    const current = await prisma.user.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!current) return { ok: false, error: "User tidak ditemukan." };

    const s = current.status.trim().toLowerCase();
    const nextStatus =
      s === "non-aktif" || s === "nonaktif" ? "Aktif" : "Non-Aktif";

    await prisma.user.update({
      where: { id },
      data: { status: nextStatus },
    });

    revalidateUserPaths(id);
    return { ok: true };
  } catch (error) {
    console.error("Error toggleStatusUser:", error);
    return { ok: false, error: "Gagal mengubah status user." };
  }
}

export async function hapusUser(
  idOrFormData: number | FormData,
): Promise<UserActionResult> {
  let actor;
  try {
    actor = await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const id =
    typeof idOrFormData === "number"
      ? idOrFormData
      : parseOptionalInt(idOrFormData.get("id"));

  if (!id) return { ok: false, error: "ID user tidak valid." };

  if (getActorId(actor) === id) {
    return {
      ok: false,
      error: "Tidak dapat menghapus akun Anda sendiri.",
    };
  }

  try {
    const [targetUser, ticketCount] = await Promise.all([
      prisma.user.findUnique({
        where: { id },
        select: {
          nama: true,
          _count: {
            select: {
              devices: true,
              assignments: true,
            },
          },
        },
      }),
      prisma.ticket.count({
        where: {
          OR: [
            { userId: id },
            { userTerkendalaId: id },
            { teknisiId: id },
          ],
        },
      }),
    ]);

    if (!targetUser) {
      return { ok: false, error: "User tidak ditemukan." };
    }

    const relasi: string[] = [];
    if (targetUser._count.devices > 0) {
      relasi.push(`${targetUser._count.devices} perangkat aktif`);
    }
    if (targetUser._count.assignments > 0) {
      relasi.push(
        `${targetUser._count.assignments} riwayat pemakaian perangkat`,
      );
    }
    if (ticketCount > 0) {
      relasi.push(`${ticketCount} tiket troubleshooting`);
    }

    if (relasi.length > 0) {
      return {
        ok: false,
        error: `User "${targetUser.nama}" tidak dapat dihapus karena masih terkait dengan ${relasi.join(", ")}. Ubah status menjadi Non-Aktif saja.`,
      };
    }

    await prisma.user.delete({ where: { id } });
    revalidateUserPaths();
    return { ok: true };
  } catch (error) {
    console.error("Error hapusUser:", error);
    const prismaCode = (error as { code?: string })?.code;
    if (prismaCode === "P2003") {
      return {
        ok: false,
        error:
          "User tidak dapat dihapus karena masih terhubung dengan data lain. Ubah status menjadi Non-Aktif saja.",
      };
    }
    return { ok: false, error: "Gagal menghapus user." };
  }
}