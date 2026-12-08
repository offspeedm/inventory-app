// src/app/(dashboard)/users/[id]/page.tsx
import prisma from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DetailFormUser } from "./detail-form";
import { RiwayatUserSections } from "./riwayat-user-sections";
import { isDeviceAktif } from "@/lib/status-filter";
import { requireSession } from "@/lib/session";
import { normalizeRole } from "@/lib/role";

function peranDalamTiket(
  tiket: {
    userId: number | null;
    userTerkendalaId: number | null;
    teknisiId: number | null;
  },
  userId: number,
): string[] {
  const peran: string[] = [];
  if (tiket.userId === userId) peran.push("Pelapor");
  if (tiket.userTerkendalaId === userId) peran.push("User terkendala");
  if (tiket.teknisiId === userId) peran.push("Teknisi");
  return peran;
}

export default async function UserDetailPage({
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
  const userId = Number(id);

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
  const backHref = backQuery ? `/users?${backQuery}` : "/users";

  const [user, riwayatPerangkat, tiket, companies, branches] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        include: {
          devices: {
            select: {
              id: true,
              nama: true,
              kodeInventaris: true,
              merk: true,
              tipe: true,
              status: true,
              type: { select: { nama: true } },
            },
            orderBy: { nama: "asc" },
          },
        },
      }),
      prisma.deviceAssignment.findMany({
        where: { userId },
        include: {
          device: { select: { id: true, nama: true, kodeInventaris: true } },
        },
        orderBy: { tglMulai: "desc" },
      }),
      prisma.ticket.findMany({
        where: {
          OR: [{ userId }, { userTerkendalaId: userId }, { teknisiId: userId }],
        },
        include: {
          device: { select: { id: true, nama: true, kodeInventaris: true } },
          user: { select: { nama: true } },
          userTerkendala: { select: { nama: true } },
          teknisi: { select: { nama: true } },
          company: { select: { nama: true } },
          branch: { select: { nama: true } },
          _count: { select: { attachments: true } },
        },
        orderBy: { tglLapor: "desc" },
      }),
      prisma.company.findMany({
        select: { id: true, nama: true },
        orderBy: { nama: "asc" },
      }),
      prisma.branch.findMany({
        select: { id: true, nama: true, companyId: true },
        orderBy: { nama: "asc" },
      }),
    ]);

  if (!user) notFound();

  const perangkatAktif = user.devices.filter((d) => isDeviceAktif(d.status));
  const tiketAktif = tiket.filter((t) => t.status !== "Selesai").length;

  const serializedDevices = user.devices.map((d) => ({
    id: d.id,
    nama: d.nama,
    kodeInventaris: d.kodeInventaris,
    merk: d.merk,
    tipe: d.tipe,
    status: d.status,
    typeName: d.type?.nama ?? null,
  }));

  const serializedAssignments = riwayatPerangkat.map((item) => ({
    id: item.id,
    tglMulai: item.tglMulai ? item.tglMulai.toISOString() : null,
    tglSelesai: item.tglSelesai ? item.tglSelesai.toISOString() : null,
    device: item.device,
  }));

  const serializedTickets = tiket.map((t) => ({
    id: t.id,
    noTiket: t.noTiket,
    judul: t.judul,
    kategori: t.kategori,
    kendala: t.kendala,
    diagnosa: t.diagnosa,
    solusi: t.solusi,
    catatanTeknisi: t.catatanTeknisi,
    divisi: t.divisi,
    prioritas: t.prioritas,
    status: t.status,
    tglLapor: t.tglLapor.toISOString(),
    tglSelesai: t.tglSelesai ? t.tglSelesai.toISOString() : null,
    peran: peranDalamTiket(t, user.id),
    device: t.device,
    pelapor: t.user,
    userTerkendala: t.userTerkendala,
    teknisi: t.teknisi,
    company: t.company,
    branch: t.branch,
    attachmentsCount: t._count.attachments,
  }));

  return (
    <div>
      <Link
        href={backHref}
        scroll={false}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali ke User
      </Link>

      <DetailFormUser
        user={{
          id: user.id,
          nama: user.nama,
          email: user.email ?? "",
          noTelp: user.noTelp,
          divisi: user.divisi,
          role: normalizeRole(user.role),
          status: user.status,
          companyId: user.companyId,
          branchId: user.branchId,
        }}
        companies={companies}
        branches={branches}
        jumlahPerangkat={perangkatAktif.length}
        jumlahTiketAktif={tiketAktif}
        isAdmin={isAdmin}
      />

      <RiwayatUserSections
        devices={serializedDevices}
        perangkatAktifCount={perangkatAktif.length}
        assignments={serializedAssignments}
        tickets={serializedTickets}
        isAdmin={isAdmin}
      />
    </div>
  );
}
