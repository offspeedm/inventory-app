// src/app/api/devices/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { WHERE_USER_AKTIF } from "@/lib/status-filter";
import { requireRole, requireSession } from "@/lib/session";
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

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = session.role === "Admin";
  const { id } = await context.params;
  const deviceId = Number.parseInt(id, 10);

  if (Number.isNaN(deviceId)) {
    return NextResponse.json(
      { error: "ID perangkat tidak valid." },
      { status: 400 },
    );
  }

  try {
    const [device, tickets, deviceTypes, companies, branches, users] =
      await Promise.all([
        prisma.device.findUnique({
          where: { id: deviceId },
          include: {
            type: true,
            company: true,
            branch: true,
            user: {
              select: { id: true, nama: true, email: true, divisi: true },
            },
            attributes: true,
            attachments: true,
            assignments: {
              include: {
                user: { select: { id: true, nama: true } },
              },
              orderBy: { tglMulai: "desc" },
            },
          },
        }),
        prisma.ticket.findMany({
          where: { deviceId },
          orderBy: { tglLapor: "desc" },
          select: {
            id: true,
            noTiket: true,
            judul: true,
            prioritas: true,
            status: true,
            tglLapor: true,
            teknisi: { select: { id: true, nama: true } },
            userTerkendala: { select: { id: true, nama: true } },
          },
        }),
        prisma.deviceType.findMany({
          select: { id: true, nama: true, spesifikasi: true },
          orderBy: { nama: "asc" },
        }),
        prisma.company.findMany({
          select: { id: true, nama: true },
          orderBy: { nama: "asc" },
        }),
        prisma.branch.findMany({
          select: { id: true, nama: true, companyId: true },
          orderBy: { nama: "asc" },
        }),
        prisma.user.findMany({
          where: {
            OR: [WHERE_USER_AKTIF, { devices: { some: { id: deviceId } } }],
          },
          select: { id: true, nama: true },
          orderBy: { nama: "asc" },
        }),
      ]);

    if (!device) {
      return NextResponse.json(
        { error: "Perangkat tidak ditemukan." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      isAdmin,
      device: {
        ...device,
        hargaBeli: device.hargaBeli ? Number(device.hargaBeli) : null,
        tickets,
      },
      options: {
        deviceTypes,
        companies,
        branches,
        users,
      },
    });
  } catch (error) {
    console.error("Error GET /api/devices/[id]:", error);
    return NextResponse.json(
      { error: "Gagal memuat detail perangkat." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  let actorId: number | null = null;
  try {
    const session = await requireRole(["Admin"]);
    const parsedId = Number(session.userId);
    actorId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    const status = msg.startsWith("Akses ditolak") ? 403 : 401;
    return NextResponse.json({ error: msg || "Unauthorized" }, { status });
  }

  const { id } = await context.params;
  const deviceId = Number.parseInt(id, 10);

  if (Number.isNaN(deviceId)) {
    return NextResponse.json(
      { error: "ID perangkat tidak valid." },
      { status: 400 },
    );
  }

  try {
    const body = await req.json();
    const nama = String(body.nama ?? "").trim();

    if (!nama) {
      return NextResponse.json(
        { error: "Nama perangkat wajib diisi." },
        { status: 400 },
      );
    }

    const toNullableInt = (v: unknown) => {
      if (v === null || v === undefined || v === "") return null;
      const n = Number.parseInt(String(v), 10);
      return Number.isNaN(n) ? null : n;
    };

    const toNullableStr = (v: unknown) => {
      if (v === null || v === undefined) return null;
      const s = String(v).trim();
      return s.length > 0 ? s : null;
    };

    const nextStatus = toNullableStr(body.status) ?? "Aktif";
    const tglStatusEfektif = toNullableStr(body.tglStatusEfektif);
    const catatanStatus = toNullableStr(body.catatanStatus);
    const tglBeliKey = parseTanggalGaransiKey(body.tglBeli);
    const tglBeliDate = tglBeliKey ? toDbDateValue(tglBeliKey) : null;

    const hasWarrantyPayload =
      "tglGaransiMulai" in body ||
      "durasiGaransiBulan" in body ||
      "tglGaransiBerakhir" in body ||
      "jenisGaransi" in body ||
      "vendorGaransi" in body;

    let warrantyUpdate: Record<string, unknown> = {};
    if (hasWarrantyPayload) {
      const tglMulaiKey = parseTanggalGaransiKey(body.tglGaransiMulai);
      const tglGaransiMulai = tglMulaiKey ? toDbDateValue(tglMulaiKey) : null;
      const durasiRaw = toNullableInt(body.durasiGaransiBulan);
      const durasiValid =
        durasiRaw !== null && durasiRaw >= 0 ? durasiRaw : null;
      const jenisGaransi = toNullableStr(body.jenisGaransi);
      const vendorGaransi = toNullableStr(body.vendorGaransi);
      const tanpaGaransi = isTanpaGaransi({
        durasiGaransiBulan: durasiValid,
        jenisGaransi,
      });
      const expiredManual = isGaransiExpiredManual({ jenisGaransi });
      const durasiGaransiBulan = tanpaGaransi
        ? 0
        : expiredManual
          ? null
          : durasiValid;
      const akhirKey =
        tanpaGaransi || expiredManual
          ? null
          : hitungTglGaransiBerakhirKey({
              tglBeli: tglBeliDate,
              tglGaransiMulai,
              durasiGaransiBulan,
              tglGaransiBerakhir: toNullableStr(body.tglGaransiBerakhir),
              jenisGaransi,
            });
      warrantyUpdate = {
        tglGaransiMulai,
        durasiGaransiBulan,
        tglGaransiBerakhir: akhirKey ? toDbDateValue(akhirKey) : null,
        jenisGaransi,
        vendorGaransi,
      };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.device.findUnique({
        where: { id: deviceId },
        select: { status: true },
      });

      const saved = await tx.device.update({
        where: { id: deviceId },
        data: {
          nama,
          kodeInventaris: toNullableStr(body.kodeInventaris),
          merk: toNullableStr(body.merk),
          tipe: toNullableStr(body.tipe),
          serialNumber: toNullableStr(body.serialNumber),
          tglBeli: tglBeliDate,
          status: nextStatus,
          keterangan: toNullableStr(body.keterangan),
          typeId: toNullableInt(body.typeId),
          companyId: toNullableInt(body.companyId),
          branchId: toNullableInt(body.branchId),
          userId: toNullableInt(body.userId),
          ...warrantyUpdate,
        },
      });

      if (existing && existing.status !== nextStatus) {
        await catatRiwayatStatusDevice(tx, {
          deviceId,
          statusLama: existing.status,
          statusBaru: nextStatus,
          tglEfektif: tglStatusEfektif ?? new Date(),
          catatan: catatanStatus ?? "Diubah melalui modal detail perangkat",
          changedBy: actorId,
        });
      }

      return saved;
    });

    return NextResponse.json({ success: true, device: updated });
  } catch (error) {
    console.error("Error PATCH /api/devices/[id]:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan perubahan perangkat." },
      { status: 500 },
    );
  }
}