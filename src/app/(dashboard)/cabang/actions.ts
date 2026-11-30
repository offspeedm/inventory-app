"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";

export type CabangActionResult =
  | { ok: true }
  | { ok: false; error: string };

function toNullableInt(value: FormDataEntryValue | null): number | null {
  if (value === null || value === undefined) return null;
  const str = String(value).trim();
  if (!str) return null;
  const n = Number(str);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function revalidateCabangPaths(cabangId?: number) {
  revalidatePath("/cabang");
  if (cabangId) revalidatePath(`/cabang/${cabangId}`);
  revalidatePath("/dashboard");
  revalidatePath("/users");
  revalidatePath("/devices");
  revalidatePath("/report");
}

export async function tambahCabang(
  formData: FormData,
): Promise<CabangActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const nama = String(formData.get("nama") ?? "").trim();
  const kota = String(formData.get("kota") ?? "").trim();
  const companyId = toNullableInt(formData.get("company_id"));

  if (!nama) {
    return { ok: false, error: "Nama cabang wajib diisi." };
  }

  try {
    if (companyId) {
      const companyExists = await prisma.company.findUnique({
        where: { id: companyId },
        select: { id: true },
      });
      if (!companyExists) {
        return { ok: false, error: "Perusahaan yang dipilih tidak valid." };
      }
    }

    const existing = await prisma.branch.findFirst({
      where: {
        nama: { equals: nama, mode: "insensitive" },
        companyId,
      },
      select: { id: true },
    });

    if (existing) {
      return {
        ok: false,
        error: `Cabang "${nama}" sudah terdaftar pada perusahaan tersebut.`,
      };
    }

    await prisma.branch.create({
      data: {
        nama,
        kota: kota || null,
        companyId,
      },
    });

    revalidateCabangPaths();
    return { ok: true };
  } catch (error) {
    console.error("Error tambahCabang:", error);
    return { ok: false, error: "Gagal menambahkan cabang baru." };
  }
}

export async function updateCabang(
  formData: FormData,
): Promise<CabangActionResult> {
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
  const kota = String(formData.get("kota") ?? "").trim();
  const companyId = toNullableInt(formData.get("company_id"));

  if (!id) {
    return { ok: false, error: "ID cabang tidak valid." };
  }
  if (!nama) {
    return { ok: false, error: "Nama cabang wajib diisi." };
  }

  try {
    if (companyId) {
      const companyExists = await prisma.company.findUnique({
        where: { id: companyId },
        select: { id: true },
      });
      if (!companyExists) {
        return { ok: false, error: "Perusahaan yang dipilih tidak valid." };
      }
    }

    const duplikat = await prisma.branch.findFirst({
      where: {
        id: { not: id },
        nama: { equals: nama, mode: "insensitive" },
        companyId,
      },
      select: { id: true },
    });

    if (duplikat) {
      return {
        ok: false,
        error: `Cabang "${nama}" sudah digunakan pada perusahaan tersebut.`,
      };
    }

    await prisma.branch.update({
      where: { id },
      data: {
        nama,
        kota: kota || null,
        companyId,
      },
    });

    revalidateCabangPaths(id);
    return { ok: true };
  } catch (error) {
    console.error("Error updateCabang:", error);
    return { ok: false, error: "Gagal menyimpan perubahan cabang." };
  }
}

export async function hapusCabang(
  formData: FormData,
): Promise<CabangActionResult> {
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
    return { ok: false, error: "ID cabang tidak valid." };
  }

  try {
    const target = await prisma.branch.findUnique({
      where: { id },
      select: {
        nama: true,
        _count: {
          select: {
            users: true,
            devices: true,
          },
        },
      },
    });

    if (!target) {
      return { ok: false, error: "Cabang tidak ditemukan." };
    }

    const relasi: string[] = [];
    if (target._count.users > 0) {
      relasi.push(`${target._count.users} user`);
    }
    if (target._count.devices > 0) {
      relasi.push(`${target._count.devices} perangkat`);
    }

    if (relasi.length > 0) {
      return {
        ok: false,
        error: `Cabang "${target.nama}" tidak dapat dihapus karena masih terkait dengan ${relasi.join(" dan ")}. Pindahkan atau hapus data terkait terlebih dahulu.`,
      };
    }

    await prisma.branch.delete({ where: { id } });

    revalidateCabangPaths();
    return { ok: true };
  } catch (error) {
    console.error("Error hapusCabang:", error);
    const prismaCode = (error as { code?: string })?.code;
    if (prismaCode === "P2003") {
      return {
        ok: false,
        error:
          "Cabang tidak dapat dihapus karena masih terhubung dengan data lain.",
      };
    }
    return { ok: false, error: "Gagal menghapus cabang." };
  }
}