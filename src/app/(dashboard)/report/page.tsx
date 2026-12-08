// src/app/(dashboard)/report/page.tsx
import { requireRole } from "@/lib/session";
import {
  getLaporanDevices,
  getLaporanRekonsiliasi,
  getLaporanTiket,
  getLaporanUsiaDevices,
  getOpsiFilter,
} from "./actions";
import { ReportView } from "./report-view";

function formatTanggalInputWib(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export default async function ReportPage() {
  await requireRole(["Admin"]);

  const initialEndDate = formatTanggalInputWib(new Date());
  const defaultYear = Number(initialEndDate.slice(0, 4));
  const initialStartDate = `${defaultYear}-01-01`;

  const [
    initialDevices,
    initialTiket,
    initialUsiaDevices,
    initialRekonsiliasi,
    initialOpsiFilter,
  ] = await Promise.all([
    getLaporanDevices(initialStartDate, initialEndDate, true, null, null),
    getLaporanTiket(initialStartDate, initialEndDate, true, null, null),
    getLaporanUsiaDevices(null, null),
    getLaporanRekonsiliasi(defaultYear, null, null, null),
    getOpsiFilter(),
  ]);

  return (
    <ReportView
      initialStartDate={initialStartDate}
      initialEndDate={initialEndDate}
      defaultYear={defaultYear}
      initialDevices={initialDevices}
      initialTiket={initialTiket}
      initialUsiaDevices={initialUsiaDevices}
      initialRekonsiliasi={initialRekonsiliasi}
      initialOpsiFilter={initialOpsiFilter}
    />
  );
}
