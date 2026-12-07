// src/app/(dashboard)/devices/[id]/actions.ts
"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { simpanLampiranDevice, hapusLampiranLokal } from "@/lib/lampiran";
import { requireRole } from "@/lib/auth";
import { toDbDateValue } from "@/lib/device-status-history";

export type DetailActionResult =
  | { ok: true }
  | { ok: false; error: string };

function toNullableInt(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function toNullableDate(value: FormDataEntryValue | null): Date | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
}

function revalidateDevicePaths(deviceId: number) {
  revalidatePath(`/devices/${deviceId}`);
  revalidatePath("/devices");
  revalidatePath("/users");
  revalidatePath("/dashboard");
  revalidatePath("/report");
}

export async function uploadLampiran(
  formData: FormData,
): Promise<DetailActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const deviceId = toNullableInt(formData.get("device_id"));
  const files = formData
    .getAll("files")
    .filter((f): f is File => f instanceof File && f.size > 0);

  if (!deviceId) {
    return { ok: false, error: "ID perangkat tidak valid." };
  }
  if (files.length === 0) {
    return { ok: false, error: "Pilih minimal satu file untuk diunggah." };
  }

  try {
    await simpanLampiranDevice(deviceId, files);
    revalidateDevicePaths(deviceId);
    return { ok: true };
  } catch (error) {
    console.error("Error uploadLampiran:", error);
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Gagal mengunggah lampiran.",
    };
  }
}

export async function hapusLampiran(
  formData: FormData,
): Promise<DetailActionResult> {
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
    return { ok: false, error: "ID lampiran tidak valid." };
  }

  try {
    const attachment = await prisma.deviceAttachment.findUnique({
      where: { id },
      select: { id: true, deviceId: true, fileUrl: true },
    });

    if (!attachment) {
      return { ok: false, error: "Lampiran tidak ditemukan." };
    }

    await hapusLampiranLokal(attachment.fileUrl);
    await prisma.deviceAttachment.delete({ where: { id } });

    revalidateDevicePaths(attachment.deviceId);
    return { ok: true };
  } catch (error) {
    console.error("Error hapusLampiran:", error);
    return { ok: false, error: "Gagal menghapus lampiran." };
  }
}

// ==================== RIWAYAT PENGGUNA ====================

export async function tambahRiwayatPengguna(
  formData: FormData,
): Promise<DetailActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const deviceId = toNullableInt(formData.get("device_id"));
  if (!deviceId) {
    return { ok: false, error: "ID perangkat tidak valid." };
  }

  const userId = toNullableInt(formData.get("user_id"));
  const tglMulai = toNullableDate(formData.get("tgl_mulai")) ?? new Date();
  const tglSelesai = toNullableDate(formData.get("tgl_selesai"));

  if (tglSelesai && tglSelesai < tglMulai) {
    return {
      ok: false,
      error: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.",
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      if (tglSelesai === null) {
        await tx.deviceAssignment.updateMany({
          where: { deviceId, tglSelesai: null },
          data: { tglSelesai: tglMulai },
        });
        await tx.device.update({
          where: { id: deviceId },
          data: { userId },
        });
      }

      await tx.deviceAssignment.create({
        data: {
          deviceId,
          userId,
          tglMulai,
          tglSelesai,
        },
      });
    });

    revalidateDevicePaths(deviceId);
    return { ok: true };
  } catch (error) {
    console.error("Error tambahRiwayatPengguna:", error);
    return { ok: false, error: "Gagal menambahkan riwayat pengguna." };
  }
}

export async function updateRiwayatPengguna(
  formData: FormData,
): Promise<DetailActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const id = toNullableInt(formData.get("id"));
  const deviceId = toNullableInt(formData.get("device_id"));

  if (!id || !deviceId) {
    return { ok: false, error: "Data riwayat pengguna tidak valid." };
  }

  const userId = toNullableInt(formData.get("user_id"));
  const tglMulai = toNullableDate(formData.get("tgl_mulai"));
  const tglSelesai = toNullableDate(formData.get("tgl_selesai"));

  if (tglMulai && tglSelesai && tglSelesai < tglMulai) {
    return {
      ok: false,
      error: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.",
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const lama = await tx.deviceAssignment.findUnique({
        where: { id },
        select: { tglSelesai: true },
      });

      await tx.deviceAssignment.update({
        where: { id },
        data: {
          userId,
          tglMulai,
          tglSelesai,
        },
      });

      if (tglSelesai === null) {
        await tx.device.update({
          where: { id: deviceId },
          data: { userId },
        });
      } else if (lama?.tglSelesai === null) {
        const aktifLain = await tx.deviceAssignment.findFirst({
          where: { deviceId, tglSelesai: null },
          orderBy: { tglMulai: "desc" },
        });
        await tx.device.update({
          where: { id: deviceId },
          data: { userId: aktifLain?.userId ?? null },
        });
      }
    });

    revalidateDevicePaths(deviceId);
    return { ok: true };
  } catch (error) {
    console.error("Error updateRiwayatPengguna:", error);
    return { ok: false, error: "Gagal menyimpan perubahan riwayat pengguna." };
  }
}

