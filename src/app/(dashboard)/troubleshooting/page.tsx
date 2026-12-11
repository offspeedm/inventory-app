import { Suspense } from "react";
import prisma from "@/lib/prisma";
import { TabelTiket } from "./tabel-troubleshooting";
import { Wrench } from "lucide-react";

export default async function TroubleshootingPage() {
  const todayWib = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const defaultYear = Number(todayWib.slice(0, 4));
  const defaultMonth = Number(todayWib.slice(5, 7));

  const [companies, branches, devicesRaw, users, tickets] = await Promise.all([
    prisma.company.findMany({
      select: { id: true, nama: true },
      orderBy: { nama: "asc" },
    }),
    prisma.branch.findMany({
      select: { id: true, nama: true, companyId: true },
      orderBy: { nama: "asc" },
    }),
    prisma.device.findMany({
      select: {
        id: true,
        nama: true,
        userId: true,
        companyId: true,
        branchId: true,
        kodeInventaris: true,
        serialNumber: true,
        merk: true,
        tipe: true,
        type: { select: { nama: true } },
        assignments: {
          select: { userId: true },
        },
      },
      orderBy: { nama: "asc" },
    }),
    prisma.user.findMany({
      select: {
        id: true,
        nama: true,
        divisi: true,
        companyId: true,
        branchId: true,
        status: true,
      },
      orderBy: { nama: "asc" },
    }),
    prisma.ticket.findMany({
      include: {
        device: {
          select: {
            nama: true,
            kodeInventaris: true,
            serialNumber: true,
          },
        },
        user: { select: { nama: true } },
        userTerkendala: { select: { nama: true } },
        teknisi: { select: { nama: true } },
        company: { select: { nama: true } },
        branch: { select: { nama: true } },
        _count: { select: { attachments: true } },
      },
      orderBy: { id: "desc" },
    }),
  ]);

  const devices = devicesRaw.map(({ assignments, type, ...device }) => ({
    ...device,
    typeNama: type?.nama ?? null,
    pastUserIds: Array.from(
      new Set(
        assignments
          .map((a) => a.userId)
          .filter((uid): uid is number => uid !== null && uid !== device.userId),
      ),
    ),
  }));

  const ticketsFlat = tickets.map((t) => ({
    ...t,
    attachmentsCount: t._count.attachments,
  }));

  const tiketAktif = ticketsFlat.filter((t) => t.status !== "Selesai").length;

  return (
    <div>
      {/* Header halaman */}
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-orange-600 text-white shadow-sm">
          <Wrench className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Troubleshooting
          </h1>
          <p className="text-sm text-slate-500">
            Total:{" "}
            <span className="font-semibold text-slate-700">
              {ticketsFlat.length}
            </span>{" "}
            tiket ·{" "}
            <span className="font-medium text-amber-600">
              {tiketAktif} aktif
            </span>
          </p>
        </div>
      </div>

      {/* Filter Slicer, Search, & Tabel Tiket */}
      <Suspense fallback={null}>
        <TabelTiket
          tickets={ticketsFlat}
          companies={companies}
          branches={branches}
          devices={devices}
          users={users}
          defaultYear={defaultYear}
          defaultMonth={defaultMonth}
          todayWib={todayWib}
        />
      </Suspense>
    </div>
  );
}
