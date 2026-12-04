// src/app/(dashboard)/perusahaan/[id]/page.tsx
import prisma from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Network,
  Users,
  MonitorSmartphone,
  Wrench,
  Phone,
  MapPin,
} from "lucide-react";
import { requireSession } from "@/lib/session";
import { SeksiPerusahaanDetail } from "./seksi-daftar-paginasi";

export default async function PerusahaanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [session, { id }] = await Promise.all([requireSession(), params]);
  const isAdmin = session.role === "Admin";
  const companyId = Number(id);

  if (!Number.isInteger(companyId) || companyId <= 0) {
    notFound();
  }

  const company = await prisma.company.findUnique({
    where: { id: companyId },
    include: {
      branches: {
        select: { id: true, nama: true, kota: true },
        orderBy: { nama: "asc" },
      },
      users: {
        select: { id: true, nama: true, divisi: true },
        orderBy: { nama: "asc" },
      },
      devices: {
        select: {
          id: true,
          nama: true,
          type: { select: { nama: true } },
        },
        orderBy: { id: "desc" },
      },
      tickets: {
        select: {
          id: true,
          judul: true,
          status: true,
          prioritas: true,
          tglLapor: true,
        },
        orderBy: { tglLapor: "desc" },
      },
    },
  });

  if (!company) notFound();

  const devicesSerialized = company.devices.map((d) => ({
    id: d.id,
    nama: d.nama,
    typeName: d.type?.nama ?? null,
  }));

  const ticketsSerialized = company.tickets.map((t) => ({
    id: t.id,
    judul: t.judul,
    status: t.status,
    prioritas: t.prioritas,
    tglLapor: t.tglLapor.toISOString(),
  }));

  return (
    <div>
      <Link
        href="/perusahaan"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-indigo-600 mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Kembali ke Perusahaan
      </Link>

      {/* Kartu identitas perusahaan */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 mb-6">
        <div className="flex items-start gap-4">
          <div className="shrink-0 w-14 h-14 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center text-lg font-bold shadow-sm">
            {company.inisial || <Building2 className="w-7 h-7" />}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-slate-800">{company.nama}</h1>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500 mt-1">
              {company.alamat && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {company.alamat}
                </span>
              )}
              {company.noTelp && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" /> {company.noTelp}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
              <RingkasanKecil
                icon={Network}
                label="Cabang"
                value={company.branches.length}
                color="text-emerald-600 bg-emerald-50"
              />
              <RingkasanKecil
                icon={Users}
                label="User"
                value={company.users.length}
                color="text-amber-600 bg-amber-50"
              />
              <RingkasanKecil
                icon={MonitorSmartphone}
                label="Devices"
                value={company.devices.length}
                color="text-indigo-600 bg-indigo-50"
              />
              <RingkasanKecil
                icon={Wrench}
                label="Tiket Aktif"
                value={
                  company.tickets.filter((t) => t.status !== "Selesai").length
                }
                color="text-rose-600 bg-rose-50"
              />
            </div>
          </div>
        </div>
      </div>

      <SeksiPerusahaanDetail
        branches={company.branches}
        users={company.users}
        devices={devicesSerialized}
        tickets={ticketsSerialized}
        isAdmin={isAdmin}
      />
    </div>
  );
}

function RingkasanKecil({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="rounded-lg bg-slate-50 p-3 text-center">
      <span
        className={`inline-flex items-center justify-center w-7 h-7 rounded-lg mb-1 ${color}`}
      >
        <Icon className="w-3.5 h-3.5" />
      </span>
      <p className="text-lg font-bold text-slate-800 leading-none">{value}</p>
      <p className="text-[11px] text-slate-500 mt-1">{label}</p>
    </div>
  );
}