export async function hapusRiwayatPengguna(
  formData: FormData,
): Promise<DetailActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const id = toNullableInt(formData.get("id"));
  const deviceId = toNullableInt(formData.get("device_id"));

  if (!id || !deviceId) {
    return { ok: false, error: "ID riwayat tidak valid." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const target = await tx.deviceAssignment.findUnique({
        where: { id },
        select: { tglSelesai: true },
      });

      await tx.deviceAssignment.delete({ where: { id } });

      if (target?.tglSelesai === null) {
        const aktifLain = await tx.deviceAssignment.findFirst({
          where: { deviceId, tglSelesai: null },
          orderBy: { tglMulai: "desc" },
        });
        await tx.device.update({
          where: { id: deviceId },
          data: { userId: aktifLain?.userId ?? null },
        });
      }
    });

    revalidateDevicePaths(deviceId);
    return { ok: true };
  } catch (error) {
    console.error("Error hapusRiwayatPengguna:", error);
    return { ok: false, error: "Gagal menghapus riwayat pengguna." };
  }
}

// ==================== RIWAYAT PENEMPATAN ====================

export async function tambahRiwayatPenempatan(
  formData: FormData,
): Promise<DetailActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const deviceId = toNullableInt(formData.get("device_id"));
  if (!deviceId) {
    return { ok: false, error: "ID perangkat tidak valid." };
  }

  const companyId = toNullableInt(formData.get("company_id"));
  let branchId = toNullableInt(formData.get("branch_id"));
  const tglMulai = toNullableDate(formData.get("tgl_mulai")) ?? new Date();
  const tglSelesai = toNullableDate(formData.get("tgl_selesai"));

  if (tglSelesai && tglSelesai < tglMulai) {
    return {
      ok: false,
      error: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.",
    };
  }

  try {
    if (!companyId) {
      branchId = null;
    } else if (branchId) {
      const validBranch = await prisma.branch.findFirst({
        where: { id: branchId, companyId },
        select: { id: true },
      });
      if (!validBranch) branchId = null;
    }

    await prisma.$transaction(async (tx) => {
      if (tglSelesai === null) {
        await tx.devicePlacement.updateMany({
          where: { deviceId, tglSelesai: null },
          data: { tglSelesai: tglMulai },
        });
        await tx.device.update({
          where: { id: deviceId },
          data: { companyId, branchId },
        });
      }

      await tx.devicePlacement.create({
        data: {
          deviceId,
          companyId,
          branchId,
          tglMulai,
          tglSelesai,
        },
      });
    });

    revalidateDevicePaths(deviceId);
    return { ok: true };
  } catch (error) {
    console.error("Error tambahRiwayatPenempatan:", error);
    return { ok: false, error: "Gagal menambahkan riwayat penempatan." };
  }
}

export async function updateRiwayatPenempatan(
  formData: FormData,
): Promise<DetailActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const id = toNullableInt(formData.get("id"));
  const deviceId = toNullableInt(formData.get("device_id"));

  if (!id || !deviceId) {
    return { ok: false, error: "Data riwayat penempatan tidak valid." };
  }

  const companyId = toNullableInt(formData.get("company_id"));
  let branchId = toNullableInt(formData.get("branch_id"));
  const tglMulai = toNullableDate(formData.get("tgl_mulai")) ?? new Date();
  const tglSelesai = toNullableDate(formData.get("tgl_selesai"));

  if (tglSelesai && tglSelesai < tglMulai) {
    return {
      ok: false,
      error: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.",
    };
  }

  try {
    if (!companyId) {
      branchId = null;
    } else if (branchId) {
      const validBranch = await prisma.branch.findFirst({
        where: { id: branchId, companyId },
        select: { id: true },
      });
      if (!validBranch) branchId = null;
    }

    await prisma.$transaction(async (tx) => {
      const lama = await tx.devicePlacement.findUnique({
        where: { id },
        select: { tglSelesai: true },
      });

      await tx.devicePlacement.update({
        where: { id },
        data: {
          companyId,
          branchId,
          tglMulai,
          tglSelesai,
        },
      });

      if (tglSelesai === null) {
        await tx.device.update({
          where: { id: deviceId },
          data: { companyId, branchId },
        });
      } else if (lama?.tglSelesai === null) {
        const aktifLain = await tx.devicePlacement.findFirst({
          where: { deviceId, tglSelesai: null },
          orderBy: { tglMulai: "desc" },
        });
        await tx.device.update({
          where: { id: deviceId },
          data: {
            companyId: aktifLain?.companyId ?? null,
            branchId: aktifLain?.branchId ?? null,
          },
        });
      }
    });

    revalidateDevicePaths(deviceId);
    return { ok: true };
  } catch (error) {
    console.error("Error updateRiwayatPenempatan:", error);
    return {
      ok: false,
      error: "Gagal menyimpan perubahan riwayat penempatan.",
    };
  }
}

