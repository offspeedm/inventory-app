// src/app/(dashboard)/devices/export-actions.ts
"use server";

import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export type ExportRiwayatPenggunaRow = {
  deviceId: number;
  serialNumber: string;
  namaPerangkat: string;
  namaUser: string;
  tglMulai: string;
  tglSelesai: string;
};

export type ExportRiwayatPenempatanRow = {
  deviceId: number;
  serialNumber: string;
  namaPerangkat: string;
  perusahaan: string;
  cabang: string;
  tglMulai: string;
  tglSelesai: string;
};

export type HasilDataExportDevices = {
  tglMulaiPenggunaAktif: Record<number, string>;
  tglMulaiPenempatanAktif: Record<number, string>;
  riwayatPengguna: ExportRiwayatPenggunaRow[];
  riwayatPenempatan: ExportRiwayatPenempatanRow[];
};

const DATE_FORMATTER_WIB = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function formatTanggalIso(val: Date | string | null | undefined): string {
  if (!val) return "";
  const date = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(date.getTime())) return "";
  return DATE_FORMATTER_WIB.format(date);
}

export async function getDataRiwayatExportDevices(
  deviceIds: number[],
): Promise<HasilDataExportDevices> {
  await requireSession();

  if (deviceIds.length === 0) {
    return {
      tglMulaiPenggunaAktif: {},
      tglMulaiPenempatanAktif: {},
      riwayatPengguna: [],
      riwayatPenempatan: [],
    };
  }

  const devices = await prisma.device.findMany({
    where: { id: { in: deviceIds } },
    select: {
      id: true,
      nama: true,
      serialNumber: true,
      assignments: {
        select: {
          tglMulai: true,
          tglSelesai: true,
          user: { select: { nama: true } },
        },
        orderBy: [{ tglMulai: "asc" }, { id: "asc" }],
      },
      placements: {
        select: {
          tglMulai: true,
          tglSelesai: true,
          company: { select: { nama: true } },
          branch: { select: { nama: true } },
        },
        orderBy: [{ tglMulai: "asc" }, { id: "asc" }],
      },
    },
  });

  const deviceMap = new Map(devices.map((d) => [d.id, d]));

  const tglMulaiPenggunaAktif: Record<number, string> = {};
  const tglMulaiPenempatanAktif: Record<number, string> = {};
  const riwayatPengguna: ExportRiwayatPenggunaRow[] = [];
  const riwayatPenempatan: ExportRiwayatPenempatanRow[] = [];

  for (const id of deviceIds) {
    const dev = deviceMap.get(id);
    if (!dev) continue;

    const serialNumber = dev.serialNumber ?? "";
    const namaPerangkat = dev.nama ?? "";

    for (const a of dev.assignments) {
      const mulai = formatTanggalIso(a.tglMulai);
      const selesai = formatTanggalIso(a.tglSelesai);

      if (!a.tglSelesai) {
        tglMulaiPenggunaAktif[dev.id] = mulai;
      } else if (a.user?.nama) {
        riwayatPengguna.push({
          deviceId: dev.id,
          serialNumber,
          namaPerangkat,
          namaUser: a.user.nama,
          tglMulai: mulai,
          tglSelesai: selesai,
        });
      }
    }

    for (const p of dev.placements) {
      const mulai = formatTanggalIso(p.tglMulai);
      const selesai = formatTanggalIso(p.tglSelesai);

      if (!p.tglSelesai) {
        tglMulaiPenempatanAktif[dev.id] = mulai;
      } else if (p.company?.nama || p.branch?.nama) {
        riwayatPenempatan.push({
          deviceId: dev.id,
          serialNumber,
          namaPerangkat,
          perusahaan: p.company?.nama ?? "",
          cabang: p.branch?.nama ?? "",
          tglMulai: mulai,
          tglSelesai: selesai,
        });
      }
    }
  }

  return {
    tglMulaiPenggunaAktif,
    tglMulaiPenempatanAktif,
    riwayatPengguna,
    riwayatPenempatan,
  };
}