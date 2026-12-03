// src/app/(dashboard)/report/page.tsx
import prisma from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { ReportView } from "./report-view";
import type { UsiaDeviceItem } from "./usia-device-section";

export default async function ReportPage() {
  await requireSession();

  const rawDevices = await prisma.device.findMany({
    select: {
      id: true,
      kodeInventaris: true,
      nama: true,
      merk: true,
      tipe: true,
      serialNumber: true,
      tglBeli: true,
      hargaBeli: true,
      status: true,
      companyId: true,
      branchId: true,
      type: { select: { nama: true } },
      company: { select: { nama: true } },
      branch: { select: { nama: true } },
      user: { select: { nama: true } },
    },
    orderBy: { nama: "asc" },
  });

  const allDevices: UsiaDeviceItem[] = rawDevices.map((d) => ({
    id: d.id,
    kodeInventaris: d.kodeInventaris,
    nama: d.nama,
    merk: d.merk,
    tipe: d.tipe,
    serialNumber: d.serialNumber,
    tglBeli: d.tglBeli ? d.tglBeli.toISOString() : null,
    hargaBeli: d.hargaBeli ? Number(d.hargaBeli) : null,
    status: d.status,
    companyId: d.companyId,
    branchId: d.branchId,
    type: d.type,
    company: d.company,
    branch: d.branch,
    user: d.user,
  }));

  return <ReportView allDevices={allDevices} />;
}
