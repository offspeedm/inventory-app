// src/app/(dashboard)/cabang/[id]/page.tsx
import prisma from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DetailFormCabang } from "./detail-form";
import { SeksiCabangDetail } from "./seksi-daftar-paginasi";
import { requireSession } from "@/lib/session";

export default async function CabangDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [session, { id }] = await Promise.all([requireSession(), params]);
  const isAdmin = session.role === "Admin";

  const branchId = Number(id);
  if (!Number.isInteger(branchId) || branchId <= 0) {
    notFound();
  }

  const [branch, companies] = await Promise.all([
    prisma.branch.findUnique({
      where: { id: branchId },
      include: {
        company: { select: { id: true, nama: true, inisial: true } },
        users: {
          select: {
            id: true,
            nama: true,
            email: true,
            divisi: true,
            status: true,
          },
          orderBy: [{ status: "asc" }, { nama: "asc" }],
        },
        devices: {
          select: {
            id: true,
            nama: true,
            kodeInventaris: true,
            status: true,
            type: { select: { nama: true } },
            user: { select: { nama: true } },
          },
          orderBy: { id: "desc" },
        },
        tickets: {
          select: {
            id: true,
            noTiket: true,
            judul: true,
            status: true,
            prioritas: true,
            tglLapor: true,
            device: { select: { nama: true } },
          },
          orderBy: { tglLapor: "desc" },
        },
      },
    }),
    prisma.company.findMany({
      select: { id: true, nama: true, inisial: true },
      orderBy: { nama: "asc" },
    }),
  ]);

  if (!branch) notFound();

  const jumlahTiketAktif = branch.tickets.filter(
    (t) => t.status !== "Selesai",
  ).length;

  const devicesSerialized = branch.devices.map((d) => ({
    id: d.id,
    nama: d.nama,
    kodeInventaris: d.kodeInventaris,
    status: d.status,
    typeName: d.type?.nama ?? null,
    userName: d.user?.nama ?? null,
  }));

  const ticketsSerialized = branch.tickets.map((t) => ({
    id: t.id,
    noTiket: t.noTiket,
    judul: t.judul,
    status: t.status,
    prioritas: t.prioritas,
    tglLapor: t.tglLapor.toISOString(),
    deviceName: t.device?.nama ?? null,
  }));

  return (
    <div>
      <Link
        href="/cabang"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 transition-colors hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke Cabang
      </Link>

      <DetailFormCabang
        branch={{
          id: branch.id,
          nama: branch.nama,
          kota: branch.kota,
          companyId: branch.companyId,
        }}
        companies={companies}
        jumlahUser={branch.users.length}
        jumlahDevice={branch.devices.length}
        jumlahTiketAktif={jumlahTiketAktif}
        isAdmin={isAdmin}
      />

      <SeksiCabangDetail
        users={branch.users}
        devices={devicesSerialized}
        tickets={ticketsSerialized}
        isAdmin={isAdmin}
      />
    </div>
  );
}
