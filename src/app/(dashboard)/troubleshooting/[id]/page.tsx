// src/app/(dashboard)/troubleshooting/[id]/page.tsx
import prisma from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Paperclip } from "lucide-react";
import { requireSession } from "@/lib/session";
import { DetailFormTiket } from "./detail-form";
import { FormLampiranTiket } from "./form-lampiran";
import { GaleriLampiranTiket } from "./galeri-lampiran";
import { RiwayatTroubleshootCards } from "./riwayat-cards";

const RIWAYAT_TICKET_SELECT = {
  id: true,
  noTiket: true,
  judul: true,
  kategori: true,
  status: true,
  prioritas: true,
  tglLapor: true,
  tglSelesai: true,
  kendala: true,
  diagnosa: true,
  solusi: true,
  catatanTeknisi: true,
  teknisi: { select: { nama: true } },
  userTerkendala: { select: { nama: true } },
  device: { select: { nama: true } },
} as const;

export default async function TicketDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [session, { id }, sp] = await Promise.all([
    requireSession(),
    params,
    searchParams,
  ]);
  const isAdmin = session.role === "Admin";
  const ticketId = Number(id);

  const backParams = new URLSearchParams();
  for (const [key, val] of Object.entries(sp)) {
    if (typeof val === "string" && val) {
      backParams.set(key, val);
    } else if (Array.isArray(val)) {
      val.forEach((v) => {
        if (v) backParams.append(key, v);
      });
    }
  }
  const backQuery = backParams.toString();
  const backHref = backQuery
    ? `/troubleshooting?${backQuery}`
    : "/troubleshooting";

  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: { attachments: { orderBy: { uploadedAt: "desc" } } },
  });

  if (!ticket) notFound();

  const [
    companies,
    branches,
    users,
    devicesRaw,
    deviceTypes,
    riwayatPerangkat,
    riwayatUser,
    deviceDetailRaw,
    userDetailRaw,
  ] = await Promise.all([
    prisma.company.findMany({
      select: { id: true, nama: true },
      orderBy: { nama: "asc" },
    }),
    prisma.branch.findMany({
      select: { id: true, nama: true, companyId: true },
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
    prisma.deviceType.findMany({
      select: { id: true, nama: true },
      orderBy: { nama: "asc" },
    }),
    ticket.deviceId
      ? prisma.ticket.findMany({
          where: { deviceId: ticket.deviceId, id: { not: ticket.id } },
          select: RIWAYAT_TICKET_SELECT,
          orderBy: { tglLapor: "desc" },
        })
      : Promise.resolve([]),
    ticket.userTerkendalaId
      ? prisma.ticket.findMany({
          where: {
            userTerkendalaId: ticket.userTerkendalaId,
            id: { not: ticket.id },
          },
          select: RIWAYAT_TICKET_SELECT,
          orderBy: { tglLapor: "desc" },
        })
      : Promise.resolve([]),
    ticket.deviceId
      ? prisma.device.findUnique({
          where: { id: ticket.deviceId },
          select: {
            id: true,
            nama: true,
            kodeInventaris: true,
            merk: true,
            tipe: true,
            status: true,
            typeId: true,
            userId: true,
            companyId: true,
            branchId: true,
            type: { select: { nama: true } },
            user: { select: { id: true, nama: true, divisi: true } },
            company: { select: { nama: true } },
            branch: { select: { nama: true } },
            assignments: {
              select: {
                id: true,
                tglMulai: true,
                tglSelesai: true,
                user: { select: { id: true, nama: true, divisi: true } },
              },
              orderBy: { tglMulai: "desc" },
            },
          },
        })
      : Promise.resolve(null),
    ticket.userTerkendalaId
      ? prisma.user.findUnique({
          where: { id: ticket.userTerkendalaId },
          select: {
            id: true,
            nama: true,
            email: true,
            jabatan: true,
            role: true,
            divisi: true,
            noTelp: true,
            status: true,
            companyId: true,
            branchId: true,
            company: { select: { id: true, nama: true } },
            branch: { select: { id: true, nama: true } },
          },
        })
      : Promise.resolve(null),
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

  const serializedRiwayatPerangkat = riwayatPerangkat.map((t) => ({
    ...t,
    tglLapor: t.tglLapor.toISOString(),
    tglSelesai: t.tglSelesai ? t.tglSelesai.toISOString() : null,
  }));

  const serializedRiwayatUser = riwayatUser.map((t) => ({
    ...t,
    tglLapor: t.tglLapor.toISOString(),
    tglSelesai: t.tglSelesai ? t.tglSelesai.toISOString() : null,
  }));

  const deviceDetail = deviceDetailRaw
    ? {
        ...deviceDetailRaw,
        assignments: deviceDetailRaw.assignments.map((a) => ({
          ...a,
          tglMulai: a.tglMulai ? a.tglMulai.toISOString() : null,
          tglSelesai: a.tglSelesai ? a.tglSelesai.toISOString() : null,
        })),
        tickets: [
          {
            id: ticket.id,
            noTiket: ticket.noTiket,
            judul: ticket.judul,
            status: ticket.status,
            prioritas: ticket.prioritas,
            tglLapor: ticket.tglLapor.toISOString(),
          },
          ...serializedRiwayatPerangkat,
        ],
      }
    : null;

  const userDetail = userDetailRaw
    ? {
        ...userDetailRaw,
        email: userDetailRaw.email ?? "",
      }
    : null;

  return (
    <div>
      <Link
        href={backHref}
        scroll={false}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke Troubleshooting
      </Link>

      <DetailFormTiket
        ticket={{
          id: ticket.id,
          noTiket: ticket.noTiket,
          judul: ticket.judul,
          kategori: ticket.kategori,
          kendala: ticket.kendala,
          diagnosa: ticket.diagnosa,
          solusi: ticket.solusi,
          catatanTeknisi: ticket.catatanTeknisi,
          divisi: ticket.divisi,
          prioritas: ticket.prioritas,
          status: ticket.status,
          tglLapor: ticket.tglLapor,
          tglSelesai: ticket.tglSelesai,
          deviceId: ticket.deviceId,
          userId: ticket.userId,
          userTerkendalaId: ticket.userTerkendalaId,
          teknisiId: ticket.teknisiId,
          companyId: ticket.companyId,
          branchId: ticket.branchId,
        }}
        companies={companies}
        branches={branches}
        users={users}
        devices={devices}
      />

      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Paperclip className="h-4 w-4" />
          </span>
          <h2 className="font-semibold text-slate-800">
            Foto & Lampiran{" "}
            <span className="text-sm font-normal text-slate-400">
              ({ticket.attachments.length})
            </span>
          </h2>
        </div>
        <div className="grid gap-5 md:grid-cols-[280px_1fr]">
          <FormLampiranTiket ticketId={ticket.id} />
          <GaleriLampiranTiket
            lampiran={ticket.attachments}
            ticketId={ticket.id}
          />
        </div>
      </div>

      <RiwayatTroubleshootCards
        deviceDetail={deviceDetail}
        userDetail={userDetail}
        riwayatPerangkat={serializedRiwayatPerangkat}
        riwayatUser={serializedRiwayatUser}
        deviceTypes={deviceTypes}
        users={users}
        companies={companies}
        branches={branches}
        isAdmin={isAdmin}
      />
    </div>
  );
}