export async function hapusRiwayatPenempatan(
  formData: FormData,
): Promise<DetailActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const id = toNullableInt(formData.get("id"));
  const deviceId = toNullableInt(formData.get("device_id"));

  if (!id || !deviceId) {
    return { ok: false, error: "ID riwayat tidak valid." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const target = await tx.devicePlacement.findUnique({
        where: { id },
        select: { tglSelesai: true },
      });

      await tx.devicePlacement.delete({ where: { id } });

      if (target?.tglSelesai === null) {
        const aktifLain = await tx.devicePlacement.findFirst({
          where: { deviceId, tglSelesai: null },
          orderBy: { tglMulai: "desc" },
        });
        await tx.device.update({
          where: { id: deviceId },
          data: {
            companyId: aktifLain?.companyId ?? null,
            branchId: aktifLain?.branchId ?? null,
          },
        });
      }
    });

    revalidateDevicePaths(deviceId);
    return { ok: true };
  } catch (error) {
    console.error("Error hapusRiwayatPenempatan:", error);
    return { ok: false, error: "Gagal menghapus riwayat penempatan." };
  }
}

export async function tambahRiwayatStatus(
  formData: FormData,
): Promise<DetailActionResult> {
  let actorId: number | null = null;
  try {
    const session = await requireRole(["Admin"]);
    const parsed = Number(session.userId);
    actorId = Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const deviceId = toNullableInt(formData.get("device_id"));
  const statusBaru = String(formData.get("status_baru") ?? "").trim();
  const tglEfektifRaw = String(formData.get("tgl_efektif") ?? "").trim();
  const catatan = String(formData.get("catatan") ?? "").trim() || null;

  if (!deviceId || !statusBaru) {
    return { ok: false, error: "Perangkat dan status wajib diisi." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const terakhir = await tx.deviceStatusHistory.findFirst({
        where: { deviceId },
        orderBy: [{ tglEfektif: "desc" }, { id: "desc" }],
        select: { statusBaru: true },
      });

      await tx.deviceStatusHistory.create({
        data: {
          deviceId,
          statusLama: terakhir?.statusBaru ?? null,
          statusBaru,
          tglEfektif: toDbDateValue(tglEfektifRaw || new Date()),
          catatan,
          changedBy: actorId,
        },
      });

      const terbaru = await tx.deviceStatusHistory.findFirst({
        where: { deviceId },
        orderBy: [{ tglEfektif: "desc" }, { id: "desc" }],
        select: { statusBaru: true },
      });

      if (terbaru) {
        await tx.device.update({
          where: { id: deviceId },
          data: { status: terbaru.statusBaru },
        });
      }
    });

    revalidateDevicePaths(deviceId);
    return { ok: true };
  } catch (error) {
    console.error("Error tambahRiwayatStatus:", error);
    return { ok: false, error: "Gagal menambahkan riwayat status." };
  }
}

export async function updateRiwayatStatus(
  formData: FormData,
): Promise<DetailActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const id = toNullableInt(formData.get("id"));
  const deviceId = toNullableInt(formData.get("device_id"));
  const statusBaru = String(formData.get("status_baru") ?? "").trim();
  const tglEfektifRaw = String(formData.get("tgl_efektif") ?? "").trim();
  const catatan = String(formData.get("catatan") ?? "").trim() || null;

  if (!id || !deviceId || !statusBaru || !tglEfektifRaw) {
    return { ok: false, error: "Status dan tanggal efektif wajib diisi." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.deviceStatusHistory.update({
        where: { id },
        data: {
          statusBaru,
          tglEfektif: toDbDateValue(tglEfektifRaw),
          catatan,
        },
      });

      const terbaru = await tx.deviceStatusHistory.findFirst({
        where: { deviceId },
        orderBy: [{ tglEfektif: "desc" }, { id: "desc" }],
        select: { statusBaru: true },
      });

      if (terbaru) {
        await tx.device.update({
          where: { id: deviceId },
          data: { status: terbaru.statusBaru },
        });
      }
    });

    revalidateDevicePaths(deviceId);
    return { ok: true };
  } catch (error) {
    console.error("Error updateRiwayatStatus:", error);
    return { ok: false, error: "Gagal memperbarui riwayat status." };
  }
}

export async function hapusRiwayatStatus(
  formData: FormData,
): Promise<DetailActionResult> {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const id = toNullableInt(formData.get("id"));
  const deviceId = toNullableInt(formData.get("device_id"));

  if (!id || !deviceId) {
    return { ok: false, error: "ID riwayat status tidak valid." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.deviceStatusHistory.delete({ where: { id } });

      const terbaru = await tx.deviceStatusHistory.findFirst({
        where: { deviceId },
        orderBy: [{ tglEfektif: "desc" }, { id: "desc" }],
        select: { statusBaru: true },
      });

      if (terbaru) {
        await tx.device.update({
          where: { id: deviceId },
          data: { status: terbaru.statusBaru },
        });
      }
    });

    revalidateDevicePaths(deviceId);
    return { ok: true };
  } catch (error) {
    console.error("Error hapusRiwayatStatus:", error);
    return { ok: false, error: "Gagal menghapus riwayat status." };
  }
}