// src/app/(dashboard)/cabang/[id]/page.tsx
import prisma from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Users,
  MonitorSmartphone,
  Wrench,
  Laptop,
} from "lucide-react";
import { urgencyColor, statusColor } from "@/config/ticket-fields";
import { DetailFormCabang } from "./detail-form";
import { requireSession } from "@/lib/session";

function fmtTanggal(d: Date): string {
  return new Date(d).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getInitials(nama: string): string {
  return nama
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function deviceStatusBadge(status: string): string {
  const s = status.trim().toLowerCase();
  if (s === "aktif")
    return "bg-emerald-50 text-emerald-700 ring-emerald-600/20";
  if (s === "available") return "bg-sky-50 text-sky-700 ring-sky-600/20";
  if (s === "rusak" || s === "hilang") {
    return "bg-rose-50 text-rose-700 ring-rose-600/20";
  }
  return "bg-slate-100 text-slate-600 ring-slate-500/20";
}

function userStatusBadge(status: string): string {
  const s = status.trim().toLowerCase();
  if (s === "aktif")
    return "bg-emerald-50 text-emerald-700 ring-emerald-600/20";
  return "bg-slate-100 text-slate-500 ring-slate-500/20";
}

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

      <div className="grid gap-6 lg:grid-cols-2">
        {/* User Terdaftar */}
        <Seksi
          id="seksi-user"
          title="User Terdaftar"
          icon={Users}
          accent="bg-amber-50 text-amber-600"
          count={branch.users.length}
        >
          {branch.users.length === 0 ? (
            <Kosong text="Belum ada user terdaftar di cabang ini." />
          ) : (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto pr-2">
              {branch.users.map((u) => (
                <li key={u.id} className="py-2.5">
                  <Link
                    href={`/users/${u.id}`}
                    className="group flex items-center justify-between gap-3 rounded-lg px-1.5 py-1 transition-colors hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-xs font-bold text-amber-700">
                        {getInitials(u.nama)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-700 group-hover:text-indigo-600">
                          {u.nama}
                        </p>
                        <p className="truncate text-xs text-slate-400">
                          {[u.divisi, u.email].filter(Boolean).join(" · ") ||
                            "-"}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${userStatusBadge(u.status)}`}
                    >
                      {u.status}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Seksi>

        {/* Devices Terdaftar */}
        <Seksi
          id="seksi-devices"
          title="Devices Terdaftar"
          icon={MonitorSmartphone}
          accent="bg-indigo-50 text-indigo-600"
          count={branch.devices.length}
        >
          {branch.devices.length === 0 ? (
            <Kosong text="Belum ada perangkat terdaftar di cabang ini." />
          ) : (
            <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto pr-2">
              {branch.devices.map((d) => (
                <li key={d.id} className="py-2.5">
                  <Link
                    href={`/devices/${d.id}`}
                    className="group flex items-center justify-between gap-3 rounded-lg px-1.5 py-1 transition-colors hover:bg-slate-50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-slate-700 group-hover:text-indigo-600">
                          {d.nama}
                        </p>
                        {d.kodeInventaris && (
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                            {d.kodeInventaris}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {d.type?.nama ?? "Tanpa Kategori"}
                        {d.user?.nama ? ` · ${d.user.nama}` : ""}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${deviceStatusBadge(d.status)}`}
                    >
                      {d.status}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Seksi>

        {/* Riwayat Troubleshooting */}
        <div id="seksi-tiket" className="lg:col-span-2">
          <Seksi
            title="Riwayat Troubleshooting"
            icon={Wrench}
            accent="bg-rose-50 text-rose-600"
            count={branch.tickets.length}
          >
            {branch.tickets.length === 0 ? (
              <Kosong text="Belum ada tiket troubleshooting di cabang ini." />
            ) : (
              <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto pr-2">
                {branch.tickets.map((t) => {
                  const kontenTiket = (
                    <>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {t.noTiket && (
                              <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                                {t.noTiket}
                              </span>
                            )}
                            <span
                              className={`truncate text-sm font-medium text-slate-700 ${isAdmin ? "group-hover:text-indigo-600" : ""}`}
                            >
                              {t.judul}
                            </span>
                          </div>

                          {t.device?.nama && (
                            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-400">
                              <Laptop className="h-3 w-3 shrink-0" />
                              <span className="truncate">{t.device.nama}</span>
                            </p>
                          )}
                        </div>

                        <span className="shrink-0 text-xs text-slate-400">
                          {fmtTanggal(t.tglLapor)}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <span
                          className={
                            "inline-block rounded-full px-2 py-0.5 text-[10px] font-medium " +
                            statusColor(t.status)
                          }
                        >
                          {t.status}
                        </span>
                        <span
                          className={
                            "inline-block rounded-full px-2 py-0.5 text-[10px] font-medium " +
                            urgencyColor(t.prioritas)
                          }
                        >
                          {t.prioritas}
                        </span>
                      </div>
                    </>
                  );

                  return (
                    <li key={t.id} className="py-2.5">
                      {isAdmin ? (
                        <Link
                          href={`/troubleshooting/${t.id}`}
                          className="group block rounded-lg px-1.5 py-1 transition-colors hover:bg-slate-50"
                        >
                          {kontenTiket}
                        </Link>
                      ) : (
                        <div className="block px-1.5 py-1">{kontenTiket}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Seksi>
        </div>
      </div>
    </div>
  );
}

function Seksi({
  id,
  title,
  icon: Icon,
  accent,
  count,
  children,
}: {
  id?: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-3 flex items-center gap-2">
        <span
          className={
            "inline-flex h-8 w-8 items-center justify-center rounded-lg " +
            accent
          }
        >
          <Icon className="h-4 w-4" />
        </span>
        <h2 className="font-semibold text-slate-800">
          {title}{" "}
          <span className="text-sm font-normal text-slate-400">({count})</span>
        </h2>
      </div>
      {children}
    </section>
  );
}

function Kosong({ text }: { text: string }) {
  return <p className="py-6 text-center text-sm text-slate-400">{text}</p>;
}
