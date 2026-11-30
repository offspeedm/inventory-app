// src/app/(dashboard)/jenis-devices/[id]/page.tsx
import prisma from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getFieldsForType } from "@/config/device-fields";
import { requireSession } from "@/lib/session";
import { KartuJenisDeviceInline } from "./kartu-jenis-device-inline";
import { DaftarDeviceJenis } from "./daftar-device-jenis";

export default async function JenisDeviceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [session, { id }] = await Promise.all([requireSession(), params]);
  const isAdmin = session.role === "Admin";
  const typeId = Number(id);

  if (!Number.isInteger(typeId) || typeId <= 0) {
    notFound();
  }

  const deviceType = await prisma.deviceType.findUnique({
    where: { id: typeId },
    include: {
      devices: {
        include: {
          user: { select: { id: true, nama: true } },
          company: { select: { id: true, nama: true } },
          branch: { select: { id: true, nama: true } },
          attributes: { select: { key: true, value: true } },
        },
        orderBy: [{ status: "asc" }, { nama: "asc" }],
      },
    },
  });

  if (!deviceType) notFound();

  const spesifikasi =
    deviceType.spesifikasi.length > 0
      ? deviceType.spesifikasi
      : getFieldsForType(deviceType.nama);

  const ringkasan = {
    total: deviceType.devices.length,
    aktif: deviceType.devices.filter((d) => d.status === "Aktif").length,
    available: deviceType.devices.filter((d) => d.status === "Available")
      .length,
    bermasalah: deviceType.devices.filter((d) =>
      ["Rusak", "Perbaikan", "Hilang"].includes(d.status),
    ).length,
  };

  const devicesSerialized = deviceType.devices.map((d) => ({
    id: d.id,
    kodeInventaris: d.kodeInventaris,
    nama: d.nama,
    merk: d.merk,
    tipe: d.tipe,
    serialNumber: d.serialNumber,
    status: d.status,
    tglBeli: d.tglBeli ? d.tglBeli.toISOString() : null,
    hargaBeli: d.hargaBeli !== null ? Number(d.hargaBeli) : null,
    keterangan: d.keterangan,
    user: d.user,
    company: d.company,
    branch: d.branch,
    attributes: d.attributes,
  }));

  return (
    <div>
      <Link
        href="/jenis-devices"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke Jenis Devices
      </Link>

      <KartuJenisDeviceInline
        deviceType={{
          id: deviceType.id,
          nama: deviceType.nama,
          kode: deviceType.kode,
          spesifikasi,
        }}
        ringkasan={ringkasan}
        isAdmin={isAdmin}
      />

      <DaftarDeviceJenis
        devices={devicesSerialized}
        spesifikasi={spesifikasi}
      />
    </div>
  );
}
