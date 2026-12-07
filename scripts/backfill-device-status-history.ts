// scripts/backfill-device-status-history.ts
// Script idempoten untuk mengisi riwayat status awal pada perangkat yang sudah ada di DB.
// Jalankan: npx tsx scripts/backfill-device-status-history.ts

import { PrismaClient } from "@prisma/client";
import {
  isStatusAktifRekonsiliasi,
  toDbDateValue,
  toWibDateKey,
} from "../src/lib/device-status-history";

const prisma = new PrismaClient();

async function main() {
  const devices = await prisma.device.findMany({
    select: {
      id: true,
      nama: true,
      status: true,
      tglBeli: true,
      createdAt: true,
      statusHistories: {
        select: { id: true },
        take: 1,
      },
      assignments: {
        select: { tglSelesai: true },
        where: { tglSelesai: { not: null } },
        orderBy: { tglSelesai: "desc" },
        take: 1,
      },
      placements: {
        select: { tglSelesai: true },
        where: { tglSelesai: { not: null } },
        orderBy: { tglSelesai: "desc" },
        take: 1,
      },
    },
    orderBy: { id: "asc" },
  });

  let dilewati = 0;
  let dibuatAktif = 0;
  let dibuatNonAktif = 0;

  for (const d of devices) {
    // Idempoten: lewati perangkat yang sudah memiliki catatan histori status
    if (d.statusHistories.length > 0) {
      dilewati++;
      continue;
    }

    const tglMasukSource = d.tglBeli ?? d.createdAt;
    const tglMasukKey = toWibDateKey(tglMasukSource)!;
    const tglMasukDb = toDbDateValue(tglMasukKey);
    const statusSaatIni = (d.status ?? "Aktif").trim() || "Aktif";

    if (isStatusAktifRekonsiliasi(statusSaatIni)) {
      await prisma.deviceStatusHistory.create({
        data: {
          deviceId: d.id,
          statusLama: null,
          statusBaru: statusSaatIni,
          tglEfektif: tglMasukDb,
          catatan: d.tglBeli
            ? "Backfill awal (mengikuti tanggal beli)"
            : "Backfill awal (mengikuti tanggal input sistem)",
        },
      });
      dibuatAktif++;
      continue;
    }

    // Perangkat saat ini berstatus non-aktif (Rusak / Hilang / Dihibahkan / Tidak dipakai / Non-Aktif)
    const kandidatSelesai: string[] = [];
    const assignEnd = toWibDateKey(d.assignments[0]?.tglSelesai);
    const placeEnd = toWibDateKey(d.placements[0]?.tglSelesai);
    if (assignEnd) kandidatSelesai.push(assignEnd);
    if (placeEnd) kandidatSelesai.push(placeEnd);

    kandidatSelesai.sort();
    const estimasiPenutupan =
      kandidatSelesai.length > 0
        ? kandidatSelesai[kandidatSelesai.length - 1]
        : null;

    // Jika ada tanggal penutupan riwayat yang >= tanggal masuk, buat 2 entri (Aktif -> Non-Aktif)
    if (estimasiPenutupan && estimasiPenutupan > tglMasukKey) {
      await prisma.deviceStatusHistory.createMany({
        data: [
          {
            deviceId: d.id,
            statusLama: null,
            statusBaru: "Aktif",
            tglEfektif: tglMasukDb,
            catatan: "Backfill status awal perangkat",
          },
          {
            deviceId: d.id,
            statusLama: "Aktif",
            statusBaru: statusSaatIni,
            tglEfektif: toDbDateValue(estimasiPenutupan),
            catatan:
              "Backfill otomatis dari tanggal selesai penugasan/penempatan (dapat disesuaikan)",
          },
        ],
      });
    } else {
      // Tidak ada jejak tanggal perubahan status yang lebih baru dari tanggal masuk
      const tglNonAktifKey = estimasiPenutupan ?? toWibDateKey(d.createdAt)!;
      const finalNonAktifKey =
        tglNonAktifKey >= tglMasukKey ? tglNonAktifKey : tglMasukKey;

      if (finalNonAktifKey > tglMasukKey) {
        await prisma.deviceStatusHistory.createMany({
          data: [
            {
              deviceId: d.id,
              statusLama: null,
              statusBaru: "Aktif",
              tglEfektif: tglMasukDb,
              catatan: "Backfill status awal perangkat",
            },
            {
              deviceId: d.id,
              statusLama: "Aktif",
              statusBaru: statusSaatIni,
              tglEfektif: toDbDateValue(finalNonAktifKey),
              catatan:
                "Backfill otomatis (estimasi tanggal input; silakan sesuaikan tanggal efektif bila perlu)",
            },
          ],
        });
      } else {
        await prisma.deviceStatusHistory.create({
          data: {
            deviceId: d.id,
            statusLama: null,
            statusBaru: statusSaatIni,
            tglEfektif: toDbDateValue(finalNonAktifKey),
            catatan:
              "Backfill otomatis (status awal non-aktif; silakan sesuaikan tanggal efektif bila perlu)",
          },
        });
      }
    }
    dibuatNonAktif++;
  }

  console.log(
    `Backfill selesai: ${devices.length} total perangkat | ${dibuatAktif} aktif di-backfill | ${dibuatNonAktif} non-aktif di-backfill | ${dilewati} sudah memiliki histori.`,
  );
}

main()
  .catch((err) => {
    console.error("Gagal backfill device_status_histories:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
