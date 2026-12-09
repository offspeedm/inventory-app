// src/app/(dashboard)/devices/[id]/page.tsx
import prisma from "@/lib/prisma";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Paperclip } from "lucide-react";
import { hitungUsia, usiaBadgeColor } from "@/lib/format-usia";
import { DetailFormDevice } from "./detail-form";
import { FormLampiran } from "./form-lampiran";
import { GaleriLampiran } from "./galeri-lampiran";
import {
  RiwayatPenggunaCard,
  RiwayatPenempatanCard,
  RiwayatTroubleshootingCard,
  RiwayatStatusCard,
} from "./riwayat-device";
import { WHERE_USER_AKTIF } from "@/lib/status-filter";
import { requireSession } from "@/lib/session";

export default async function DeviceDetailPage({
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

  if (id === "jenis-devices") {
    redirect("/jenis-devices");
  }

  const deviceId = Number(id);
  if (!Number.isInteger(deviceId) || deviceId <= 0) {
    notFound();
  }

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
  const backHref = backQuery ? `/devices?${backQuery}` : "/devices";

  const [device, deviceTypes, companies, branches, users] = await Promise.all([
    prisma.device.findUnique({
      where: { id: deviceId },
      include: {
        type: true,
        attributes: true,
        assignments: {
          include: { user: { select: { nama: true } } },
          orderBy: { tglMulai: "desc" },
        },
        placements: {
          include: {
            company: { select: { nama: true } },
            branch: { select: { nama: true } },
          },
          orderBy: { tglMulai: "desc" },
        },
        tickets: { orderBy: { tglLapor: "desc" } },
        attachments: { orderBy: { uploadedAt: "desc" } },
        statusHistories: {
          include: { actor: { select: { nama: true } } },
          orderBy: [{ tglEfektif: "desc" }, { id: "desc" }],
        },
      },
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
      where: {
        OR: [WHERE_USER_AKTIF, { devices: { some: { id: deviceId } } }],
      },
      select: { id: true, nama: true },
      orderBy: { nama: "asc" },
    }),
  ]);

  if (!device) notFound();

  const usia = hitungUsia(device.tglBeli);
  const warnaUsia = usiaBadgeColor(device.tglBeli);

  return (
    <div>
      <Link
        href={backHref}
        scroll={false}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke Devices
      </Link>

      <DetailFormDevice
        device={{
          id: device.id,
          nama: device.nama,
          kodeInventaris: device.kodeInventaris,
          merk: device.merk,
          tipe: device.tipe,
          serialNumber: device.serialNumber,
          keterangan: device.keterangan,
          tglBeli: device.tglBeli,
          hargaBeli: device.hargaBeli ? Number(device.hargaBeli) : null,
          tglGaransiMulai: device.tglGaransiMulai,
          durasiGaransiBulan: device.durasiGaransiBulan,
          tglGaransiBerakhir: device.tglGaransiBerakhir,
          jenisGaransi: device.jenisGaransi,
          vendorGaransi: device.vendorGaransi,
          status: device.status,
          typeId: device.typeId,
          companyId: device.companyId,
          branchId: device.branchId,
          userId: device.userId,
          attributes: device.attributes,
        }}
        deviceTypes={deviceTypes}
        companies={companies}
        branches={branches}
        users={users}
        usia={usia}
        warnaUsia={warnaUsia}
        isAdmin={isAdmin}
      />

      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Paperclip className="h-4 w-4" />
          </span>
          <h2 className="font-semibold text-slate-800">
            Foto &amp; Lampiran{" "}
            <span className="text-sm font-normal text-slate-400">
              ({device.attachments.length})
            </span>
          </h2>
        </div>
        {isAdmin ? (
          <div className="grid gap-5 md:grid-cols-[280px_1fr]">
            <FormLampiran deviceId={device.id} />
            <GaleriLampiran
              lampiran={device.attachments}
              deviceId={device.id}
              isAdmin={isAdmin}
            />
          </div>
        ) : (
          <GaleriLampiran
            lampiran={device.attachments}
            deviceId={device.id}
            isAdmin={false}
          />
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <RiwayatPenggunaCard
          deviceId={device.id}
          assignments={device.assignments}
          users={users}
          isAdmin={isAdmin}
        />

        <RiwayatPenempatanCard
          deviceId={device.id}
          placements={device.placements}
          companies={companies}
          branches={branches}
          isAdmin={isAdmin}
        />

        <RiwayatTroubleshootingCard tickets={device.tickets} />
      </div>

      <RiwayatStatusCard
        deviceId={device.id}
        histories={device.statusHistories}
        isAdmin={isAdmin}
      />
    </div>
  );
}
