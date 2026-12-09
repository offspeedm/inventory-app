// src/components/badge-garansi.tsx
"use client";

import {
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  ShieldOff,
  ShieldQuestion,
} from "lucide-react";
import {
  evaluasiGaransi,
  formatTanggalGaransiId,
  type DataGaransiInput,
  type StatusGaransiKode,
} from "@/lib/garansi";

function IconGaransi({
  kode,
  className,
}: {
  kode: StatusGaransiKode;
  className?: string;
}) {
  switch (kode) {
    case "aktif":
      return <ShieldCheck className={className} />;
    case "segera_habis":
      return <ShieldAlert className={className} />;
    case "expired":
      return <ShieldX className={className} />;
    case "tidak_bergaransi":
      return <ShieldOff className={className} />;
    default:
      return <ShieldQuestion className={className} />;
  }
}

export function BadgeGaransi({
  device,
  ambangHari,
  compact = false,
  className = "",
}: {
  device: DataGaransiInput;
  ambangHari?: number;
  compact?: boolean;
  className?: string;
}) {
  const info = evaluasiGaransi(device, { ambangHari });

  const tooltipLines: string[] = [`Garansi: ${info.label}`];
  if (info.tglBerakhirAcuan) {
    tooltipLines.push(
      `Berakhir: ${formatTanggalGaransiId(info.tglBerakhirAcuan)}`,
    );
  }
  if (device.jenisGaransi) {
    tooltipLines.push(`Jenis: ${device.jenisGaransi}`);
  }
  if (device.vendorGaransi) {
    tooltipLines.push(`Vendor: ${device.vendorGaransi}`);
  }

  return (
    <span
      title={tooltipLines.join(" · ")}
      className={
        "inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap " +
        (compact ? "px-2 py-0.5 text-[11px] " : "px-2.5 py-0.5 text-xs ") +
        info.badgeClass +
        (className ? ` ${className}` : "")
      }
    >
      <IconGaransi
        kode={info.kode}
        className={compact ? "h-3 w-3 shrink-0" : "h-3.5 w-3.5 shrink-0"}
      />
      <span>{info.label}</span>
    </span>
  );
}
