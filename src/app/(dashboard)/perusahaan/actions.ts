// src/app/(dashboard)/perusahaan/actions.ts
"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";

export type PerusahaanActionResult =
  | { ok: true }
  | { ok: false; error: string };

function toNullableInt(value: FormDataEntryValue | null): number | null {
  if (value === null || value === undefined) return null;
  const str = String(value).trim();
  if (!str) return null;
  const n = Number(str);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function revalidatePerusahaanPaths(perusahaanId?: number) {
  revalidatePath("/perusahaan");
  if (perusahaanId) revalidatePath(`/perusahaan/${perusahaanId}`);
  revalidatePath("/dashboard");
  revalidatePath("/cabang");
  revalidatePath("/users");
  revalidatePath("/devices");
  revalidatePath("/report");
}

export async function tambahPerusahaan(
  formData: FormData,
): Promise<PerusahaanActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const nama = String(formData.get("nama") ?? "").trim();
  const inisial = String(formData.get("inisial") ?? "")
    .trim()
    .toUpperCase();
  const alamat = String(formData.get("alamat") ?? "").trim();
  const noTelp = String(formData.get("no_telp") ?? "").trim();

  if (!nama) {
    return { ok: false, error: "Nama perusahaan wajib diisi." };
  }

  try {
    const existing = await prisma.company.findFirst({
      where: {
        nama: { equals: nama, mode: "insensitive" },
      },
      select: { id: true },
    });

    if (existing) {
      return {
        ok: false,
        error: `Perusahaan "${nama}" sudah terdaftar.`,
      };
    }

    await prisma.company.create({
      data: {
        nama,
        inisial: inisial || null,
        alamat: alamat || null,
        noTelp: noTelp || null,
      },
    });

    revalidatePerusahaanPaths();
    return { ok: true };
  } catch (error) {
    console.error("Error tambahPerusahaan:", error);
    return { ok: false, error: "Gagal menambahkan perusahaan baru." };
  }
}

export async function updatePerusahaan(
  formData: FormData,
): Promise<PerusahaanActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const id = toNullableInt(formData.get("id"));
  const nama = String(formData.get("nama") ?? "").trim();
  const inisial = String(formData.get("inisial") ?? "")
    .trim()
    .toUpperCase();
  const alamat = String(formData.get("alamat") ?? "").trim();
  const noTelp = String(formData.get("no_telp") ?? "").trim();

  if (!id) {
    return { ok: false, error: "ID perusahaan tidak valid." };
  }
  if (!nama) {
    return { ok: false, error: "Nama perusahaan wajib diisi." };
  }

  try {
    const duplikat = await prisma.company.findFirst({
      where: {
        id: { not: id },
        nama: { equals: nama, mode: "insensitive" },
      },
      select: { id: true },
    });

    if (duplikat) {
      return {
        ok: false,
        error: `Perusahaan "${nama}" sudah digunakan.`,
      };
    }

    await prisma.company.update({
      where: { id },
      data: {
        nama,
        inisial: inisial || null,
        alamat: alamat || null,
        noTelp: noTelp || null,
      },
    });

    revalidatePerusahaanPaths(id);
    return { ok: true };
  } catch (error) {
    console.error("Error updatePerusahaan:", error);
    return { ok: false, error: "Gagal menyimpan perubahan perusahaan." };
  }
}

export async function hapusPerusahaan(
  formData: FormData,
): Promise<PerusahaanActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const id = toNullableInt(formData.get("id"));
  if (!id) {
    return { ok: false, error: "ID perusahaan tidak valid." };
  }

  try {
    const target = await prisma.company.findUnique({
      where: { id },
      select: {
        nama: true,
        _count: {
          select: {
            branches: true,
            users: true,
            devices: true,
            tickets: true,
          },
        },
      },
    });

    if (!target) {
      return { ok: false, error: "Perusahaan tidak ditemukan." };
    }

    const relasi: string[] = [];
    if (target._count.branches > 0) {
      relasi.push(`${target._count.branches} cabang`);
    }
    if (target._count.users > 0) {
      relasi.push(`${target._count.users} user`);
    }
    if (target._count.devices > 0) {
      relasi.push(`${target._count.devices} perangkat`);
    }
    if (target._count.tickets > 0) {
      relasi.push(`${target._count.tickets} tiket`);
    }

    if (relasi.length > 0) {
      return {
        ok: false,
        error: `Perusahaan "${target.nama}" tidak dapat dihapus karena masih terkait dengan ${relasi.join(", ")}. Pindahkan atau hapus data terkait terlebih dahulu.`,
      };
    }

    await prisma.company.delete({
      where: { id },
    });

    revalidatePerusahaanPaths();
    return { ok: true };
  } catch (error) {
    console.error("Error hapusPerusahaan:", error);
    const prismaCode = (error as { code?: string })?.code;
    if (prismaCode === "P2003") {
      return {
        ok: false,
        error:
          "Perusahaan tidak dapat dihapus karena masih terhubung dengan data lain.",
      };
    }
    return { ok: false, error: "Gagal menghapus perusahaan." };
  }
}