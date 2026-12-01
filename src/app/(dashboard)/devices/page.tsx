// src/app/(dashboard)/devices/page.tsx
import { Suspense } from "react";
import prisma from "@/lib/prisma";
import { MonitorSmartphone } from "lucide-react";
import { FormDevice } from "./form-device";
import { TabelDevice } from "./tabel-device";
import { WHERE_USER_AKTIF, isDeviceAktif } from "@/lib/status-filter";
import { requireSession } from "@/lib/session";

export default async function DevicesPage() {
  const session = await requireSession();
  const isAdmin = session.role === "Admin";

  const [rawDevices, deviceTypes, companies, branches, users] =
    await Promise.all([
      prisma.device.findMany({
        include: {
          type: { select: { nama: true } },
          company: { select: { nama: true } },
          branch: { select: { nama: true } },
          user: { select: { nama: true } },
          assignments: {
            select: {
              tglMulai: true,
              tglSelesai: true,
              user: { select: { nama: true } },
            },
            orderBy: [
              { tglMulai: "desc" },
              { id: "desc" },
            ],
            take: 1,
          },
          attributes: { select: { key: true, value: true } },
          _count: { select: { attachments: true } },
        },
        orderBy: { nama: "asc" },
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
        where: WHERE_USER_AKTIF,
        select: { id: true, nama: true },
        orderBy: { nama: "asc" },
      }),
    ]);

  const devices = rawDevices.map((d) => {
    const lastAssignment = d.assignments[0] ?? null;
    const lastUser =
      !d.user && lastAssignment?.user ? lastAssignment.user : null;

    return {
      id: d.id,
      nama: d.nama,
      kodeInventaris: d.kodeInventaris,
      merk: d.merk,
      tipe: d.tipe,
      serialNumber: d.serialNumber,
      tglBeli: d.tglBeli,
      hargaBeli: d.hargaBeli ? Number(d.hargaBeli) : null,
      status: d.status,
      keterangan: d.keterangan,
      typeId: d.typeId,
      companyId: d.companyId,
      branchId: d.branchId,
      userId: d.userId,
      type: d.type,
      company: d.company,
      branch: d.branch,
      user: d.user,
      lastUser,
      attributes: d.attributes.map((a) => ({
        key: a.key,
        value: a.value ?? "",
      })),
      attachmentsCount: d._count.attachments,
    };
  });

  const totalAktif = devices.filter((d) => isDeviceAktif(d.status)).length;

  return (
    <div>
      {/* Header halaman */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
            <MonitorSmartphone className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Manajemen Devices
            </h1>
            <p className="text-sm text-slate-500">
              Total perangkat aktif:{" "}
              <span className="font-semibold text-slate-700">{totalAktif}</span>{" "}
              dari {devices.length} perangkat
            </p>
          </div>
        </div>

        {isAdmin && (
          <FormDevice
            deviceTypes={deviceTypes}
            companies={companies}
            branches={branches}
            users={users}
          />
        )}
      </div>

      {/* Filter Slicer, Search, & Tabel Perangkat */}
      <Suspense fallback={null}>
        <TabelDevice
          devices={devices}
          deviceTypes={deviceTypes}
          companies={companies}
          branches={branches}
          users={users}
          isAdmin={isAdmin}
        />
      </Suspense>
    </div>
  );
}
