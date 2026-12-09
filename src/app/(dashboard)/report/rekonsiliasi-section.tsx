// src/app/(dashboard)/report/rekonsiliasi-section.tsx
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Info,
  Loader2,
  MousePointerClick,
  Scale,
  Search,
  X,
} from "lucide-react";
import {
  getLaporanRekonsiliasi,
  type LaporanRekonsiliasi,
  type ReconciliationCategoryRow,
  type ReconciliationDeviceDetail,
} from "./actions";
import { DeviceReportLink } from "./device-report-link";
import { TablePagination } from "./table-pagination";

type DrilldownModalState = {
  title: string;
  subtitle: string;
  items: ReconciliationDeviceDetail[];
  showCategoryColumn: boolean;
  isDiscrepancy?: boolean;
};

const BIRU_HEADER: [number, number, number] = [37, 99, 235];
const BIRU_HEX = "FF2563EB";

function fmtTanggalKey(isoDate: string | null | undefined): string {
  if (!isoDate) return "-";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(isoDate.trim())
    ? new Date(`${isoDate.trim()}T00:00:00+07:00`)
    : new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function fmtSigned(n: number): string {
  if (n > 0) return `+${n.toLocaleString("id-ID")}`;
  return n.toLocaleString("id-ID");
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "Aktif":
      return "bg-emerald-100 text-emerald-700";
    case "Available":
      return "bg-sky-100 text-sky-700";
    case "Perbaikan":
      return "bg-amber-100 text-amber-700";
    case "Rusak":
      return "bg-orange-100 text-orange-700";
    case "Hilang":
      return "bg-red-100 text-red-700";
    case "Dihibahkan":
      return "bg-purple-100 text-purple-700";
    case "Tidak dipakai":
      return "bg-slate-200 text-slate-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

export function RekonsiliasiSection({
  initialData,
  defaultYear,
  companyId,
  branchId,
  labelLokasi,
  onDeviceUpdated,
}: {
  initialData: LaporanRekonsiliasi;
  defaultYear: number;
  companyId: number | null;
  branchId: number | null;
  labelLokasi: string;
  onDeviceUpdated?: () => void;
}) {
  const [tahun, setTahun] = useState<number>(defaultYear);
  const [typeIdStr, setTypeIdStr] = useState<string>("");
  const [data, setData] = useState<LaporanRekonsiliasi>(initialData);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [modalState, setModalState] = useState<DrilldownModalState | null>(
    null,
  );

  const isFirstMount = useRef(true);
  const typeId = typeIdStr ? Number(typeIdStr) : null;

  const muatRekonsiliasi = useCallback(
    async (
      y: number,
      tId: number | null,
      cId: number | null,
      bId: number | null,
    ) => {
      setLoading(true);
      setError(null);
      try {
        const res = await getLaporanRekonsiliasi(y, tId, cId, bId);
        setData(res);
      } catch (err) {
        console.error("Gagal memuat rekonsiliasi tahunan:", err);
        setError("Gagal memuat data rekonsiliasi tahunan. Silakan coba lagi.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      if (!companyId && !branchId) return;
    }
    void muatRekonsiliasi(tahun, typeId, companyId, branchId);
  }, [tahun, typeId, companyId, branchId, muatRekonsiliasi]);

  const allItems = useMemo(() => {
    const merge = (
      picker: (row: ReconciliationCategoryRow) => ReconciliationDeviceDetail[],
    ) => data.perKategori.flatMap(picker);

    return {
      saldoAwal: merge((r) => r.items.saldoAwal),
      pembelian: merge((r) => r.items.pembelian),
      rusak: merge((r) => r.items.rusak),
      hilang: merge((r) => r.items.hilang),
      disposal: merge((r) => r.items.disposal),
      penguranganSemua: merge((r) => [
        ...r.items.rusak,
        ...r.items.hilang,
        ...r.items.disposal,
      ]),
      saldoAkhir: merge((r) => r.items.saldoAkhir),
      selisih: merge((r) => r.items.selisih),
    };
  }, [data.perKategori]);

  function bukaModal(
    title: string,
    subtitle: string,
    items: ReconciliationDeviceDetail[],
    showCategoryColumn: boolean,
    isDiscrepancy = false,
  ) {
    if (items.length === 0) return;
    setModalState({
      title,
      subtitle,
      items,
      showCategoryColumn,
      isDiscrepancy,
    });
  }

  async function handleDeviceSaved() {
    await muatRekonsiliasi(tahun, typeId, companyId, branchId);
    onDeviceUpdated?.();
    setModalState(null);
  }

  // ===== EXPORT EXCEL =====
  async function exportExcel() {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(`Rekonsiliasi ${data.tahun}`);

    ws.mergeCells("A1:I1");
    const titleCell = ws.getCell("A1");
    titleCell.value = `LAPORAN REKONSILIASI & MUTASI PERANGKAT TAHUNAN (${data.tahunSebelumnya} vs ${data.tahun})`;
    titleCell.font = { bold: true, size: 13, color: { argb: "FF0F172A" } };

    ws.mergeCells("A2:I2");
    ws.getCell("A2").value =
      `Cakupan: ${labelLokasi} · Cut-off: 31 Des ${data.tahunSebelumnya} vs 31 Des ${data.tahun}`;
    ws.getCell("A2").font = { size: 10, color: { argb: "FF475569" } };

    const headers = [
      "Kategori Perangkat",
      `Saldo Awal (31 Des ${data.tahunSebelumnya})`,
      "Pembelian (+)",
      "Rusak (-)",
      "Hilang (-)",
      "Disposal / Lainnya (-)",
      "Saldo Akhir Seharusnya",
      `Saldo Akhir Aktual (31 Des ${data.tahun})`,
      "Selisih",
    ];

    const headerRow = ws.addRow(headers);
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: BIRU_HEX },
      };
      cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
      cell.alignment = { vertical: "middle", horizontal: "center" };
    });
    headerRow.height = 24;

    ws.columns = [
      { width: 24 },
      { width: 20 },
      { width: 15 },
      { width: 13 },
      { width: 13 },
      { width: 22 },
      { width: 22 },
      { width: 24 },
      { width: 13 },
    ];

    for (const row of data.perKategori) {
      const r = ws.addRow([
        row.kategori,
        row.saldoAwal,
        row.pembelian,
        row.rusak,
        row.hilang,
        row.disposal,
        row.saldoAkhirSeharusnya,
        row.saldoAkhirAktual,
        row.selisih,
      ]);
      for (let i = 2; i <= 9; i++) {
        r.getCell(i).alignment = { horizontal: "right" };
      }
      if (row.selisih !== 0) {
        r.getCell(9).font = { bold: true, color: { argb: "FFDC2626" } };
      }
    }

    const totalRow = ws.addRow([
      "TOTAL",
      data.ringkasan.saldoAwal,
      data.ringkasan.pembelian,
      data.ringkasan.rusak,
      data.ringkasan.hilang,
      data.ringkasan.disposal,
      data.ringkasan.saldoAkhirSeharusnya,
      data.ringkasan.saldoAkhirAktual,
      data.ringkasan.selisih,
    ]);
    totalRow.eachCell((cell, colNumber) => {
      cell.font = {
        bold: true,
        color: {
          argb:
            colNumber === 9 && data.ringkasan.selisih !== 0
              ? "FFDC2626"
              : "FF0F172A",
        },
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF1F5F9" },
      };
      if (colNumber >= 2) cell.alignment = { horizontal: "right" };
    });

    // Sheet 2: Rincian Mutasi Tahun Y (Pembelian & Pengurangan)
    const wsMutasi = wb.addWorksheet(`Rincian Mutasi ${data.tahun}`);
    wsMutasi.columns = [
      { header: "Jenis Mutasi", width: 20 },
      { header: "Kategori", width: 18 },
      { header: "Nama Perangkat", width: 28 },
      { header: "Kode Inventaris", width: 18 },
      { header: "Perusahaan", width: 28 },
      { header: "Cabang", width: 16 },
      { header: "Pengguna", width: 20 },
      { header: "Tgl Masuk", width: 15 },
      { header: "Sumber Tgl Masuk", width: 18 },
      { header: "Status", width: 16 },
      { header: "Tgl Efektif Status", width: 16 },
      { header: "Catatan", width: 32 },
    ];
    const mHeader = wsMutasi.getRow(1);
    mHeader.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: BIRU_HEX },
      };
      cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    });

    const appendMutasi = (
      jenis: string,
      items: ReconciliationDeviceDetail[],
    ) => {
      for (const item of items) {
        wsMutasi.addRow([
          jenis,
          item.kategori,
          item.nama,
          item.kodeInventaris ?? "-",
          item.perusahaan,
          item.cabang,
          item.pengguna,
          fmtTanggalKey(item.tglMasuk),
          item.tanpaTglBeli ? "Fallback createdAt" : "Tanggal Beli",
          item.statusPadaPeriode,
          fmtTanggalKey(item.tglEfektifStatus),
          item.alasanSelisih ?? item.catatanStatus ?? "-",
        ]);
      }
    };

    appendMutasi("Pembelian (+)", allItems.pembelian);
    appendMutasi("Rusak (-)", allItems.rusak);
    appendMutasi("Hilang (-)", allItems.hilang);
    appendMutasi("Disposal / Lainnya (-)", allItems.disposal);
    if (allItems.selisih.length > 0) {
      appendMutasi("Penyebab Selisih", allItems.selisih);
    }

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekonsiliasi-perangkat-${data.tahun}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ===== EXPORT PDF =====
  function exportPdf() {
    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Laporan Rekonsiliasi & Mutasi Perangkat Tahunan (${data.tahunSebelumnya} vs ${data.tahun})`,
      14,
      15,
    );
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Cakupan: ${labelLokasi}  ·  Cut-off: 31 Des ${data.tahunSebelumnya} vs 31 Des ${data.tahun}  ·  Saldo Awal: ${data.ringkasan.saldoAwal}  |  Pembelian: +${data.ringkasan.pembelian}  |  Pengurangan: -${data.ringkasan.totalPengurangan}  |  Saldo Akhir: ${data.ringkasan.saldoAkhirAktual}  |  Selisih: ${data.ringkasan.selisih}`,
      14,
      21,
    );

    autoTable(doc, {
      startY: 26,
      head: [
        [
          "Kategori",
          `Saldo Awal\n(31 Des ${data.tahunSebelumnya})`,
          "Pembelian\n(+)",
          "Rusak\n(-)",
          "Hilang\n(-)",
          "Disposal /\nLainnya (-)",
          "Saldo Akhir\nSeharusnya",
          `Saldo Akhir\n(31 Des ${data.tahun})`,
          "Selisih",
        ],
      ],
      body: [
        ...data.perKategori.map((r) => [
          r.kategori,
          String(r.saldoAwal),
          r.pembelian > 0 ? `+${r.pembelian}` : "0",
          r.rusak > 0 ? `-${r.rusak}` : "0",
          r.hilang > 0 ? `-${r.hilang}` : "0",
          r.disposal > 0 ? `-${r.disposal}` : "0",
          String(r.saldoAkhirSeharusnya),
          String(r.saldoAkhirAktual),
          fmtSigned(r.selisih),
        ]),
        [
          "TOTAL",
          String(data.ringkasan.saldoAwal),
          data.ringkasan.pembelian > 0 ? `+${data.ringkasan.pembelian}` : "0",
          data.ringkasan.rusak > 0 ? `-${data.ringkasan.rusak}` : "0",
          data.ringkasan.hilang > 0 ? `-${data.ringkasan.hilang}` : "0",
          data.ringkasan.disposal > 0 ? `-${data.ringkasan.disposal}` : "0",
          String(data.ringkasan.saldoAkhirSeharusnya),
          String(data.ringkasan.saldoAkhirAktual),
          fmtSigned(data.ringkasan.selisih),
        ],
      ],
      theme: "grid",
      headStyles: {
        fillColor: BIRU_HEADER,
        textColor: [255, 255, 255],
        fontSize: 8.5,
        halign: "center",
      },
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      columnStyles: {
        0: { halign: "left", fontStyle: "bold" },
        1: { halign: "right" },
        2: { halign: "right" },
        3: { halign: "right" },
        4: { halign: "right" },
        5: { halign: "right" },
        6: { halign: "right" },
        7: { halign: "right", fontStyle: "bold" },
        8: { halign: "right", fontStyle: "bold" },
      },
      didParseCell: (hookData) => {
        if (hookData.section === "body") {
          const isTotal = hookData.row.index === data.perKategori.length;
          if (isTotal) {
            hookData.cell.styles.fillColor = [241, 245, 249];
            hookData.cell.styles.fontStyle = "bold";
          }
          if (hookData.column.index === 8) {
            const val = isTotal
              ? data.ringkasan.selisih
              : (data.perKategori[hookData.row.index]?.selisih ?? 0);
            if (val !== 0) {
              hookData.cell.styles.textColor = [220, 38, 38];
            } else {
              hookData.cell.styles.textColor = [5, 150, 105];
            }
          }
        }
      },
    });

    doc.save(`rekonsiliasi-perangkat-${data.tahun}.pdf`);
  }

  const r = data.ringkasan;
  const adaSelisih = r.selisih !== 0;

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar khusus Rekonsiliasi Tahunan */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-sm">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">
                Rekonsiliasi &amp; Mutasi Perangkat Tahunan
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Perbandingan aset aktif per{" "}
                <span className="font-semibold text-slate-700">
                  31 Des {data.tahunSebelumnya}
                </span>{" "}
                vs{" "}
                <span className="font-semibold text-slate-700">
                  31 Des {data.tahun}
                </span>
                {data.isTahunBerjalan ? " (YTD tahun berjalan)" : ""} ·{" "}
                <span className="text-indigo-600">{labelLokasi}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-slate-400" />
              <select
                aria-label="Pilih tahun rekonsiliasi"
                value={tahun}
                onChange={(e) => setTahun(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
              >
                {data.tahunTersedia.map((y) => (
                  <option key={y} value={y}>
                    Tahun {y} (vs {y - 1})
                  </option>
                ))}
              </select>
            </div>

            <select
              aria-label="Filter kategori perangkat"
              value={typeIdStr}
              onChange={(e) => setTypeIdStr(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
            >
              <option value="">Semua Kategori Perangkat</option>
              {data.kategoriList.map((k) => (
                <option key={k.id} value={String(k.id)}>
                  {k.nama}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={exportExcel}
              disabled={loading || data.perKategori.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export Excel
            </button>

            <button
              type="button"
              onClick={exportPdf}
              disabled={loading || data.perKategori.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              Export PDF
            </button>
          </div>
        </div>

        {/* Keterangan klasifikasi status */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Info className="h-3.5 w-3.5 text-indigo-500" />
            <strong className="text-slate-700">Aktif:</strong> Aktif, Available,
            Perbaikan
          </span>
          <span>
            <strong className="text-slate-700">Pengurangan (-):</strong> Rusak,
            Hilang, Disposal/Lainnya (Dihibahkan, Tidak dipakai, Non-Aktif)
          </span>
        </div>

        {/* Peringatan perangkat tanpa tanggal beli */}
        {r.tanpaTglBeliCount > 0 && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Terdapat <strong>{r.tanpaTglBeliCount} perangkat</strong> pada
              periode ini yang belum memiliki <strong>Tanggal Beli</strong>{" "}
              sehingga menggunakan fallback tanggal input sistem (
              <code>createdAt</code>
              ). Klik angka pada tabel untuk melihat penanda peringatan dan
              melengkapi data perangkat.
            </span>
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {error}
          </div>
        )}
      </div>

      {/* 5 Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <button
          type="button"
          onClick={() =>
            bukaModal(
              `Saldo Awal Perangkat Aktif (Per 31 Des ${data.tahunSebelumnya})`,
              `Total ${r.saldoAwal} unit aktif per 31 Desember ${data.tahunSebelumnya}`,
              allItems.saldoAwal,
              true,
            )
          }
          disabled={r.saldoAwal === 0}
          className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-indigo-300 hover:shadow disabled:cursor-default disabled:hover:border-slate-200 disabled:hover:shadow-sm cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">
            Saldo Awal (31 Des {data.tahunSebelumnya})
          </p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-800 group-hover:text-indigo-700">
            {r.saldoAwal.toLocaleString("id-ID")}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Unit aktif akhir tahun {data.tahunSebelumnya}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            bukaModal(
              `Pembelian / Penambahan Perangkat (+) — Tahun ${data.tahun}`,
              `Total ${r.pembelian} unit masuk antara 1 Jan – 31 Des ${data.tahun}`,
              allItems.pembelian,
              true,
            )
          }
          disabled={r.pembelian === 0}
          className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-blue-300 hover:shadow disabled:cursor-default disabled:hover:border-slate-200 disabled:hover:shadow-sm cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">
            Total Pembelian (+)
          </p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-blue-600">
            +{r.pembelian.toLocaleString("id-ID")}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Pengadaan baru tahun {data.tahun}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            bukaModal(
              `Total Pengurangan Perangkat (-) — Tahun ${data.tahun}`,
              `Rusak: ${r.rusak} · Hilang: ${r.hilang} · Disposal/Lainnya: ${r.disposal}`,
              allItems.penguranganSemua,
              true,
            )
          }
          disabled={r.totalPengurangan === 0}
          className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-orange-300 hover:shadow disabled:cursor-default disabled:hover:border-slate-200 disabled:hover:shadow-sm cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">
            Total Pengurangan (-)
          </p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-orange-600">
            -{r.totalPengurangan.toLocaleString("id-ID")}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Rusak {r.rusak} · Hilang {r.hilang} · Lainnya {r.disposal}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            bukaModal(
              `Saldo Akhir Perangkat Aktif (Per 31 Des ${data.tahun})`,
              `Total ${r.saldoAkhirAktual} unit aktif per 31 Desember ${data.tahun} (Nett ${fmtSigned(r.nettPerubahan)})`,
              allItems.saldoAkhir,
              true,
            )
          }
          disabled={r.saldoAkhirAktual === 0}
          className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-emerald-300 hover:shadow disabled:cursor-default disabled:hover:border-slate-200 disabled:hover:shadow-sm cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">
            Saldo Akhir (31 Des {data.tahun})
          </p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <p className="text-2xl font-bold tabular-nums text-emerald-700">
              {r.saldoAkhirAktual.toLocaleString("id-ID")}
            </p>
            <span
              className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                r.nettPerubahan > 0
                  ? "bg-emerald-50 text-emerald-700"
                  : r.nettPerubahan < 0
                    ? "bg-rose-50 text-rose-700"
                    : "bg-slate-100 text-slate-600"
              }`}
            >
              {r.nettPerubahan > 0 ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : r.nettPerubahan < 0 ? (
                <ArrowDownRight className="h-3 w-3" />
              ) : null}
              {fmtSigned(r.nettPerubahan)}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Seharusnya: {r.saldoAkhirSeharusnya.toLocaleString("id-ID")} unit
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            bukaModal(
              `Rincian Selisih Rekonsiliasi — Tahun ${data.tahun}`,
              `Selisih ${fmtSigned(r.selisih)} (Aktual ${r.saldoAkhirAktual} vs Seharusnya ${r.saldoAkhirSeharusnya})`,
              allItems.selisih,
              true,
              true,
            )
          }
          disabled={!adaSelisih || allItems.selisih.length === 0}
          className={`rounded-2xl border p-4 text-left shadow-sm transition ${
            adaSelisih
              ? "border-red-300 bg-red-50/80 hover:bg-red-50 hover:shadow cursor-pointer"
              : "border-emerald-200 bg-emerald-50/60 cursor-default"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <p
              className={`text-xs font-medium ${
                adaSelisih ? "text-red-700" : "text-emerald-700"
              }`}
            >
              Status Selisih
            </p>
            {adaSelisih ? (
              <AlertTriangle className="h-4 w-4 text-red-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            )}
          </div>
          <p
            className={`mt-1.5 text-2xl font-bold tabular-nums ${
              adaSelisih ? "text-red-700" : "text-emerald-700"
            }`}
          >
            {adaSelisih ? fmtSigned(r.selisih) : "0"}
          </p>
          <p
            className={`mt-1 text-[11px] font-medium ${
              adaSelisih ? "text-red-600" : "text-emerald-600"
            }`}
          >
            {adaSelisih
              ? "Selisih terdeteksi · Klik untuk detail"
              : "Balance · Sesuai kalkulasi"}
          </p>
        </button>
      </div>

      {/* Tabel Rekonsiliasi per Kategori */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">
              Rincian Rekonsiliasi per Kategori Perangkat
            </h3>
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-400">
              <MousePointerClick className="h-3.5 w-3.5" />
              Klik angka pada sel untuk melihat daftar detail perangkat
            </p>
          </div>
          {loading && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Memuat...
            </span>
          )}
        </div>

        {data.perKategori.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-400">
            Belum ada data perangkat yang tercatat sampai 31 Desember{" "}
            {data.tahun}.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold text-slate-600">
                <tr className="divide-x divide-slate-200/70">
                  <th className="px-4 py-3 text-left whitespace-nowrap">
                    Kategori
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">
                    <div>Saldo Awal</div>
                    <div className="text-[10px] font-normal text-slate-400">
                      31 Des {data.tahunSebelumnya}
                    </div>
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap text-blue-700">
                    <div>Pembelian (+)</div>
                    <div className="text-[10px] font-normal text-slate-400">
                      Tahun {data.tahun}
                    </div>
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap text-orange-700">
                    Rusak (-)
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap text-rose-700">
                    Hilang (-)
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap text-purple-700">
                    <div>Disposal / Lainnya (-)</div>
                    <div className="text-[10px] font-normal text-slate-400">
                      Hibah &amp; Tdk Dipakai
                    </div>
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap text-slate-500">
                    <div>Seharusnya</div>
                    <div className="text-[10px] font-normal text-slate-400">
                      Kalkulasi
                    </div>
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap text-emerald-700">
                    <div>Saldo Akhir</div>
                    <div className="text-[10px] font-normal text-slate-400">
                      31 Des {data.tahun}
                    </div>
                  </th>
                  <th className="px-3 py-3 text-center whitespace-nowrap">
                    Selisih
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.perKategori.map((row) => {
                  const rowSelisih = row.selisih !== 0;
                  return (
                    <tr
                      key={`${row.typeId ?? "none"}-${row.kategori}`}
                      className={`divide-x divide-slate-100 transition hover:bg-slate-50/80 ${
                        rowSelisih ? "bg-red-50/30" : ""
                      }`}
                    >
                      <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">
                        {row.kategori}
                      </td>

                      <td className="px-3 py-3 text-right tabular-nums">
                        <DrilldownCellButton
                          value={row.saldoAwal}
                          text={row.saldoAwal.toLocaleString("id-ID")}
                          colorClass="text-slate-700 hover:bg-slate-100"
                          onClick={() =>
                            bukaModal(
                              `Saldo Awal — ${row.kategori}`,
                              `${row.saldoAwal} unit aktif per 31 Desember ${data.tahunSebelumnya}`,
                              row.items.saldoAwal,
                              false,
                            )
                          }
                        />
                      </td>

                      <td className="px-3 py-3 text-right tabular-nums">
                        <DrilldownCellButton
                          value={row.pembelian}
                          text={
                            row.pembelian > 0
                              ? `+${row.pembelian.toLocaleString("id-ID")}`
                              : "0"
                          }
                          colorClass="font-semibold text-blue-600 hover:bg-blue-50"
                          onClick={() =>
                            bukaModal(
                              `Pembelian Baru (+) — ${row.kategori}`,
                              `${row.pembelian} unit masuk selama tahun ${data.tahun}`,
                              row.items.pembelian,
                              false,
                            )
                          }
                        />
                      </td>

                      <td className="px-3 py-3 text-right tabular-nums">
                        <DrilldownCellButton
                          value={row.rusak}
                          text={
                            row.rusak > 0
                              ? `-${row.rusak.toLocaleString("id-ID")}`
                              : "0"
                          }
                          colorClass="font-semibold text-orange-600 hover:bg-orange-50"
                          onClick={() =>
                            bukaModal(
                              `Perangkat Rusak (-) — ${row.kategori}`,
                              `${row.rusak} unit berstatus Rusak pada tahun ${data.tahun}`,
                              row.items.rusak,
                              false,
                            )
                          }
                        />
                      </td>

                      <td className="px-3 py-3 text-right tabular-nums">
                        <DrilldownCellButton
                          value={row.hilang}
                          text={
                            row.hilang > 0
                              ? `-${row.hilang.toLocaleString("id-ID")}`
                              : "0"
                          }
                          colorClass="font-semibold text-rose-600 hover:bg-rose-50"
                          onClick={() =>
                            bukaModal(
                              `Perangkat Hilang (-) — ${row.kategori}`,
                              `${row.hilang} unit berstatus Hilang pada tahun ${data.tahun}`,
                              row.items.hilang,
                              false,
                            )
                          }
                        />
                      </td>

                      <td className="px-3 py-3 text-right tabular-nums">
                        <DrilldownCellButton
                          value={row.disposal}
                          text={
                            row.disposal > 0
                              ? `-${row.disposal.toLocaleString("id-ID")}`
                              : "0"
                          }
                          colorClass="font-semibold text-purple-600 hover:bg-purple-50"
                          onClick={() =>
                            bukaModal(
                              `Disposal / Lainnya (-) — ${row.kategori}`,
                              `${row.disposal} unit (Dihibahkan / Tidak dipakai / Non-Aktif) pada tahun ${data.tahun}`,
                              row.items.disposal,
                              false,
                            )
                          }
                        />
                      </td>

                      <td className="px-3 py-3 text-right font-medium tabular-nums text-slate-500">
                        {row.saldoAkhirSeharusnya.toLocaleString("id-ID")}
                      </td>

                      <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <DrilldownCellButton
                            value={row.saldoAkhirAktual}
                            text={row.saldoAkhirAktual.toLocaleString("id-ID")}
                            colorClass="font-bold text-emerald-700 hover:bg-emerald-50"
                            onClick={() =>
                              bukaModal(
                                `Saldo Akhir Aktif — ${row.kategori}`,
                                `${row.saldoAkhirAktual} unit aktif per 31 Desember ${data.tahun} (Nett ${fmtSigned(row.nettPerubahan)})`,
                                row.items.saldoAkhir,
                                false,
                              )
                            }
                          />
                          {row.nettPerubahan !== 0 && (
                            <span
                              className={`text-[11px] font-medium ${
                                row.nettPerubahan > 0
                                  ? "text-emerald-600"
                                  : "text-rose-500"
                              }`}
                            >
                              ({fmtSigned(row.nettPerubahan)})
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3 text-center tabular-nums">
                        {rowSelisih ? (
                          <button
                            type="button"
                            onClick={() =>
                              bukaModal(
                                `Selisih Rekonsiliasi — ${row.kategori}`,
                                `Aktual ${row.saldoAkhirAktual} vs Seharusnya ${row.saldoAkhirSeharusnya} (Selisih ${fmtSigned(row.selisih)})`,
                                row.items.selisih,
                                false,
                                true,
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700 ring-1 ring-inset ring-red-300 transition hover:bg-red-200 cursor-pointer"
                          >
                            <AlertTriangle className="h-3 w-3" />
                            {fmtSigned(row.selisih)}
                          </button>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            0
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-800">
                <tr className="divide-x divide-slate-200/70">
                  <td className="px-4 py-3 text-left">TOTAL</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    <DrilldownCellButton
                      value={r.saldoAwal}
                      text={r.saldoAwal.toLocaleString("id-ID")}
                      colorClass="font-bold text-slate-800 hover:bg-slate-200/70"
                      onClick={() =>
                        bukaModal(
                          `Total Saldo Awal (31 Des ${data.tahunSebelumnya})`,
                          `${r.saldoAwal} unit aktif di semua kategori`,
                          allItems.saldoAwal,
                          true,
                        )
                      }
                    />
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    <DrilldownCellButton
                      value={r.pembelian}
                      text={
                        r.pembelian > 0
                          ? `+${r.pembelian.toLocaleString("id-ID")}`
                          : "0"
                      }
                      colorClass="font-bold text-blue-700 hover:bg-blue-100/70"
                      onClick={() =>
                        bukaModal(
                          `Total Pembelian Baru (+) — Tahun ${data.tahun}`,
                          `${r.pembelian} unit baru di semua kategori`,
                          allItems.pembelian,
                          true,
                        )
                      }
                    />
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    <DrilldownCellButton
                      value={r.rusak}
                      text={
                        r.rusak > 0
                          ? `-${r.rusak.toLocaleString("id-ID")}`
                          : "0"
                      }
                      colorClass="font-bold text-orange-700 hover:bg-orange-100/70"
                      onClick={() =>
                        bukaModal(
                          `Total Perangkat Rusak (-) — Tahun ${data.tahun}`,
                          `${r.rusak} unit berstatus Rusak`,
                          allItems.rusak,
                          true,
                        )
                      }
                    />
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    <DrilldownCellButton
                      value={r.hilang}
                      text={
                        r.hilang > 0
                          ? `-${r.hilang.toLocaleString("id-ID")}`
                          : "0"
                      }
                      colorClass="font-bold text-rose-700 hover:bg-rose-100/70"
                      onClick={() =>
                        bukaModal(
                          `Total Perangkat Hilang (-) — Tahun ${data.tahun}`,
                          `${r.hilang} unit berstatus Hilang`,
                          allItems.hilang,
                          true,
                        )
                      }
                    />
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    <DrilldownCellButton
                      value={r.disposal}
                      text={
                        r.disposal > 0
                          ? `-${r.disposal.toLocaleString("id-ID")}`
                          : "0"
                      }
                      colorClass="font-bold text-purple-700 hover:bg-purple-100/70"
                      onClick={() =>
                        bukaModal(
                          `Total Disposal / Lainnya (-) — Tahun ${data.tahun}`,
                          `${r.disposal} unit (Dihibahkan / Tidak dipakai / Non-Aktif)`,
                          allItems.disposal,
                          true,
                        )
                      }
                    />
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-slate-600">
                    {r.saldoAkhirSeharusnya.toLocaleString("id-ID")}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <DrilldownCellButton
                        value={r.saldoAkhirAktual}
                        text={r.saldoAkhirAktual.toLocaleString("id-ID")}
                        colorClass="font-bold text-emerald-700 hover:bg-emerald-100/70"
                        onClick={() =>
                          bukaModal(
                            `Total Saldo Akhir Aktif (31 Des ${data.tahun})`,
                            `${r.saldoAkhirAktual} unit aktif di semua kategori (Nett ${fmtSigned(r.nettPerubahan)})`,
                            allItems.saldoAkhir,
                            true,
                          )
                        }
                      />
                      {r.nettPerubahan !== 0 && (
                        <span
                          className={`text-[11px] font-semibold ${
                            r.nettPerubahan > 0
                              ? "text-emerald-600"
                              : "text-rose-600"
                          }`}
                        >
                          ({fmtSigned(r.nettPerubahan)})
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums">
                    {adaSelisih ? (
                      <button
                        type="button"
                        onClick={() =>
                          bukaModal(
                            `Total Selisih Rekonsiliasi — Tahun ${data.tahun}`,
                            `Aktual ${r.saldoAkhirAktual} vs Seharusnya ${r.saldoAkhirSeharusnya} (Selisih ${fmtSigned(r.selisih)})`,
                            allItems.selisih,
                            true,
                            true,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white transition hover:bg-red-700 cursor-pointer"
                      >
                        <AlertTriangle className="h-3 w-3" />
                        {fmtSigned(r.selisih)}
                      </button>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                        0
                      </span>
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Modal Drill-Down Daftar Perangkat */}
      {modalState && (
        <RekonsiliasiDetailModal
          state={modalState}
          onClose={() => setModalState(null)}
          onDeviceSaved={handleDeviceSaved}
        />
      )}
    </div>
  );
}

function DrilldownCellButton({
  value,
  text,
  colorClass,
  onClick,
}: {
  value: number;
  text: string;
  colorClass: string;
  onClick: () => void;
}) {
  if (value === 0) {
    return <span className="text-slate-300">0</span>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md px-2 py-0.5 underline decoration-dotted underline-offset-2 transition cursor-pointer ${colorClass}`}
    >
      {text}
    </button>
  );
}

function RekonsiliasiDetailModal({
  state,
  onClose,
  onDeviceSaved,
}: {
  state: DrilldownModalState;
  onClose: () => void;
  onDeviceSaved: () => void;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.items;
    return state.items.filter((item) => {
      const hay = [
        item.nama,
        item.kodeInventaris,
        item.serialNumber,
        item.merk,
        item.tipe,
        item.kategori,
        item.perusahaan,
        item.cabang,
        item.pengguna,
        item.statusPadaPeriode,
        item.statusSekarang,
        item.catatanStatus,
        item.alasanSelisih,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [state.items, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize],
  );

  const tanpaTglBeliInModal = useMemo(
    () => state.items.filter((i) => i.tanpaTglBeli).length,
    [state.items],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-800">
                {state.title}
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  state.isDiscrepancy
                    ? "bg-red-100 text-red-700"
                    : "bg-indigo-100 text-indigo-700"
                }`}
              >
                {state.items.length} perangkat
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">{state.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body Modal */}
        <div className="flex-1 overflow-y-auto p-5">
          {tanpaTglBeliInModal > 0 && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>{tanpaTglBeliInModal} perangkat</strong> dalam daftar
                ini belum memiliki <strong>Tanggal Beli</strong> sehingga
                menggunakan fallback <code>createdAt</code> (ditandai badge
                kuning). Klik nama perangkat untuk melengkapi tanggal beli.
              </span>
            </div>
          )}

          <div className="relative mb-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama perangkat, kode inventaris, S/N, perusahaan, cabang, pengguna, status..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-xs outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              Tidak ada perangkat yang cocok dengan pencarian.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200/80">
              <table className="w-full min-w-[780px] border-collapse text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                  <tr className="divide-x divide-slate-200/70">
                    <th className="px-3 py-2.5">Perangkat</th>
                    {state.showCategoryColumn && (
                      <th className="px-3 py-2.5">Kategori</th>
                    )}
                    <th className="px-3 py-2.5">Pengguna / Penempatan</th>
                    <th className="px-3 py-2.5 text-center whitespace-nowrap">
                      Tgl Masuk
                    </th>
                    <th className="px-3 py-2.5 text-center whitespace-nowrap">
                      Status
                    </th>
                    <th className="px-3 py-2.5">
                      Tgl Efektif &amp; Keterangan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((item) => (
                    <tr
                      key={item.id}
                      className="divide-x divide-slate-100 hover:bg-slate-50/80"
                    >
                      <td className="px-3 py-2.5">
                        <DeviceReportLink
                          deviceId={item.id}
                          nama={item.nama}
                          kodeInventaris={item.kodeInventaris}
                          onSaved={onDeviceSaved}
                        />
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {[item.kodeInventaris, item.serialNumber]
                            .filter(Boolean)
                            .join(" · ") || "-"}
                        </div>
                      </td>

                      {state.showCategoryColumn && (
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                          {item.kategori}
                        </td>
                      )}

                      <td className="px-3 py-2.5">
                        {item.pengguna !== "-" ? (
                          <p className="font-bold text-slate-800">
                            👤 {item.pengguna}
                          </p>
                        ) : (
                          <p className="italic text-slate-400">
                            Belum ada pengguna
                          </p>
                        )}
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          {item.perusahaan}
                        </p>
                        {item.cabang !== "-" && (
                          <p className="text-[11px] text-slate-400">
                            {item.cabang}
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-2.5 text-center tabular-nums whitespace-nowrap">
                        <div className="font-medium text-slate-700">
                          {fmtTanggalKey(item.tglMasuk)}
                        </div>
                        {item.tanpaTglBeli && (
                          <span
                            title="Tanggal beli kosong; menggunakan fallback tanggal input sistem (createdAt)"
                            className="mt-1 inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800"
                          >
                            <AlertTriangle className="h-2.5 w-2.5" />
                            Fallback createdAt
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-2.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClass(item.statusPadaPeriode)}`}
                        >
                          {item.statusPadaPeriode}
                        </span>
                        {item.statusSekarang !== item.statusPadaPeriode && (
                          <div className="mt-0.5 text-[10px] text-slate-400">
                            Kini: {item.statusSekarang}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-2.5 text-slate-600">
                        <div className="font-medium tabular-nums text-slate-700">
                          {fmtTanggalKey(item.tglEfektifStatus)}
                        </div>
                        {item.alasanSelisih ? (
                          <p className="mt-0.5 font-medium text-red-600">
                            {item.alasanSelisih}
                          </p>
                        ) : item.catatanStatus ? (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {item.catatanStatus}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-[11px] text-slate-300">-</p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {filtered.length > 0 && (
            <TablePagination
              currentPage={safePage}
              pageSize={pageSize}
              totalItems={filtered.length}
              unitLabel="perangkat"
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
