// src/app/(dashboard)/devices/actions.ts
"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { simpanLampiranDevice, hapusLampiranLokal } from "@/lib/lampiran";
import { generateKodeInventaris } from "@/lib/kode-inventaris";
import { requireRole } from "@/lib/auth";
import {
  catatRiwayatStatusDevice,
  toDbDateValue,
} from "@/lib/device-status-history";
import {
  hitungTglGaransiBerakhirKey,
  isGaransiExpiredManual,
  isTanpaGaransi,
  parseTanggalGaransiKey,
} from "@/lib/garansi";

export type DeviceActionResult =
  | { ok: true }
  | { ok: false; error: string };

function toNullableInt(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function toNullableNonNegativeInt(
  value: FormDataEntryValue | null,
): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

function toNullableDate(value: FormDataEntryValue | null): Date | null {
  if (typeof value !== "string") return null;
  const key = parseTanggalGaransiKey(value);
  return key ? toDbDateValue(key) : null;
}

function toNullableString(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function parseHargaBeli(raw: string | null): number | null {
  if (raw === null) return null;
  let normalized = raw.replace(/^rp\.?\s*/i, "").replace(/\s+/g, "");
  if (!normalized) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(normalized)) {
    normalized = normalized.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(normalized)) {
    normalized = normalized.replace(/,/g, "");
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function bacaForm(formData: FormData) {
  const hargaBeli = parseHargaBeli(toNullableString(formData.get("harga_beli")));

  const tglBeli = toNullableDate(formData.get("tgl_beli"));
  const hasWarrantyFields =
    formData.has("tgl_garansi_berakhir") ||
    formData.has("tgl_garansi_mulai") ||
    formData.has("durasi_garansi_bulan") ||
    formData.has("jenis_garansi") ||
    formData.has("vendor_garansi");

  const tglGaransiMulai = toNullableDate(formData.get("tgl_garansi_mulai"));
  const durasiRaw = toNullableNonNegativeInt(
    formData.get("durasi_garansi_bulan"),
  );
  const jenisGaransi = toNullableString(formData.get("jenis_garansi"));
  const vendorGaransi = toNullableString(formData.get("vendor_garansi"));
  const tglGaransiBerakhirRaw = toNullableString(
    formData.get("tgl_garansi_berakhir"),
  );

  const tanpaGaransi = isTanpaGaransi({
    durasiGaransiBulan: durasiRaw,
    jenisGaransi,
  });
  const expiredManual = isGaransiExpiredManual({ jenisGaransi });

  const durasiGaransiBulan = tanpaGaransi
    ? 0
    : expiredManual
      ? null
      : durasiRaw;
  const tglGaransiBerakhirKey =
    tanpaGaransi || expiredManual
      ? null
      : hitungTglGaransiBerakhirKey({
          tglBeli,
          tglGaransiMulai,
          durasiGaransiBulan,
          tglGaransiBerakhir: tglGaransiBerakhirRaw,
          jenisGaransi,
        });

  return {
    nama: String(formData.get("nama") ?? "").trim(),
    merk: toNullableString(formData.get("merk")),
    tipe: toNullableString(formData.get("tipe")),
    keterangan: toNullableString(formData.get("keterangan")),
    serialNumber: toNullableString(formData.get("serial_number")),
    hargaBeli:
      hargaBeli !== null && Number.isFinite(hargaBeli) && hargaBeli >= 0
        ? hargaBeli
        : null,
    status: String(formData.get("status") ?? "Aktif").trim() || "Aktif",
    tglBeli,
    hasWarrantyFields,
    warrantyData: {
      ...(formData.has("tgl_garansi_mulai") ? { tglGaransiMulai } : {}),
      durasiGaransiBulan,
      tglGaransiBerakhir: tglGaransiBerakhirKey
        ? toDbDateValue(tglGaransiBerakhirKey)
        : null,
      jenisGaransi,
      vendorGaransi,
    },
    typeId: toNullableInt(formData.get("type_id")),
    companyId: toNullableInt(formData.get("company_id")),
    branchId: toNullableInt(formData.get("branch_id")),
    userId: toNullableInt(formData.get("user_id")),
  };
}

function kumpulkanAtribut(
  formData: FormData,
  deviceId: number,
): { deviceId: number; key: string; value: string }[] {
  const hasil: { deviceId: number; key: string; value: string }[] = [];
  for (const [key, value] of formData.entries()) {
    if (
      key.startsWith("attr_") &&
      typeof value === "string" &&
      value.trim() !== ""
    ) {
      hasil.push({
        deviceId,
        key: key.slice(5),
        value: value.trim(),
      });
    }
  }
  return hasil;
}

function ambilFiles(formData: FormData): File[] {
  return formData
    .getAll("files")
    .filter((value): value is File => value instanceof File && value.size > 0);
}

async function validasiReferensi(data: {
  companyId: number | null;
  branchId: number | null;
  userId: number | null;
}): Promise<{ branchId: number | null; error?: string }> {
  let branchId = data.branchId;

  if (!data.companyId) {
    branchId = null;
  } else if (branchId) {
    const validBranch = await prisma.branch.findFirst({
      where: { id: branchId, companyId: data.companyId },
      select: { id: true },
    });
    if (!validBranch) branchId = null;
  }

  if (data.userId) {
    const userExists = await prisma.user.findUnique({
      where: { id: data.userId },
      select: { id: true },
    });
    if (!userExists) {
      return { branchId, error: "User yang dipilih tidak ditemukan." };
    }
  }

  return { branchId };
}

function revalidateDevicePaths(
  deviceId?: number,
  userIds: (number | null | undefined)[] = [],
) {
  revalidatePath("/devices");
  if (deviceId) revalidatePath(`/devices/${deviceId}`);
  revalidatePath("/users");
  for (const uid of new Set(userIds)) {
    if (uid) revalidatePath(`/users/${uid}`);
  }
  revalidatePath("/dashboard");
  revalidatePath("/report");
}

export async function tambahDevice(
  formData: FormData,
): Promise<DeviceActionResult> {
  let actorId: number | null = null;
  try {
    const session = await requireRole(["Admin"]);
    const parsedId = Number(session.userId);
    actorId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const dataBaru = bacaForm(formData);

  if (!dataBaru.nama) {
    return { ok: false, error: "Nama perangkat wajib diisi." };
  }

  try {
    if (dataBaru.serialNumber) {
      const duplikatSn = await prisma.device.findFirst({
        where: {
          serialNumber: { equals: dataBaru.serialNumber, mode: "insensitive" },
        },
        select: { id: true, nama: true },
      });
      if (duplikatSn) {
        return {
          ok: false,
          error: `Serial number "${dataBaru.serialNumber}" sudah terdaftar pada perangkat ${duplikatSn.nama}.`,
        };
      }
    }

    const ref = await validasiReferensi(dataBaru);
    if (ref.error) {
      return { ok: false, error: ref.error };
    }
    dataBaru.branchId = ref.branchId;

    const kodeInventaris = await generateKodeInventaris(
      dataBaru.typeId,
      dataBaru.companyId,
      dataBaru.tglBeli,
    );

    const waktuSekarang = new Date();

    const { hasWarrantyFields, warrantyData, ...deviceCore } = dataBaru;

    const device = await prisma.$transaction(async (tx) => {
      const created = await tx.device.create({
        data: {
          ...deviceCore,
          ...(hasWarrantyFields ? warrantyData : {}),
          kodeInventaris,
        },
      });

      const atribut = kumpulkanAtribut(formData, created.id);
      if (atribut.length > 0) {
        await tx.deviceAttribute.createMany({ data: atribut });
      }

      if (dataBaru.userId !== null) {
        await tx.deviceAssignment.create({
          data: {
            deviceId: created.id,
            userId: dataBaru.userId,
            tglMulai: waktuSekarang,
          },
        });
      }

      if (dataBaru.companyId !== null || dataBaru.branchId !== null) {
        await tx.devicePlacement.create({
          data: {
            deviceId: created.id,
            companyId: dataBaru.companyId,
            branchId: dataBaru.branchId,
            tglMulai: waktuSekarang,
          },
        });
      }

      await catatRiwayatStatusDevice(tx, {
        deviceId: created.id,
        statusLama: null,
        statusBaru: created.status,
        tglEfektif: created.tglBeli ?? waktuSekarang,
        catatan: "Status awal perangkat",
        changedBy: actorId,
      });

      return created;
    });

    const files = ambilFiles(formData);
    if (files.length > 0) {
      try {
        await simpanLampiranDevice(device.id, files);
      } catch (uploadErr) {
        console.error("Error simpanLampiranDevice (tambah):", uploadErr);
        revalidateDevicePaths(device.id, [dataBaru.userId]);
        return {
          ok: false,
          error:
            "Perangkat berhasil disimpan, tetapi gagal mengunggah lampiran file.",
        };
      }
    }

    revalidateDevicePaths(device.id, [dataBaru.userId]);
    return { ok: true };
  } catch (error) {
    console.error("Error tambahDevice:", error);
    const prismaCode = (error as { code?: string })?.code;
    if (prismaCode === "P2002") {
      return {
        ok: false,
        error: "Kode inventaris atau serial number sudah terdaftar.",
      };
    }
    return { ok: false, error: "Gagal menambahkan perangkat baru." };
  }
}

export async function updateDevice(
  formData: FormData,
): Promise<DeviceActionResult> {
  let actorId: number | null = null;
  try {
    const session = await requireRole(["Admin"]);
    const parsedId = Number(session.userId);
    actorId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Akses ditolak.",
    };
  }

  const id = toNullableInt(formData.get("id"));
  if (!id) {
    return { ok: false, error: "ID perangkat tidak valid." };
  }

  const dataBaru = bacaForm(formData);
  const tglStatusEfektif = toNullableString(formData.get("tgl_status_efektif"));
  const catatanStatus = toNullableString(formData.get("catatan_status"));
  if (!dataBaru.nama) {
    return { ok: false, error: "Nama perangkat wajib diisi." };
  }

  try {
    if (dataBaru.serialNumber) {
      const duplikatSn = await prisma.device.findFirst({
        where: {
          id: { not: id },
          serialNumber: { equals: dataBaru.serialNumber, mode: "insensitive" },
        },
        select: { id: true, nama: true },
      });
      if (duplikatSn) {
        return {
          ok: false,
          error: `Serial number "${dataBaru.serialNumber}" sudah digunakan oleh perangkat ${duplikatSn.nama}.`,
        };
      }
    }

    const ref = await validasiReferensi(dataBaru);
    if (ref.error) {
      return { ok: false, error: ref.error };
    }
    dataBaru.branchId = ref.branchId;

    const atribut = kumpulkanAtribut(formData, id);
    const waktuPerubahan = new Date();

    const existingDevice = await prisma.device.findUnique({
      where: { id },
      select: { kodeInventaris: true, userId: true },
    });

    if (!existingDevice) {
      return { ok: false, error: "Perangkat tidak ditemukan." };
    }

    const kodeInventarisBaru = !existingDevice.kodeInventaris
      ? await generateKodeInventaris(
          dataBaru.typeId,
          dataBaru.companyId,
          dataBaru.tglBeli,
        )
      : undefined;

    await prisma.$transaction(async (tx) => {
      const dataLama = await tx.device.findUnique({
        where: { id },
        select: {
          id: true,
          userId: true,
          companyId: true,
          branchId: true,
          status: true,
        },
      });

      if (!dataLama) {
        throw new Error("NOT_FOUND");
      }

      const userBerubah = dataLama.userId !== dataBaru.userId;
      const userDikosongkan =
        dataLama.userId !== null && dataBaru.userId === null;
      const statusFinal =
        userDikosongkan && dataBaru.status === dataLama.status
          ? "Available"
          : dataBaru.status;

      const perusahaanBerubah = dataLama.companyId !== dataBaru.companyId;
      const cabangBerubah = dataLama.branchId !== dataBaru.branchId;
      const penempatanBerubah = perusahaanBerubah || cabangBerubah;

      const statusMenutupRiwayat = new Set(["Rusak", "Hilang", "Dihibahkan"]);
      const statusLamaMenutup = statusMenutupRiwayat.has(dataLama.status);
      const statusBaruMenutup = statusMenutupRiwayat.has(statusFinal);
      const mulaiDitutup = !statusLamaMenutup && statusBaruMenutup;
      const kembaliAktif = statusLamaMenutup && !statusBaruMenutup;

      const { hasWarrantyFields, warrantyData, ...deviceCore } = dataBaru;

      await tx.device.update({
        where: { id },
        data: {
          ...deviceCore,
          ...(hasWarrantyFields ? warrantyData : {}),
          status: statusFinal,
          ...(kodeInventarisBaru !== undefined
            ? { kodeInventaris: kodeInventarisBaru }
            : {}),
        },
      });

      if (dataLama.status !== statusFinal) {
        await catatRiwayatStatusDevice(tx, {
          deviceId: id,
          statusLama: dataLama.status,
          statusBaru: statusFinal,
          tglEfektif: tglStatusEfektif ?? waktuPerubahan,
          catatan: catatanStatus,
          changedBy: actorId,
        });
      }

      if (userBerubah || mulaiDitutup) {
        await tx.deviceAssignment.updateMany({
          where: { deviceId: id, tglSelesai: null },
          data: { tglSelesai: waktuPerubahan },
        });
      }

      const perluBukaRiwayatUser =
        !statusBaruMenutup &&
        (userBerubah || kembaliAktif) &&
        dataBaru.userId !== null;

      if (perluBukaRiwayatUser) {
        await tx.deviceAssignment.create({
          data: {
            deviceId: id,
            userId: dataBaru.userId,
            tglMulai: waktuPerubahan,
          },
        });
      }

      if (penempatanBerubah || mulaiDitutup) {
        await tx.devicePlacement.updateMany({
          where: { deviceId: id, tglSelesai: null },
          data: { tglSelesai: waktuPerubahan },
        });
      }

      const perluBukaPenempatan =
        !statusBaruMenutup &&
        (penempatanBerubah || kembaliAktif) &&
        (dataBaru.companyId !== null || dataBaru.branchId !== null);

      if (perluBukaPenempatan) {
        await tx.devicePlacement.create({
          data: {
            deviceId: id,
            companyId: dataBaru.companyId,
            branchId: dataBaru.branchId,
            tglMulai: waktuPerubahan,
          },
        });
      }

      await tx.deviceAttribute.deleteMany({ where: { deviceId: id } });

      if (atribut.length > 0) {
        await tx.deviceAttribute.createMany({ data: atribut });
      }
    });

    const files = ambilFiles(formData);
    if (files.length > 0) {
      try {
        await simpanLampiranDevice(id, files);
      } catch (uploadErr) {
        console.error("Error simpanLampiranDevice (update):", uploadErr);
        revalidateDevicePaths(id, [existingDevice.userId, dataBaru.userId]);
        return {
          ok: false,
          error:
            "Perubahan perangkat tersimpan, tetapi gagal mengunggah lampiran baru.",
        };
      }
    }

    revalidateDevicePaths(id, [existingDevice.userId, dataBaru.userId]);
    return { ok: true };
  } catch (error) {
    console.error("Error updateDevice:", error);
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return { ok: false, error: "Perangkat tidak ditemukan." };
    }
    const prismaCode = (error as { code?: string })?.code;
    if (prismaCode === "P2002") {
      return {
        ok: false,
        error: "Serial number atau kode inventaris sudah digunakan.",
      };
    }
    return { ok: false, error: "Gagal menyimpan perubahan perangkat." };
  }
}

export async function hapusDevice(
  formData: FormData,
): Promise<DeviceActionResult> {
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
    return { ok: false, error: "ID perangkat tidak valid." };
  }

  try {
    const target = await prisma.device.findUnique({
      where: { id },
      select: {
        nama: true,
        user: { select: { nama: true } },
        attachments: { select: { fileUrl: true } },
        _count: {
          select: {
            assignments: true,
            tickets: true,
          },
        },
      },
    });

    if (!target) {
      return { ok: false, error: "Perangkat tidak ditemukan." };
    }

    const relasi: string[] = [];
    if (target.user) {
      relasi.push(`sedang digunakan oleh ${target.user.nama}`);
    }
    if (target._count.assignments > 0) {
      relasi.push(`${target._count.assignments} riwayat pemakaian user`);
    }
    if (target._count.tickets > 0) {
      relasi.push(`${target._count.tickets} tiket troubleshooting`);
    }

    if (relasi.length > 0) {
      return {
        ok: false,
        error: `Perangkat "${target.nama}" tidak dapat dihapus karena masih terkait dengan ${relasi.join(", ")}. Lepaskan penugasan user atau ubah status menjadi Rusak/Hilang sebagai arsip.`,
      };
    }

    await prisma.device.delete({ where: { id } });

    for (const att of target.attachments) {
      await hapusLampiranLokal(att.fileUrl);
    }

    revalidateDevicePaths(undefined, []);
    return { ok: true };
  } catch (error) {
    console.error("Error hapusDevice:", error);
    const prismaCode = (error as { code?: string })?.code;
    if (prismaCode === "P2003") {
      return {
        ok: false,
        error:
          "Perangkat tidak dapat dihapus karena masih terhubung dengan data lain. Ubah status menjadi Rusak/Hilang saja.",
      };
    }
    return { ok: false, error: "Gagal menghapus perangkat." };
  }
}