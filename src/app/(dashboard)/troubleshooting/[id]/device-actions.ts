"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/session";
import { catatRiwayatStatusDevice } from "@/lib/device-status-history";

export type ActionResult = { ok: true } | { ok: false; error: string };

function parseNullableInt(val: FormDataEntryValue | null): number | null {
  if (val === null) return null;
  const s = String(val).trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isNaN(n) || n <= 0 ? null : n;
}

export async function updateDeviceFromTroubleshoot(
  deviceId: number,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const session = await requireSession();
    if (session.role !== "Admin") {
      return {
        ok: false,
        error: "Hanya Admin yang dapat mengubah data perangkat.",
      };
    }

    const nama = String(formData.get("nama") ?? "").trim();
    if (!nama) {
      return { ok: false, error: "Nama perangkat wajib diisi." };
    }

    const merk = String(formData.get("merk") ?? "").trim() || null;
    const tipe = String(formData.get("tipe") ?? "").trim() || null;
    const status = String(formData.get("status") ?? "").trim() || "Aktif";

    const typeId = parseNullableInt(formData.get("typeId"));
    const userId = parseNullableInt(formData.get("userId"));
    const companyId = parseNullableInt(formData.get("companyId"));
    const branchId = parseNullableInt(formData.get("branchId"));

    const existing = await prisma.device.findUnique({
      where: { id: deviceId },
      select: { id: true, userId: true, status: true },
    });

    if (!existing) {
      return { ok: false, error: "Perangkat tidak ditemukan." };
    }

    const parsedActorId = Number(session.userId);
    const actorId =
      Number.isInteger(parsedActorId) && parsedActorId > 0
        ? parsedActorId
        : null;

    await prisma.device.update({
      where: { id: deviceId },
      data: {
        nama,
        merk,
        tipe,
        status,
        type: typeId ? { connect: { id: typeId } } : { disconnect: true },
        user: userId ? { connect: { id: userId } } : { disconnect: true },
        company: companyId
          ? { connect: { id: companyId } }
          : { disconnect: true },
        branch: branchId ? { connect: { id: branchId } } : { disconnect: true },
      },
    });

    if (existing.status !== status) {
      await catatRiwayatStatusDevice(prisma, {
        deviceId,
        statusLama: existing.status,
        statusBaru: status,
        tglEfektif: new Date(),
        catatan: "Diubah dari halaman Troubleshooting",
        changedBy: actorId,
      });
    }

    if (existing.userId !== userId) {
      const now = new Date();
      await prisma.deviceAssignment.updateMany({
        where: {
          deviceId,
          tglSelesai: null,
        },
        data: {
          tglSelesai: now,
        },
      });

      if (userId) {
        await prisma.deviceAssignment.create({
          data: {
            deviceId,
            userId,
            tglMulai: now,
          },
        });
      }
    }

    revalidatePath("/devices");
    revalidatePath(`/devices/${deviceId}`);
    revalidatePath("/troubleshooting");
    revalidatePath("/report");

    return { ok: true };
  } catch (err) {
    console.error("Gagal update perangkat:", err);
    return {
      ok: false,
      error: "Terjadi kesalahan saat menyimpan data perangkat.",
    };
  }
}