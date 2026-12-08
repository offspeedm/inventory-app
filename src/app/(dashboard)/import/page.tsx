// src/app/(dashboard)/import/page.tsx
import prisma from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { ImportDataView } from "./import-data-view";
import { getFieldsForType } from "@/config/device-fields";
import { DEFAULT_DIVISI } from "@/config/ticket-fields";
import { WHERE_USER_AKTIF } from "@/lib/status-filter";

const BATAS_MAKSIMAL_USER = 1000;
const BATAS_MAKSIMAL_PERANGKAT = 1000;

export default async function ImportDataPage() {
  await requireRole(["Admin"]);

  const [
    deviceTypesRaw,
    companiesRaw,
    branchesRaw,
    divisiRaw,
    totalUserAktif,
    totalPerangkat,
    teknisiRaw,
  ] = await Promise.all([
    prisma.deviceType.findMany({
      select: { nama: true, spesifikasi: true },
      orderBy: { nama: "asc" },
    }),
    prisma.company.findMany({
      select: { id: true, nama: true },
      orderBy: { nama: "asc" },
    }),
    prisma.branch.findMany({
      select: { nama: true, companyId: true },
      orderBy: { nama: "asc" },
    }),
    prisma.user.findMany({
      where: { divisi: { not: null } },
      distinct: ["divisi"],
      select: { divisi: true },
    }),
    prisma.user.count({
      where: WHERE_USER_AKTIF,
    }),
    prisma.device.count(),
    prisma.user.findMany({
      where: {
        ...WHERE_USER_AKTIF,
        divisi: { equals: "IT-CI-BD", mode: "insensitive" },
      },
      select: { nama: true },
      orderBy: { nama: "asc" },
    }),
  ]);

  const userTerlaluBanyak = totalUserAktif > BATAS_MAKSIMAL_USER;
  const perangkatTerlaluBanyak = totalPerangkat > BATAS_MAKSIMAL_PERANGKAT;

  const [usersRaw, devicesRaw] = await Promise.all([
    userTerlaluBanyak
      ? Promise.resolve([])
      : prisma.user.findMany({
          where: WHERE_USER_AKTIF,
          select: { nama: true },
          orderBy: { nama: "asc" },
        }),
    perangkatTerlaluBanyak
      ? Promise.resolve([])
      : prisma.device.findMany({
          select: {
            nama: true,
            kodeInventaris: true,
            serialNumber: true,
          },
          orderBy: { nama: "asc" },
        }),
  ]);

  const jenisSpesifikasiMap: Record<string, string[]> = {};
  for (const dt of deviceTypesRaw) {
    jenisSpesifikasiMap[dt.nama] = getFieldsForType(dt.nama, dt.spesifikasi);
  }

  const daftarPerusahaan = companiesRaw.map((c) => c.nama);

  const cabangPerPerusahaan: Record<string, string[]> = {};
  for (const c of companiesRaw) {
    const cabangMilikPt = branchesRaw
      .filter((b) => b.companyId === c.id)
      .map((b) => b.nama);
    cabangPerPerusahaan[c.nama] = Array.from(new Set(cabangMilikPt));
  }

  const divisiSet = new Set<string>(DEFAULT_DIVISI);
  for (const u of divisiRaw) {
    const d = u.divisi?.trim();
    if (d) divisiSet.add(d);
  }
  const daftarDivisi = Array.from(divisiSet);

  const daftarPengguna = usersRaw.map((u) => u.nama);
  const daftarTeknisi = teknisiRaw.map((t) => t.nama);
  const daftarPerangkat = devicesRaw.map((d) => {
    const kode = d.kodeInventaris?.trim() || d.serialNumber?.trim();
    return kode ? `${d.nama} [${kode}]` : d.nama;
  });

  return (
    <ImportDataView
      jenisSpesifikasiMap={jenisSpesifikasiMap}
      daftarPerusahaan={daftarPerusahaan}
      cabangPerPerusahaan={cabangPerPerusahaan}
      daftarDivisi={daftarDivisi}
      daftarPengguna={daftarPengguna}
      daftarTeknisi={daftarTeknisi}
      daftarPerangkat={daftarPerangkat}
      userDropdownDibatalkan={userTerlaluBanyak}
      batasMaksimalUser={BATAS_MAKSIMAL_USER}
      perangkatDropdownDibatalkan={perangkatTerlaluBanyak}
      batasMaksimalPerangkat={BATAS_MAKSIMAL_PERANGKAT}
    />
  );
}
