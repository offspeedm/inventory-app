// src/app/(dashboard)/report/page.tsx
import { requireSession } from "@/lib/session";
import {
  getLaporanDevices,
  getLaporanTiket,
  getLaporanUsiaDevices,
  getOpsiFilter,
} from "./actions";
import { ReportView } from "./report-view";

function formatTanggalInput(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default async function ReportPage() {
  await requireSession();

  const now = new Date();
  const initialStartDate = formatTanggalInput(
    new Date(now.getFullYear(), 0, 1),
  );
  const initialEndDate = formatTanggalInput(now);

  const [initialDevices, initialTiket, initialUsiaDevices, initialOpsiFilter] =
    await Promise.all([
      getLaporanDevices(initialStartDate, initialEndDate, true, null, null),
      getLaporanTiket(initialStartDate, initialEndDate, true, null, null),
      getLaporanUsiaDevices(null, null),
      getOpsiFilter(),
    ]);

  return (
    <ReportView
      initialStartDate={initialStartDate}
      initialEndDate={initialEndDate}
      initialDevices={initialDevices}
      initialTiket={initialTiket}
      initialUsiaDevices={initialUsiaDevices}
      initialOpsiFilter={initialOpsiFilter}
    />
  );
}
