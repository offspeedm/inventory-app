// src/app/(dashboard)/import-data/page.tsx
import prisma from "@/lib/prisma";
import { ImportDataView } from "./import-data-view";
import { getFieldsForType } from "@/config/device-fields";
import { WHERE_USER_AKTIF } from "@/lib/status-filter";

const BATAS_MAKSIMAL_USER = 1000;

const DEFAULT_DIVISI = [
  "Operational",
  "Finance - Accounting",
  "Admin - HR",
  "Billing",
  "IT-CI-BD",
  "Sales",
  "Management",
  "Messenger",
  "Others",
];

export default async function ImportDataPage() {
  const [
    deviceTypesRaw,
    companiesRaw,
    branchesRaw,
    divisiRaw,
    totalUserAktif,
    teknisiRaw,
  ] = await Promise.all([
    prisma.deviceType.findMany({
      select: { nama: true },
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

  const usersRaw = userTerlaluBanyak
    ? []
    : await prisma.user.findMany({
        where: WHERE_USER_AKTIF,
        select: { nama: true },
        orderBy: { nama: "asc" },
      });

  const jenisSpesifikasiMap: Record<string, string[]> = {};
  for (const dt of deviceTypesRaw) {
    jenisSpesifikasiMap[dt.nama] = getFieldsForType(dt.nama);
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

  return (
    <ImportDataView
      jenisSpesifikasiMap={jenisSpesifikasiMap}
      daftarPerusahaan={daftarPerusahaan}
      cabangPerPerusahaan={cabangPerPerusahaan}
      daftarDivisi={daftarDivisi}
      daftarPengguna={daftarPengguna}
      daftarTeknisi={daftarTeknisi}
      userDropdownDibatalkan={userTerlaluBanyak}
      batasMaksimalUser={BATAS_MAKSIMAL_USER}
    />
  );
}
