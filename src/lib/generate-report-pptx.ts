// src/lib/generate-report-pptx.ts
// Generator file PowerPoint (.pptx) 16:9 widescreen berbasis PptxGenJS.

import fs from "node:fs";
import path from "node:path";
import PptxGenJS from "pptxgenjs";
import {
  PRESENTATION_THEMES,
  formatRataDurasi,
  formatRupiah,
  formatRupiahRingkas,
  formatYoYLabel,
  type Breakdown,
  type PresentationConfig,
  type PresentationMetrics,
  type PresentationTheme,
  type SlideId,
} from "./report-presentation";

const SLIDE_W = 13.333;
const SLIDE_H = 7.5;
const FONT_MAIN = "Calibri";

function loadPradawaLogoDataUri(): string | null {
  try {
    const logoPath = path.join(process.cwd(), "public", "logo-pradawa.png");
    if (!fs.existsSync(logoPath)) return null;
    const buf = fs.readFileSync(logoPath);
    return `image/png;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1).trimEnd() + "…";
}

function createContentSlide(
  pptx: PptxGenJS,
  theme: PresentationTheme,
  config: PresentationConfig,
  metrics: PresentationMetrics,
  sectionLabel: string,
  title: string,
  slideNum: number,
  totalSlides: number,
  hasLogo: boolean,
): PptxGenJS.Slide {
  const slide = pptx.addSlide({ masterName: "PRADAWA_CONTENT" });

  // Section badge label
  slide.addText(sectionLabel.toUpperCase(), {
    x: 0.55,
    y: 0.22,
    w: 7.5,
    h: 0.24,
    fontFace: FONT_MAIN,
    fontSize: 9,
    bold: true,
    color: theme.accent,
    margin: 0,
  });

  // Slide Title
  slide.addText(title, {
    x: 0.55,
    y: 0.44,
    w: 8.6,
    h: 0.48,
    fontFace: FONT_MAIN,
    fontSize: 20,
    bold: true,
    color: theme.primary,
    margin: 0,
  });

  // Right metadata (Periode & Lokasi)
  slide.addText(
    [
      {
        text: metrics.periodeLabel + "\n",
        options: { bold: true, color: theme.textDark, fontSize: 9.5 },
      },
      {
        text: truncateText(metrics.labelLokasi, 42),
        options: { color: theme.textMuted, fontSize: 8.5 },
      },
    ],
    {
      x: 9.15,
      y: 0.28,
      w: 3.63,
      h: 0.62,
      fontFace: FONT_MAIN,
      align: "right",
      valign: "middle",
      margin: 0,
    },
  );

  slide.addText(
    `Pradawa Grup  ·  ${truncateText(config.judul, 52)}  ·  ${metrics.periodeLabel}`,
    {
      x: hasLogo ? 0.88 : 0.55,
      y: 7.06,
      w: 9.8,
      h: 0.24,
      fontFace: FONT_MAIN,
      fontSize: 8.5,
      color: theme.textMuted,
      margin: 0,
    },
  );

  slide.addText(`${slideNum} / ${totalSlides}`, {
    x: 11.4,
    y: 7.06,
    w: 1.38,
    h: 0.24,
    fontFace: FONT_MAIN,
    fontSize: 8.5,
    bold: true,
    color: theme.primary,
    align: "right",
    margin: 0,
  });

  return slide;
}

function addKpiCard(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  theme: PresentationTheme,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    label: string;
    value: string;
    subtext?: string;
    subColor?: string;
    stripeColor: string;
  },
) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x: opts.x,
    y: opts.y,
    w: opts.w,
    h: opts.h,
    rectRadius: 0.08,
    fill: { color: theme.cardBg },
    line: { color: theme.border, width: 0.75 },
  });

  slide.addShape(pptx.ShapeType.rect, {
    x: opts.x + 0.08,
    y: opts.y + 0.01,
    w: opts.w - 0.16,
    h: 0.055,
    fill: { color: opts.stripeColor },
    line: { type: "none" },
  });

  slide.addText(opts.label, {
    x: opts.x + 0.16,
    y: opts.y + 0.14,
    w: opts.w - 0.32,
    h: 0.26,
    fontFace: FONT_MAIN,
    fontSize: 9.5,
    bold: true,
    color: theme.textMuted,
    margin: 0,
  });

  const valueSize = opts.value.length > 13 ? 16 : 21;
  slide.addText(opts.value, {
    x: opts.x + 0.16,
    y: opts.y + 0.42,
    w: opts.w - 0.32,
    h: 0.44,
    fontFace: FONT_MAIN,
    fontSize: valueSize,
    bold: true,
    color: theme.textDark,
    margin: 0,
  });

  if (opts.subtext) {
    slide.addText(opts.subtext, {
      x: opts.x + 0.16,
      y: opts.y + opts.h - 0.32,
      w: opts.w - 0.32,
      h: 0.24,
      fontFace: FONT_MAIN,
      fontSize: 8.5,
      color: opts.subColor ?? theme.textMuted,
      margin: 0,
    });
  }
}

function yoyToneColor(
  tone: "up" | "down" | "flat" | "none",
  theme: PresentationTheme,
  invertGood = false,
): string {
  if (tone === "up") return invertGood ? theme.danger : theme.success;
  if (tone === "down") return invertGood ? theme.success : theme.danger;
  return theme.textMuted;
}

function addCoverSlide(
  pptx: PptxGenJS,
  theme: PresentationTheme,
  config: PresentationConfig,
  metrics: PresentationMetrics,
  logoData: string | null,
) {
  const slide = pptx.addSlide();
  slide.background = { color: theme.primary };

  // Right accent panel
  slide.addShape(pptx.ShapeType.rect, {
    x: 8.95,
    y: 0,
    w: SLIDE_W - 8.95,
    h: SLIDE_H,
    fill: { color: theme.secondary },
    line: { type: "none" },
  });

  // Gold/Accent vertical divider
  slide.addShape(pptx.ShapeType.rect, {
    x: 8.87,
    y: 0,
    w: 0.08,
    h: SLIDE_H,
    fill: { color: theme.accent },
    line: { type: "none" },
  });

  // Logo badge
  if (logoData) {
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.75,
      y: 0.75,
      w: 0.95,
      h: 0.95,
      rectRadius: 0.14,
      fill: { color: "FFFFFF" },
      line: { type: "none" },
    });
    slide.addImage({
      data: logoData,
      x: 0.85,
      y: 0.85,
      w: 0.75,
      h: 0.75,
    });
  }

  slide.addText("PRADAWA GRUP", {
    x: logoData ? 1.88 : 0.75,
    y: 0.92,
    w: 5.5,
    h: 0.3,
    fontFace: FONT_MAIN,
    fontSize: 12,
    bold: true,
    color: theme.accent,
    charSpacing: 3,
    margin: 0,
  });

  slide.addText("IT INVENTORY & SUPPORT REPORT", {
    x: logoData ? 1.88 : 0.75,
    y: 1.24,
    w: 5.5,
    h: 0.25,
    fontFace: FONT_MAIN,
    fontSize: 9.5,
    color: "CBD5E1",
    margin: 0,
  });

  // Main title
  slide.addText(config.judul || "Laporan Inventaris & IT Support", {
    x: 0.75,
    y: 2.15,
    w: 7.75,
    h: 1.45,
    fontFace: FONT_MAIN,
    fontSize: 32,
    bold: true,
    color: "FFFFFF",
    valign: "top",
    margin: 0,
  });

  // Subtitle
  slide.addText(
    config.subjudul || `Ringkasan Performa Perangkat IT & Troubleshooting`,
    {
      x: 0.75,
      y: 3.65,
      w: 7.6,
      h: 0.7,
      fontFace: FONT_MAIN,
      fontSize: 13.5,
      color: "CBD5E1",
      margin: 0,
    },
  );

  // Gold horizontal bar
  slide.addShape(pptx.ShapeType.rect, {
    x: 0.75,
    y: 4.52,
    w: 2.0,
    h: 0.06,
    fill: { color: theme.accent },
    line: { type: "none" },
  });

  // Metadata list
  const metaRows = [
    ["PERIODE", metrics.periodeLabel],
    ["CAKUPAN", metrics.labelLokasi],
    ["PENYAJI", config.penyaji || "Tim IT — Pradawa Grup"],
    ["TANGGAL", metrics.tanggalBuat],
  ];

  metaRows.forEach(([k, v], idx) => {
    const y = 4.88 + idx * 0.48;
    slide.addText(k, {
      x: 0.75,
      y,
      w: 1.5,
      h: 0.34,
      fontFace: FONT_MAIN,
      fontSize: 9,
      bold: true,
      color: theme.accent,
      margin: 0,
    });
    slide.addText(truncateText(v, 58), {
      x: 2.25,
      y,
      w: 6.2,
      h: 0.34,
      fontFace: FONT_MAIN,
      fontSize: 11,
      color: "F1F5F9",
      margin: 0,
    });
  });

  // Right panel quick highlights
  slide.addText("SEKILAS DATA PERIODE INI", {
    x: 9.35,
    y: 0.9,
    w: 3.55,
    h: 0.3,
    fontFace: FONT_MAIN,
    fontSize: 10,
    bold: true,
    color: theme.accent,
    charSpacing: 1.5,
    margin: 0,
  });

  const rek = metrics.rekonsiliasi;
  const nettStr =
    rek.ringkasan.nettPerubahan > 0
      ? `+${rek.ringkasan.nettPerubahan}`
      : String(rek.ringkasan.nettPerubahan);

  const rightCards = [
    {
      label: "Total Perangkat Aktif",
      value: `${metrics.usia.totalAktif.toLocaleString("id-ID")} unit`,
      sub: `Nett ${nettStr} vs ${rek.tahunSebelumnya} · usia ${metrics.usia.rataRataUsiaTahun.toFixed(1)} thn`,
    },
    {
      label: "Pengadaan Perangkat Baru",
      value: `${metrics.devices.ringkasan.totalPerangkatBaru.toLocaleString("id-ID")} unit`,
      sub: `Nilai ${formatRupiahRingkas(metrics.devices.ringkasan.totalNilaiPembelian)}`,
    },
    {
      label: "Tiket Troubleshooting",
      value: `${metrics.tiket.ringkasan.totalTiket.toLocaleString("id-ID")} tiket`,
      sub: `${metrics.tiket.tingkatPenyelesaian}% selesai · ${metrics.tiket.ringkasan.totalKritis} kritis`,
    },
  ];

  rightCards.forEach((c, idx) => {
    const y = 1.48 + idx * 1.8;
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 9.35,
      y,
      w: 3.55,
      h: 1.52,
      rectRadius: 0.1,
      fill: { color: theme.primary },
      line: { color: theme.accent, width: 0.8, transparency: 55 },
    });
    slide.addText(c.label, {
      x: 9.58,
      y: y + 0.2,
      w: 3.1,
      h: 0.28,
      fontFace: FONT_MAIN,
      fontSize: 10,
      color: "CBD5E1",
      margin: 0,
    });
    slide.addText(c.value, {
      x: 9.58,
      y: y + 0.52,
      w: 3.1,
      h: 0.48,
      fontFace: FONT_MAIN,
      fontSize: 23,
      bold: true,
      color: "FFFFFF",
      margin: 0,
    });
    slide.addText(c.sub, {
      x: 9.58,
      y: y + 1.06,
      w: 3.1,
      h: 0.26,
      fontFace: FONT_MAIN,
      fontSize: 9.5,
      color: theme.accent,
      margin: 0,
    });
  });
}

function addRingkasanSlide(
  pptx: PptxGenJS,
  theme: PresentationTheme,
  config: PresentationConfig,
  metrics: PresentationMetrics,
  slideNum: number,
  totalSlides: number,
  hasLogo: boolean,
) {
  const slide = createContentSlide(
    pptx,
    theme,
    config,
    metrics,
    "Ringkasan Eksekutif",
    "Ikhtisar Inventaris IT & Layanan Support",
    slideNum,
    totalSlides,
    hasLogo,
  );

  const d = metrics.devices.ringkasan;
  const dPrev = metrics.devices.ringkasanSebelumnya;
  const t = metrics.tiket.ringkasan;
  const tPrev = metrics.tiket.ringkasanSebelumnya;

  const devYoy = formatYoYLabel(
    d.totalPerangkatBaru,
    dPrev?.totalPerangkatBaru,
    metrics.bandingkan,
  );
  const valYoy = formatYoYLabel(
    d.totalNilaiPembelian,
    dPrev?.totalNilaiPembelian,
    metrics.bandingkan,
  );
  const tktYoy = formatYoYLabel(
    t.totalTiket,
    tPrev?.totalTiket,
    metrics.bandingkan,
  );
  const krtYoy = formatYoYLabel(
    t.totalKritis,
    tPrev?.totalKritis,
    metrics.bandingkan,
  );

  const cardW = 2.91;
  const gap = 0.2;

  // Row 1: Devices KPIs
  const row1 = [
    {
      label: "Perangkat Baru",
      value: d.totalPerangkatBaru.toLocaleString("id-ID"),
      subtext: devYoy.text || "Periode berjalan",
      subColor: yoyToneColor(devYoy.tone, theme),
      stripeColor: theme.primary,
    },
    {
      label: "Nilai Pembelian",
      value: formatRupiahRingkas(d.totalNilaiPembelian),
      subtext: valYoy.text || formatRupiah(d.totalNilaiPembelian),
      subColor: yoyToneColor(valYoy.tone, theme),
      stripeColor: theme.accent,
    },
    {
      label: "Total Aset Aktif",
      value: metrics.usia.totalAktif.toLocaleString("id-ID"),
      subtext: `${metrics.usia.diAtas5Tahun} unit > 5 thn · Selisih rek: ${metrics.rekonsiliasi.ringkasan.selisih === 0 ? "0" : metrics.rekonsiliasi.ringkasan.selisih > 0 ? `+${metrics.rekonsiliasi.ringkasan.selisih}` : metrics.rekonsiliasi.ringkasan.selisih}`,
      subColor:
        metrics.rekonsiliasi.ringkasan.selisih !== 0 ||
        metrics.usia.diAtas5Tahun > 0
          ? theme.danger
          : theme.textMuted,
      stripeColor: "2563EB",
    },
    {
      label: `Pengurangan Aset (${metrics.rekonsiliasi.tahun})`,
      value:
        metrics.rekonsiliasi.ringkasan.totalPengurangan > 0
          ? `-${metrics.rekonsiliasi.ringkasan.totalPengurangan.toLocaleString("id-ID")}`
          : "0",
      subtext: `Rusak ${metrics.rekonsiliasi.ringkasan.rusak} · Hilang ${metrics.rekonsiliasi.ringkasan.hilang} · Lainnya ${metrics.rekonsiliasi.ringkasan.disposal}`,
      subColor:
        metrics.rekonsiliasi.ringkasan.totalPengurangan > 0
          ? "EA580C"
          : theme.success,
      stripeColor:
        metrics.rekonsiliasi.ringkasan.totalPengurangan > 0
          ? "EA580C"
          : theme.success,
    },
  ];

  row1.forEach((c, idx) => {
    addKpiCard(pptx, slide, theme, {
      x: 0.55 + idx * (cardW + gap),
      y: 1.2,
      w: cardW,
      h: 1.38,
      ...c,
    });
  });

  // Row 2: Troubleshooting KPIs
  const row2 = [
    {
      label: "Total Tiket Support",
      value: t.totalTiket.toLocaleString("id-ID"),
      subtext: tktYoy.text || "Periode berjalan",
      subColor: yoyToneColor(tktYoy.tone, theme, true),
      stripeColor: "E11D48",
    },
    {
      label: "Tingkat Penyelesaian",
      value: `${metrics.tiket.tingkatPenyelesaian}%`,
      subtext:
        t.rataRataDurasiHari !== null
          ? `${t.totalSelesai}/${t.totalTiket} selesai · rata-rata ${formatRataDurasi(t.rataRataDurasiHari)}`
          : `${t.totalSelesai} dari ${t.totalTiket} tiket selesai`,
      subColor: theme.success,
      stripeColor: theme.success,
    },
    {
      label: "Tiket Masih Aktif",
      value: t.totalAktif.toLocaleString("id-ID"),
      subtext: "Status Baru / Diproses",
      subColor: t.totalAktif > 0 ? "D97706" : theme.success,
      stripeColor: "F59E0B",
    },
    {
      label: "Tiket Kritis",
      value: t.totalKritis.toLocaleString("id-ID"),
      subtext: krtYoy.text || "Dampak: Pekerjaan berhenti",
      subColor: yoyToneColor(krtYoy.tone, theme, true),
      stripeColor: theme.danger,
    },
  ];

  row2.forEach((c, idx) => {
    addKpiCard(pptx, slide, theme, {
      x: 0.55 + idx * (cardW + gap),
      y: 2.76,
      w: cardW,
      h: 1.38,
      ...c,
    });
  });

  // Row 3: Auto Insights Panel
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.55,
    y: 4.34,
    w: 12.23,
    h: 2.42,
    rectRadius: 0.08,
    fill: { color: theme.cardBg },
    line: { color: theme.border, width: 0.75 },
  });

  slide.addShape(pptx.ShapeType.rect, {
    x: 0.55,
    y: 4.34,
    w: 0.1,
    h: 2.42,
    fill: { color: theme.accent },
    line: { type: "none" },
  });

  slide.addText("SOROTAN UTAMA PERIODE INI", {
    x: 0.85,
    y: 4.48,
    w: 11.6,
    h: 0.28,
    fontFace: FONT_MAIN,
    fontSize: 10,
    bold: true,
    color: theme.primary,
    margin: 0,
  });

  const insightLines = metrics.autoInsights.slice(0, 4).map((line) => ({
    text: line,
    options: {
      bullet: { code: "25AA" },
      color: theme.textDark,
      fontSize: 10.5,
      paraSpaceAfter: 6,
    },
  }));

  slide.addText(insightLines, {
    x: 0.85,
    y: 4.82,
    w: 11.7,
    h: 1.82,
    fontFace: FONT_MAIN,
    valign: "top",
    margin: 0,
  });
}

function addTrenSlide(
  pptx: PptxGenJS,
  theme: PresentationTheme,
  config: PresentationConfig,
  metrics: PresentationMetrics,
  mode: "devices" | "tiket",
  slideNum: number,
  totalSlides: number,
  hasLogo: boolean,
) {
  const isDev = mode === "devices";
  const slide = createContentSlide(
    pptx,
    theme,
    config,
    metrics,
    isDev ? "Analisis Perangkat" : "Analisis Troubleshooting",
    isDev
      ? "Tren Pengadaan Perangkat Baru per Bulan"
      : "Ringkasan & Tren Tiket Troubleshooting per Bulan",
    slideNum,
    totalSlides,
    hasLogo,
  );

  const cardW = 2.91;
  const gap = 0.2;

  if (isDev) {
    const r = metrics.devices.ringkasan;
    const prev = metrics.devices.ringkasanSebelumnya;
    const yoyTotal = formatYoYLabel(
      r.totalPerangkatBaru,
      prev?.totalPerangkatBaru,
      metrics.bandingkan,
    );
    const yoyVal = formatYoYLabel(
      r.totalNilaiPembelian,
      prev?.totalNilaiPembelian,
      metrics.bandingkan,
    );
    const cards = [
      {
        label: "Total Perangkat Baru",
        value: r.totalPerangkatBaru.toLocaleString("id-ID"),
        subtext: yoyTotal.text || "Periode aktif",
        subColor: yoyToneColor(yoyTotal.tone, theme),
        stripeColor: theme.primary,
      },
      {
        label: "Total Nilai Pembelian",
        value: formatRupiahRingkas(r.totalNilaiPembelian),
        subtext: yoyVal.text || formatRupiah(r.totalNilaiPembelian),
        subColor: yoyToneColor(yoyVal.tone, theme),
        stripeColor: theme.accent,
      },
      {
        label: "Status Aktif",
        value: r.totalAktif.toLocaleString("id-ID"),
        subtext: "Siap / sedang digunakan",
        subColor: theme.success,
        stripeColor: theme.success,
      },
      {
        label: "Bulan Tertinggi",
        value: metrics.devices.puncakBulan
          ? `${metrics.devices.puncakBulan.jumlah} unit`
          : "-",
        subtext: metrics.devices.puncakBulan
          ? `Puncak di ${metrics.devices.puncakBulan.bulan}`
          : "Belum ada pengadaan",
        subColor: theme.textMuted,
        stripeColor: "2563EB",
      },
    ];
    cards.forEach((c, idx) =>
      addKpiCard(pptx, slide, theme, {
        x: 0.55 + idx * (cardW + gap),
        y: 1.18,
        w: cardW,
        h: 1.2,
        ...c,
      }),
    );
  } else {
    const r = metrics.tiket.ringkasan;
    const prev = metrics.tiket.ringkasanSebelumnya;
    const yoyTotal = formatYoYLabel(
      r.totalTiket,
      prev?.totalTiket,
      metrics.bandingkan,
    );
    const cards = [
      {
        label: "Total Tiket",
        value: r.totalTiket.toLocaleString("id-ID"),
        subtext: yoyTotal.text || "Periode aktif",
        subColor: yoyToneColor(yoyTotal.tone, theme, true),
        stripeColor: "E11D48",
      },
      {
        label: "Tiket Selesai",
        value: `${r.totalSelesai} (${metrics.tiket.tingkatPenyelesaian}%)`,
        subtext:
          r.rataRataDurasiHari === 0
            ? `Selesai hari sama (${r.totalSelesaiHariSama} tiket)`
            : r.rataRataDurasiHari !== null
              ? `Rata-rata ${formatRataDurasi(r.rataRataDurasiHari)} · ${r.totalSelesaiHariSama} hari sama`
              : "Tingkat penyelesaian",
        subColor: theme.success,
        stripeColor: theme.success,
      },
      {
        label: "Tiket Aktif / Kritis",
        value: `${r.totalAktif} / ${r.totalKritis}`,
        subtext: "Aktif · Pekerjaan berhenti",
        subColor: r.totalKritis > 0 ? theme.danger : theme.textMuted,
        stripeColor: "F59E0B",
      },
      {
        label: "Bulan Tertinggi",
        value: metrics.tiket.puncakBulan
          ? `${metrics.tiket.puncakBulan.jumlah} tiket`
          : "-",
        subtext: metrics.tiket.puncakBulan
          ? `Puncak di ${metrics.tiket.puncakBulan.bulan}`
          : "Belum ada tiket",
        subColor: theme.textMuted,
        stripeColor: theme.primary,
      },
    ];
    cards.forEach((c, idx) =>
      addKpiCard(pptx, slide, theme, {
        x: 0.55 + idx * (cardW + gap),
        y: 1.18,
        w: cardW,
        h: 1.2,
        ...c,
      }),
    );
  }

  // Chart container card
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.55,
    y: 2.54,
    w: 12.23,
    h: 4.26,
    rectRadius: 0.08,
    fill: { color: theme.cardBg },
    line: { color: theme.border, width: 0.75 },
  });

  const tren = isDev
    ? metrics.devices.trenBulanan
    : metrics.tiket.trenBulanan;

  const hasAnyValue = tren.some(
    (item) => item.periodeIni > 0 || (item.periodeSebelumnya ?? 0) > 0,
  );

  if (tren.length === 0 || !hasAnyValue) {
    slide.addText("Belum ada data transaksi pada rentang periode ini.", {
      x: 0.8,
      y: 4.35,
      w: 11.7,
      h: 0.5,
      fontFace: FONT_MAIN,
      fontSize: 13,
      color: theme.textMuted,
      align: "center",
    });
    return;
  }

  const labels = tren.map((m) => m.bulan);
  const series: PptxGenJS.OptsChartData[] = [
    {
      name: "Periode Ini",
      labels,
      values: tren.map((m) => m.periodeIni),
    },
  ];
  const chartColors = [isDev ? theme.primary : "E11D48"];

  if (metrics.bandingkan) {
    series.push({
      name: "Setahun Lalu",
      labels,
      values: tren.map((m) => m.periodeSebelumnya ?? 0),
    });
    chartColors.push("CBD5E1");
  }

  slide.addChart(pptx.ChartType.bar, series, {
    x: 0.75,
    y: 2.72,
    w: 11.83,
    h: 3.92,
    barDir: "col",
    barGrouping: "clustered",
    chartColors,
    showLegend: metrics.bandingkan,
    legendPos: "t",
    legendFontSize: 9.5,
    showValue: true,
    dataLabelFontSize: 8.5,
    dataLabelColor: theme.textDark,
    catAxisLabelFontSize: 9,
    catAxisLabelColor: theme.textMuted,
    valAxisLabelFontSize: 9,
    valAxisLabelColor: theme.textMuted,
    valGridLine: { color: "E2E8F0", style: "dash", size: 0.5 },
    catGridLine: { style: "none" },
    valAxisLineShow: false,
    catAxisLineColor: "CBD5E1",
  });
}

function addBreakdownCardPptx(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  theme: PresentationTheme,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    title: string;
    items: Breakdown[];
    withChart: boolean;
    maxRows: number;
  },
) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x: opts.x,
    y: opts.y,
    w: opts.w,
    h: opts.h,
    rectRadius: 0.08,
    fill: { color: theme.cardBg },
    line: { color: theme.border, width: 0.75 },
  });

  slide.addText(opts.title, {
    x: opts.x + 0.18,
    y: opts.y + 0.14,
    w: opts.w - 0.36,
    h: 0.3,
    fontFace: FONT_MAIN,
    fontSize: 11.5,
    bold: true,
    color: theme.primary,
    margin: 0,
  });

  const total = opts.items.reduce((s, it) => s + it.jumlah, 0);
  if (opts.items.length === 0 || total === 0) {
    slide.addText("Belum ada data", {
      x: opts.x + 0.18,
      y: opts.y + opts.h / 2 - 0.2,
      w: opts.w - 0.36,
      h: 0.4,
      fontFace: FONT_MAIN,
      fontSize: 10.5,
      color: theme.textMuted,
      align: "center",
    });
    return;
  }

  let tableY = opts.y + 0.52;

  if (opts.withChart) {
    const topForChart = opts.items.slice(0, 6);
    slide.addChart(
      pptx.ChartType.doughnut,
      [
        {
          name: opts.title,
          labels: topForChart.map((i) => truncateText(i.nama, 18)),
          values: topForChart.map((i) => i.jumlah),
        },
      ],
      {
        x: opts.x + 0.2,
        y: opts.y + 0.48,
        w: opts.w - 0.4,
        h: 2.35,
        holeSize: 55,
        chartColors: theme.chartColors,
        showLegend: false,
        showPercent: true,
        dataLabelFontSize: 8.5,
        dataLabelColor: "FFFFFF",
      },
    );
    tableY = opts.y + 2.92;
  }

  const isNarrow = opts.w < 3.2;
  const rows: PptxGenJS.TableRow[] = opts.items
    .slice(0, opts.maxRows)
    .map((item, idx) => {
      const pct = total > 0 ? Math.round((item.jumlah / total) * 100) : 0;
      const dotColor = theme.chartColors[idx % theme.chartColors.length];
      return [
        {
          text: [
            { text: "● ", options: { color: dotColor, bold: true } },
            {
              text: truncateText(item.nama, isNarrow ? 17 : 24),
              options: { color: theme.textDark },
            },
          ],
          options: {
            fontSize: isNarrow ? 8.5 : 9,
            align: "left",
            valign: "middle",
          },
        },
        {
          text: `${item.jumlah} (${pct}%)`,
          options: {
            fontSize: isNarrow ? 8.5 : 9,
            bold: true,
            color: theme.textDark,
            align: "right",
            valign: "middle",
          },
        },
      ];
    });

  slide.addTable(rows, {
    x: opts.x + 0.16,
    y: tableY,
    w: opts.w - 0.32,
    colW: isNarrow
      ? [(opts.w - 0.32) * 0.64, (opts.w - 0.32) * 0.36]
      : [(opts.w - 0.32) * 0.68, (opts.w - 0.32) * 0.32],
    rowH: 0.34,
    fontFace: FONT_MAIN,
    border: { type: "solid", pt: 0.4, color: "F1F5F9" },
    margin: [2, 4, 2, 4],
  });
}

function addDistribusiDeviceSlide(
  pptx: PptxGenJS,
  theme: PresentationTheme,
  config: PresentationConfig,
  metrics: PresentationMetrics,
  slideNum: number,
  totalSlides: number,
  hasLogo: boolean,
) {
  const slide = createContentSlide(
    pptx,
    theme,
    config,
    metrics,
    "Analisis Perangkat",
    "Distribusi Perangkat Baru (Jenis, Perusahaan & Status)",
    slideNum,
    totalSlides,
    hasLogo,
  );

  const cardW = 3.94;
  const gap = 0.205;
  const groups = [
    { title: "Per Jenis Perangkat", items: metrics.devices.perJenis },
    { title: "Per Perusahaan", items: metrics.devices.perPerusahaan },
    { title: "Per Status", items: metrics.devices.perStatus },
  ];

  groups.forEach((g, idx) => {
    addBreakdownCardPptx(pptx, slide, theme, {
      x: 0.55 + idx * (cardW + gap),
      y: 1.2,
      w: cardW,
      h: 5.58,
      title: g.title,
      items: g.items,
      withChart: true,
      maxRows: 7,
    });
  });
}

function addDaftarDeviceSlide(
  pptx: PptxGenJS,
  theme: PresentationTheme,
  config: PresentationConfig,
  metrics: PresentationMetrics,
  slideNum: number,
  totalSlides: number,
  hasLogo: boolean,
) {
  const slide = createContentSlide(
    pptx,
    theme,
    config,
    metrics,
    "Daftar Pengadaan",
    "Perangkat Baru yang Diakuisisi Periode Ini",
    slideNum,
    totalSlides,
    hasLogo,
  );

  // Summary bar
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.55,
    y: 1.18,
    w: 12.23,
    h: 0.52,
    rectRadius: 0.06,
    fill: { color: theme.cardBg },
    line: { color: theme.border, width: 0.75 },
  });

  slide.addText(
    `Total Pengadaan: ${metrics.devices.totalDevicesDaftar} perangkat   ·   Total Nilai Pembelian: ${formatRupiah(metrics.devices.ringkasan.totalNilaiPembelian)}`,
    {
      x: 0.75,
      y: 1.27,
      w: 11.8,
      h: 0.34,
      fontFace: FONT_MAIN,
      fontSize: 10.5,
      bold: true,
      color: theme.primary,
      margin: 0,
    },
  );

  if (metrics.devices.topDevices.length === 0) {
    slide.addText("Belum ada perangkat baru yang tercatat pada periode ini.", {
      x: 0.55,
      y: 3.6,
      w: 12.23,
      h: 0.5,
      fontFace: FONT_MAIN,
      fontSize: 13,
      color: theme.textMuted,
      align: "center",
    });
    return;
  }

  const headerCell = (text: string, align: "left" | "center" | "right" = "left") => ({
    text,
    options: {
      bold: true,
      fontSize: 9,
      color: "FFFFFF",
      fill: { color: theme.primary },
      align,
      valign: "middle" as const,
    },
  });

  const rows: PptxGenJS.TableRow[] = [
    [
      headerCell("No", "center"),
      headerCell("Nama Perangkat"),
      headerCell("Jenis"),
      headerCell("Pengguna / Penempatan"),
      headerCell("Tgl Beli", "center"),
      headerCell("Harga Beli", "right"),
      headerCell("Status", "center"),
    ],
    ...metrics.devices.topDevices.map((d, idx) => {
      const bg = idx % 2 === 1 ? "F8FAFC" : "FFFFFF";
      const lokasi =
        d.cabang && d.cabang !== "-"
          ? `${d.perusahaan} (${d.cabang})`
          : d.perusahaan;
      return [
        {
          text: String(idx + 1),
          options: { fontSize: 8.5, align: "center" as const, fill: { color: bg }, color: theme.textMuted },
        },
        {
          text: truncateText(d.nama, 26),
          options: { fontSize: 8.5, bold: true, fill: { color: bg }, color: theme.textDark },
        },
        {
          text: truncateText(d.jenis, 14),
          options: { fontSize: 8.5, fill: { color: bg }, color: theme.textDark },
        },
        {
          text: [
            {
              text: truncateText(d.pengguna, 26),
              options: {
                fontSize: 8.5,
                bold: true,
                color: theme.textDark,
                breakLine: true,
              },
            },
            {
              text: truncateText(lokasi, 34),
              options: { fontSize: 7.5, color: theme.textMuted },
            },
          ],
          options: { fill: { color: bg }, valign: "middle" as const },
        },
        {
          text: d.tglBeliStr,
          options: { fontSize: 8.5, align: "center" as const, fill: { color: bg }, color: theme.textMuted },
        },
        {
          text: formatRupiah(d.hargaBeli),
          options: { fontSize: 8.5, align: "right" as const, fill: { color: bg }, color: theme.textDark },
        },
        {
          text: d.status,
          options: {
            fontSize: 8.5,
            bold: true,
            align: "center" as const,
            fill: { color: bg },
            color:
              d.status === "Aktif"
                ? theme.success
                : d.status === "Available"
                  ? "0369A1"
                  : d.status === "Perbaikan"
                    ? "D97706"
                    : d.status === "Dihibahkan"
                      ? "7E22CE"
                      : d.status === "Rusak" || d.status === "Hilang"
                        ? theme.danger
                        : theme.textMuted,
          },
        },
      ];
    }),
  ];

  slide.addTable(rows, {
    x: 0.55,
    y: 1.85,
    w: 12.23,
    colW: [0.45, 2.25, 1.15, 4.3, 1.18, 1.75, 1.15],
    rowH: 0.48,
    fontFace: FONT_MAIN,
    border: { type: "solid", pt: 0.5, color: theme.border },
    margin: [3, 5, 3, 5],
  });

  const sisa =
    metrics.devices.totalDevicesDaftar - metrics.devices.topDevices.length;
  if (sisa > 0) {
    slide.addText(
      `Menampilkan ${metrics.devices.topDevices.length} perangkat terbaru. Terdapat +${sisa} perangkat lainnya pada periode ini.`,
      {
        x: 0.55,
        y: 6.42,
        w: 12.23,
        h: 0.3,
        fontFace: FONT_MAIN,
        fontSize: 9,
        italic: true,
        color: theme.textMuted,
        margin: 0,
      },
    );
  }
}

function addUsiaDeviceSlide(
  pptx: PptxGenJS,
  theme: PresentationTheme,
  config: PresentationConfig,
  metrics: PresentationMetrics,
  slideNum: number,
  totalSlides: number,
  hasLogo: boolean,
) {
  const slide = createContentSlide(
    pptx,
    theme,
    config,
    metrics,
    "Kesehatan Aset IT",
    "Analisis Usia Perangkat Aktif & Prioritas Peremajaan",
    slideNum,
    totalSlides,
    hasLogo,
  );

  const u = metrics.usia;
  const cardW = 2.91;
  const gap = 0.2;
  const cards = [
    {
      label: "Total Perangkat Aktif",
      value: u.totalAktif.toLocaleString("id-ID"),
      subtext: `Nilai aset ${formatRupiahRingkas(u.totalNilaiAset)}`,
      stripeColor: theme.primary,
    },
    {
      label: "Rata-Rata Usia",
      value: `${u.rataRataUsiaTahun.toFixed(1)} thn`,
      subtext: "Perangkat bertanggal beli",
      stripeColor: "2563EB",
    },
    {
      label: "Evaluasi (> 3 Tahun)",
      value: u.diAtas3Tahun.toLocaleString("id-ID"),
      subtext: "Masuk masa evaluasi ganti",
      subColor: u.diAtas3Tahun > 0 ? "D97706" : theme.success,
      stripeColor: "F59E0B",
    },
    {
      label: "Prioritas Ganti (> 5 Thn)",
      value: u.diAtas5Tahun.toLocaleString("id-ID"),
      subtext: "Disarankan peremajaan",
      subColor: u.diAtas5Tahun > 0 ? theme.danger : theme.success,
      stripeColor: theme.danger,
    },
  ];

  cards.forEach((c, idx) =>
    addKpiCard(pptx, slide, theme, {
      x: 0.55 + idx * (cardW + gap),
      y: 1.18,
      w: cardW,
      h: 1.2,
      ...c,
    }),
  );

  // Left Card: Age Distribution
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.55,
    y: 2.55,
    w: 5.45,
    h: 4.25,
    rectRadius: 0.08,
    fill: { color: theme.cardBg },
    line: { color: theme.border, width: 0.75 },
  });

  slide.addText("Sebaran Kategori Usia Perangkat", {
    x: 0.75,
    y: 2.7,
    w: 5.05,
    h: 0.3,
    fontFace: FONT_MAIN,
    fontSize: 11.5,
    bold: true,
    color: theme.primary,
    margin: 0,
  });

  if (u.totalAktif === 0) {
    slide.addText("Belum ada perangkat aktif tercatat.", {
      x: 0.75,
      y: 4.4,
      w: 5.05,
      h: 0.4,
      fontFace: FONT_MAIN,
      fontSize: 11,
      color: theme.textMuted,
      align: "center",
    });
  } else {
    u.brackets.forEach((b, idx) => {
      const y = 3.16 + idx * 0.68;
      slide.addText(b.label, {
        x: 0.75,
        y,
        w: 3.3,
        h: 0.24,
        fontFace: FONT_MAIN,
        fontSize: 9.5,
        bold: true,
        color: theme.textDark,
        margin: 0,
      });
      slide.addText(`${b.jumlah} unit (${b.persen}%)`, {
        x: 4.05,
        y,
        w: 1.75,
        h: 0.24,
        fontFace: FONT_MAIN,
        fontSize: 9.5,
        bold: true,
        color: theme.textMuted,
        align: "right",
        margin: 0,
      });
      // Track
      const trackW = 5.05;
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.75,
        y: y + 0.28,
        w: trackW,
        h: 0.2,
        rectRadius: 0.06,
        fill: { color: "F1F5F9" },
        line: { type: "none" },
      });
      if (b.persen > 0) {
        const fillW = Math.max(0.14, (trackW * b.persen) / 100);
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 0.75,
          y: y + 0.28,
          w: fillW,
          h: 0.2,
          rectRadius: 0.06,
          fill: { color: b.color },
          line: { type: "none" },
        });
      }
    });
  }

  // Right Card: Top 6 Oldest Devices
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 6.2,
    y: 2.55,
    w: 6.58,
    h: 4.25,
    rectRadius: 0.08,
    fill: { color: theme.cardBg },
    line: { color: theme.border, width: 0.75 },
  });

  slide.addText("Perangkat Tertua (Prioritas Evaluasi)", {
    x: 6.4,
    y: 2.7,
    w: 6.18,
    h: 0.3,
    fontFace: FONT_MAIN,
    fontSize: 11.5,
    bold: true,
    color: theme.primary,
    margin: 0,
  });

  if (u.topTertua.length === 0) {
    slide.addText("Belum ada perangkat dengan data tanggal beli.", {
      x: 6.4,
      y: 4.4,
      w: 6.18,
      h: 0.4,
      fontFace: FONT_MAIN,
      fontSize: 10.5,
      color: theme.textMuted,
      align: "center",
    });
  } else {
    const hdr = (txt: string, align: "left" | "center" | "right" = "left") => ({
      text: txt,
      options: {
        bold: true,
        fontSize: 8.5,
        color: "FFFFFF",
        fill: { color: theme.primary },
        align,
        valign: "middle" as const,
      },
    });
    const rows: PptxGenJS.TableRow[] = [
      [
        hdr("Perangkat"),
        hdr("Jenis"),
        hdr("Pengguna / Penempatan"),
        hdr("Tgl Beli", "center"),
        hdr("Usia", "right"),
      ],
      ...u.topTertua.map((d, idx) => {
        const bg = idx % 2 === 1 ? "F8FAFC" : "FFFFFF";
        const lokasi =
          d.cabang !== "-" ? `${d.perusahaan} · ${d.cabang}` : d.perusahaan;
        return [
          {
            text: truncateText(d.nama, 20),
            options: { fontSize: 8.5, bold: true, fill: { color: bg }, color: theme.textDark },
          },
          {
            text: truncateText(d.jenis, 12),
            options: { fontSize: 8.5, fill: { color: bg }, color: theme.textDark },
          },
          {
            text: [
              {
                text: truncateText(d.pengguna, 20),
                options: {
                  fontSize: 8,
                  bold: true,
                  color: theme.textDark,
                  breakLine: true,
                },
              },
              {
                text: truncateText(lokasi, 24),
                options: { fontSize: 7, color: theme.textMuted },
              },
            ],
            options: { fill: { color: bg }, valign: "middle" as const },
          },
          {
            text: d.tglBeliStr,
            options: { fontSize: 8, align: "center" as const, fill: { color: bg }, color: theme.textMuted },
          },
          {
            text: d.usiaLabel,
            options: {
              fontSize: 8.5,
              bold: true,
              align: "right" as const,
              fill: { color: bg },
              color: d.usiaTahun >= 5 ? theme.danger : d.usiaTahun >= 3 ? "D97706" : theme.success,
            },
          },
        ];
      }),
    ];

    slide.addTable(rows, {
      x: 6.38,
      y: 3.12,
      w: 6.22,
      colW: [1.62, 0.9, 1.85, 0.95, 0.9],
      rowH: 0.48,
      fontFace: FONT_MAIN,
      border: { type: "solid", pt: 0.5, color: theme.border },
      margin: [2, 4, 2, 4],
    });
  }
}

function addGaransiDeviceSlide(
  pptx: PptxGenJS,
  theme: PresentationTheme,
  config: PresentationConfig,
  metrics: PresentationMetrics,
  slideNum: number,
  totalSlides: number,
  hasLogo: boolean,
) {
  const g = metrics.garansi;
  if (!g) return;

  const slide = createContentSlide(
    pptx,
    theme,
    config,
    metrics,
    "Monitoring Garansi Aset",
    "Status Garansi Perangkat Aktif & Prioritas Tindak Lanjut",
    slideNum,
    totalSlides,
    hasLogo,
  );

  const cardW = 2.91;
  const gap = 0.2;
  const cards = [
    {
      label: "Garansi Aktif",
      value: g.aktif.toLocaleString("id-ID"),
      subtext: `Sisa masa garansi > ${g.ambangHari} hari`,
      subColor: theme.success,
      stripeColor: "10B981",
    },
    {
      label: `Segera Habis (<= ${g.ambangHari} Hari)`,
      value: g.segeraHabis.toLocaleString("id-ID"),
      subtext:
        g.segeraHabis > 0
          ? "Perlu pengecekan / klaim segera"
          : "Tidak ada unit mendekati habis",
      subColor: g.segeraHabis > 0 ? "D97706" : theme.success,
      stripeColor: "F59E0B",
    },
    {
      label: "Garansi Expired",
      value: g.expired.toLocaleString("id-ID"),
      subtext: `Tanpa garansi: ${g.tidakBergaransi} unit`,
      subColor: g.expired > 0 ? theme.danger : theme.textMuted,
      stripeColor: theme.danger,
    },
    {
      label: "Cakupan Pendataan",
      value: `${g.persenTerdata}%`,
      subtext: `${g.sudahTerdata}/${g.totalAktif} terdata · ${g.belumTerdata} belum`,
      stripeColor: theme.primary,
    },
  ];

  cards.forEach((c, idx) =>
    addKpiCard(pptx, slide, theme, {
      x: 0.55 + idx * (cardW + gap),
      y: 1.18,
      w: cardW,
      h: 1.2,
      ...c,
    }),
  );

  // Left Card: Sebaran Status Garansi
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.55,
    y: 2.55,
    w: 5.45,
    h: 4.25,
    rectRadius: 0.08,
    fill: { color: theme.cardBg },
    line: { color: theme.border, width: 0.75 },
  });

  slide.addText("Sebaran Status Garansi Perangkat Aktif", {
    x: 0.75,
    y: 2.7,
    w: 5.05,
    h: 0.3,
    fontFace: FONT_MAIN,
    fontSize: 11.5,
    bold: true,
    color: theme.primary,
    margin: 0,
  });

  if (g.totalAktif === 0) {
    slide.addText("Belum ada perangkat aktif tercatat.", {
      x: 0.75,
      y: 4.4,
      w: 5.05,
      h: 0.4,
      fontFace: FONT_MAIN,
      fontSize: 11,
      color: theme.textMuted,
      align: "center",
    });
  } else {
    g.brackets.forEach((b, idx) => {
      const y = 3.16 + idx * 0.68;
      slide.addText(b.label, {
        x: 0.75,
        y,
        w: 3.3,
        h: 0.24,
        fontFace: FONT_MAIN,
        fontSize: 9.5,
        bold: true,
        color: theme.textDark,
        margin: 0,
      });
      slide.addText(`${b.jumlah} unit (${b.persen}%)`, {
        x: 4.05,
        y,
        w: 1.75,
        h: 0.24,
        fontFace: FONT_MAIN,
        fontSize: 9.5,
        bold: true,
        color: theme.textMuted,
        align: "right",
        margin: 0,
      });
      const trackW = 5.05;
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.75,
        y: y + 0.28,
        w: trackW,
        h: 0.2,
        rectRadius: 0.06,
        fill: { color: "F1F5F9" },
        line: { type: "none" },
      });
      if (b.persen > 0) {
        const fillW = Math.max(0.14, (trackW * b.persen) / 100);
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 0.75,
          y: y + 0.28,
          w: fillW,
          h: 0.2,
          rectRadius: 0.06,
          fill: { color: b.color },
          line: { type: "none" },
        });
      }
    });
  }

  // Right Card: Top 6 Priority Warranty Devices
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 6.2,
    y: 2.55,
    w: 6.58,
    h: 4.25,
    rectRadius: 0.08,
    fill: { color: theme.cardBg },
    line: { color: theme.border, width: 0.75 },
  });

  slide.addText("Perangkat Prioritas Garansi (Segera Habis / Expired)", {
    x: 6.4,
    y: 2.7,
    w: 6.18,
    h: 0.3,
    fontFace: FONT_MAIN,
    fontSize: 11.5,
    bold: true,
    color: theme.primary,
    margin: 0,
  });

  if (g.topPrioritas.length === 0) {
    slide.addText(
      "Belum ada perangkat dengan data tanggal akhir garansi.",
      {
        x: 6.4,
        y: 4.4,
        w: 6.18,
        h: 0.4,
        fontFace: FONT_MAIN,
        fontSize: 10.5,
        color: theme.textMuted,
        align: "center",
      },
    );
  } else {
    const hdr = (txt: string, align: "left" | "center" | "right" = "left") => ({
      text: txt,
      options: {
        bold: true,
        fontSize: 8.5,
        color: "FFFFFF",
        fill: { color: theme.primary },
        align,
        valign: "middle" as const,
      },
    });
    const rows: PptxGenJS.TableRow[] = [
      [
        hdr("Perangkat"),
        hdr("Jenis"),
        hdr("Pengguna / Penempatan"),
        hdr("Berakhir", "center"),
        hdr("Status Garansi", "right"),
      ],
      ...g.topPrioritas.map((d, idx) => {
        const bg = idx % 2 === 1 ? "F8FAFC" : "FFFFFF";
        const lokasi =
          d.cabang !== "-" ? `${d.perusahaan} · ${d.cabang}` : d.perusahaan;
        return [
          {
            text: truncateText(d.nama, 18),
            options: {
              fontSize: 8.5,
              bold: true,
              fill: { color: bg },
              color: theme.textDark,
            },
          },
          {
            text: truncateText(d.jenis, 11),
            options: { fontSize: 8.5, fill: { color: bg }, color: theme.textDark },
          },
          {
            text: [
              {
                text: truncateText(d.pengguna, 18),
                options: {
                  fontSize: 8,
                  bold: true,
                  color: theme.textDark,
                  breakLine: true,
                },
              },
              {
                text: truncateText(lokasi, 22),
                options: { fontSize: 7, color: theme.textMuted },
              },
            ],
            options: { fill: { color: bg }, valign: "middle" as const },
          },
          {
            text: d.tglBerakhirStr,
            options: {
              fontSize: 8,
              align: "center" as const,
              fill: { color: bg },
              color: theme.textMuted,
            },
          },
          {
            text: truncateText(d.statusLabel, 24),
            options: {
              fontSize: 8,
              bold: true,
              align: "right" as const,
              fill: { color: bg },
              color:
                d.kode === "expired"
                  ? theme.danger
                  : d.kode === "segera_habis"
                    ? "D97706"
                    : theme.success,
            },
          },
        ];
      }),
    ];

    slide.addTable(rows, {
      x: 6.38,
      y: 3.12,
      w: 6.22,
      colW: [1.45, 0.8, 1.55, 0.92, 1.5],
      rowH: 0.48,
      fontFace: FONT_MAIN,
      border: { type: "solid", pt: 0.5, color: theme.border },
      margin: [2, 4, 2, 4],
    });
  }
}

function addRekonsiliasiSlide(
  pptx: PptxGenJS,
  theme: PresentationTheme,
  config: PresentationConfig,
  metrics: PresentationMetrics,
  slideNum: number,
  totalSlides: number,
  hasLogo: boolean,
) {
  const rek = metrics.rekonsiliasi;
  const r = rek.ringkasan;
  const fmtSign = (n: number) =>
    n > 0 ? `+${n.toLocaleString("id-ID")}` : n.toLocaleString("id-ID");

  const slide = createContentSlide(
    pptx,
    theme,
    config,
    metrics,
    "Rekonsiliasi Aset Tahunan",
    `Rekonsiliasi & Mutasi Perangkat (${rek.tahunSebelumnya} vs ${rek.tahun})`,
    slideNum,
    totalSlides,
    hasLogo,
  );

  const cardW = 2.91;
  const gap = 0.2;
  const cards = [
    {
      label: `Saldo Awal (31 Des ${rek.tahunSebelumnya})`,
      value: r.saldoAwal.toLocaleString("id-ID"),
      subtext: `Unit aktif akhir tahun ${rek.tahunSebelumnya}`,
      stripeColor: theme.primary,
    },
    {
      label: "Pembelian Baru (+)",
      value: `+${r.pembelian.toLocaleString("id-ID")}`,
      subtext: `Pengadaan masuk tahun ${rek.tahun}`,
      subColor: "2563EB",
      stripeColor: "2563EB",
    },
    {
      label: "Total Pengurangan (-)",
      value:
        r.totalPengurangan > 0
          ? `-${r.totalPengurangan.toLocaleString("id-ID")}`
          : "0",
      subtext: `Rusak ${r.rusak} · Hilang ${r.hilang} · Lainnya ${r.disposal}`,
      subColor: r.totalPengurangan > 0 ? "EA580C" : theme.success,
      stripeColor: "EA580C",
    },
    {
      label: `Saldo Akhir (31 Des ${rek.tahun})`,
      value: `${r.saldoAkhirAktual.toLocaleString("id-ID")} (${fmtSign(r.nettPerubahan)})`,
      subtext:
        r.selisih === 0
          ? "Selisih: 0 (Balance)"
          : `Selisih: ${fmtSign(r.selisih)} (Perlu Audit)`,
      subColor: r.selisih === 0 ? theme.success : theme.danger,
      stripeColor: r.selisih === 0 ? theme.success : theme.danger,
    },
  ];

  cards.forEach((c, idx) =>
    addKpiCard(pptx, slide, theme, {
      x: 0.55 + idx * (cardW + gap),
      y: 1.18,
      w: cardW,
      h: 1.2,
      ...c,
    }),
  );

  // Main table card
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.55,
    y: 2.54,
    w: 12.23,
    h: 4.26,
    rectRadius: 0.08,
    fill: { color: theme.cardBg },
    line: { color: theme.border, width: 0.75 },
  });

  slide.addText("Rincian Rekonsiliasi per Kategori Perangkat", {
    x: 0.75,
    y: 2.66,
    w: 6.2,
    h: 0.28,
    fontFace: FONT_MAIN,
    fontSize: 11,
    bold: true,
    color: theme.primary,
    margin: 0,
  });

  slide.addText(
    "Aktif: Aktif, Available, Perbaikan  ·  Disposal: Dihibahkan, Tidak dipakai, Non-Aktif",
    {
      x: 6.5,
      y: 2.68,
      w: 6.08,
      h: 0.24,
      fontFace: FONT_MAIN,
      fontSize: 8,
      color: theme.textMuted,
      align: "right",
      margin: 0,
    },
  );

  const visibleRows = rek.perKategori.slice(0, 7);
  if (visibleRows.length === 0) {
    slide.addText(
      `Belum ada data perangkat yang tercatat sampai 31 Desember ${rek.tahun}.`,
      {
        x: 0.75,
        y: 4.4,
        w: 11.83,
        h: 0.4,
        fontFace: FONT_MAIN,
        fontSize: 11,
        color: theme.textMuted,
        align: "center",
      },
    );
    return;
  }

  const hdr = (
    txt: string,
    align: "left" | "center" | "right" = "right",
  ) => ({
    text: txt,
    options: {
      bold: true,
      fontSize: 8.5,
      color: "FFFFFF",
      fill: { color: theme.primary },
      align,
      valign: "middle" as const,
    },
  });

  const rows: PptxGenJS.TableRow[] = [
    [
      hdr("Kategori", "left"),
      hdr(`Saldo Awal (${rek.tahunSebelumnya})`),
      hdr("Pembelian (+)"),
      hdr("Rusak (-)"),
      hdr("Hilang (-)"),
      hdr("Disposal (-)"),
      hdr(`Saldo Akhir (${rek.tahun})`),
      hdr("Selisih", "center"),
    ],
    ...visibleRows.map((row, idx) => {
      const bg = idx % 2 === 1 ? "F8FAFC" : "FFFFFF";
      return [
        {
          text: truncateText(row.kategori, 28),
          options: {
            fontSize: 8.5,
            bold: true,
            fill: { color: bg },
            color: theme.textDark,
          },
        },
        {
          text: String(row.saldoAwal),
          options: {
            fontSize: 8.5,
            align: "right" as const,
            fill: { color: bg },
            color: theme.textDark,
          },
        },
        {
          text: row.pembelian > 0 ? `+${row.pembelian}` : "0",
          options: {
            fontSize: 8.5,
            bold: row.pembelian > 0,
            align: "right" as const,
            fill: { color: bg },
            color: row.pembelian > 0 ? "2563EB" : theme.textMuted,
          },
        },
        {
          text: row.rusak > 0 ? `-${row.rusak}` : "0",
          options: {
            fontSize: 8.5,
            bold: row.rusak > 0,
            align: "right" as const,
            fill: { color: bg },
            color: row.rusak > 0 ? "EA580C" : theme.textMuted,
          },
        },
        {
          text: row.hilang > 0 ? `-${row.hilang}` : "0",
          options: {
            fontSize: 8.5,
            bold: row.hilang > 0,
            align: "right" as const,
            fill: { color: bg },
            color: row.hilang > 0 ? theme.danger : theme.textMuted,
          },
        },
        {
          text: row.disposal > 0 ? `-${row.disposal}` : "0",
          options: {
            fontSize: 8.5,
            bold: row.disposal > 0,
            align: "right" as const,
            fill: { color: bg },
            color: row.disposal > 0 ? "7E22CE" : theme.textMuted,
          },
        },
        {
          text:
            row.nettPerubahan !== 0
              ? `${row.saldoAkhirAktual} (${fmtSign(row.nettPerubahan)})`
              : String(row.saldoAkhirAktual),
          options: {
            fontSize: 8.5,
            bold: true,
            align: "right" as const,
            fill: { color: bg },
            color: theme.success,
          },
        },
        {
          text: fmtSign(row.selisih),
          options: {
            fontSize: 8.5,
            bold: true,
            align: "center" as const,
            fill: { color: bg },
            color: row.selisih === 0 ? theme.success : theme.danger,
          },
        },
      ];
    }),
    // Total row
    [
      {
        text: "TOTAL",
        options: {
          fontSize: 8.5,
          bold: true,
          fill: { color: "F1F5F9" },
          color: theme.textDark,
        },
      },
      {
        text: String(r.saldoAwal),
        options: {
          fontSize: 8.5,
          bold: true,
          align: "right" as const,
          fill: { color: "F1F5F9" },
          color: theme.textDark,
        },
      },
      {
        text: r.pembelian > 0 ? `+${r.pembelian}` : "0",
        options: {
          fontSize: 8.5,
          bold: true,
          align: "right" as const,
          fill: { color: "F1F5F9" },
          color: "2563EB",
        },
      },
      {
        text: r.rusak > 0 ? `-${r.rusak}` : "0",
        options: {
          fontSize: 8.5,
          bold: true,
          align: "right" as const,
          fill: { color: "F1F5F9" },
          color: "EA580C",
        },
      },
      {
        text: r.hilang > 0 ? `-${r.hilang}` : "0",
        options: {
          fontSize: 8.5,
          bold: true,
          align: "right" as const,
          fill: { color: "F1F5F9" },
          color: theme.danger,
        },
      },
      {
        text: r.disposal > 0 ? `-${r.disposal}` : "0",
        options: {
          fontSize: 8.5,
          bold: true,
          align: "right" as const,
          fill: { color: "F1F5F9" },
          color: "7E22CE",
        },
      },
      {
        text: `${r.saldoAkhirAktual} (${fmtSign(r.nettPerubahan)})`,
        options: {
          fontSize: 8.5,
          bold: true,
          align: "right" as const,
          fill: { color: "F1F5F9" },
          color: theme.success,
        },
      },
      {
        text: fmtSign(r.selisih),
        options: {
          fontSize: 8.5,
          bold: true,
          align: "center" as const,
          fill: { color: "F1F5F9" },
          color: r.selisih === 0 ? theme.success : theme.danger,
        },
      },
    ],
  ];

  slide.addTable(rows, {
    x: 0.75,
    y: 3.02,
    w: 11.83,
    colW: [2.78, 1.3, 1.35, 1.15, 1.15, 1.35, 1.55, 1.2],
    rowH: 0.36,
    fontFace: FONT_MAIN,
    border: { type: "solid", pt: 0.5, color: theme.border },
    margin: [2, 5, 2, 5],
  });

  const sisaKategori = rek.perKategori.length - visibleRows.length;
  const noteParts: string[] = [];
  if (sisaKategori > 0) {
    noteParts.push(
      `Menampilkan ${visibleRows.length} kategori utama (+${sisaKategori} lainnya termasuk pada baris TOTAL).`,
    );
  }
  if (r.tanpaTglBeliCount > 0) {
    noteParts.push(
      `Catatan: ${r.tanpaTglBeliCount} perangkat tanpa tanggal beli menggunakan fallback tanggal input sistem.`,
    );
  }
  if (noteParts.length > 0) {
    slide.addText(noteParts.join("  ·  "), {
      x: 0.75,
      y: 6.45,
      w: 11.83,
      h: 0.26,
      fontFace: FONT_MAIN,
      fontSize: 8.5,
      italic: true,
      color: r.tanpaTglBeliCount > 0 ? "B45309" : theme.textMuted,
      margin: 0,
    });
  }
}

function addDistribusiTiketSlide(
  pptx: PptxGenJS,
  theme: PresentationTheme,
  config: PresentationConfig,
  metrics: PresentationMetrics,
  slideNum: number,
  totalSlides: number,
  hasLogo: boolean,
) {
  const slide = createContentSlide(
    pptx,
    theme,
    config,
    metrics,
    "Analisis Troubleshooting",
    "Distribusi Kategori, Divisi, Urgency & Tiket Prioritas",
    slideNum,
    totalSlides,
    hasLogo,
  );

  const gap = 0.15;
  const cardW = (12.23 - gap * 3) / 4;
  const groups = [
    { title: "Per Kategori Kendala", items: metrics.tiket.perKategori },
    { title: "Per Divisi", items: metrics.tiket.perDivisi },
    { title: "Per Tingkat Urgency", items: metrics.tiket.perUrgency },
    { title: "Per Status Tiket", items: metrics.tiket.perStatus },
  ];

  groups.forEach((g, idx) => {
    addBreakdownCardPptx(pptx, slide, theme, {
      x: 0.55 + idx * (cardW + gap),
      y: 1.18,
      w: cardW,
      h: 2.58,
      title: g.title,
      items: g.items,
      withChart: false,
      maxRows: 5,
    });
  });

  // Bottom: Top Priority/Latest Tickets Table
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.55,
    y: 3.92,
    w: 12.23,
    h: 2.9,
    rectRadius: 0.08,
    fill: { color: theme.cardBg },
    line: { color: theme.border, width: 0.75 },
  });

  slide.addText("Sorotan Tiket Prioritas / Terbaru", {
    x: 0.75,
    y: 4.04,
    w: 8.5,
    h: 0.28,
    fontFace: FONT_MAIN,
    fontSize: 11,
    bold: true,
    color: theme.primary,
    margin: 0,
  });

  if (metrics.tiket.topPrioritas.length === 0) {
    slide.addText("Tidak ada tiket troubleshooting pada periode ini.", {
      x: 0.75,
      y: 5.2,
      w: 11.8,
      h: 0.4,
      fontFace: FONT_MAIN,
      fontSize: 11,
      color: theme.textMuted,
      align: "center",
    });
    return;
  }

  const hdr = (txt: string, align: "left" | "center" | "right" = "left") => ({
    text: txt,
    options: {
      bold: true,
      fontSize: 8.5,
      color: "FFFFFF",
      fill: { color: theme.primary },
      align,
      valign: "middle" as const,
    },
  });

  const rows: PptxGenJS.TableRow[] = [
    [
      hdr("No. Tiket"),
      hdr("Judul Kendala"),
      hdr("Kategori"),
      hdr("Divisi"),
      hdr("Urgency"),
      hdr("Status", "center"),
      hdr("Tgl Masuk", "center"),
      hdr("Tgl Selesai", "center"),
    ],
    ...metrics.tiket.topPrioritas.slice(0, 5).map((t, idx) => {
      const bg = idx % 2 === 1 ? "F8FAFC" : "FFFFFF";
      return [
        {
          text: t.noTiket || `#${t.id}`,
          options: { fontSize: 8, fill: { color: bg }, color: theme.textMuted },
        },
        {
          text: truncateText(t.judul, 32),
          options: { fontSize: 8.5, bold: true, fill: { color: bg }, color: theme.textDark },
        },
        {
          text: truncateText(t.kategori, 15),
          options: { fontSize: 8, fill: { color: bg }, color: theme.textDark },
        },
        {
          text: truncateText(t.divisi, 15),
          options: { fontSize: 8, fill: { color: bg }, color: theme.textDark },
        },
        {
          text: truncateText(t.prioritas, 21),
          options: {
            fontSize: 8,
            bold: t.prioritas === "Pekerjaan berhenti",
            fill: { color: bg },
            color:
              t.prioritas === "Pekerjaan berhenti"
                ? theme.danger
                : theme.textDark,
          },
        },
        {
          text: t.status,
          options: {
            fontSize: 8,
            bold: true,
            align: "center" as const,
            fill: { color: bg },
            color: t.status === "Selesai" ? theme.success : "D97706",
          },
        },
        {
          text: t.tglLaporStr,
          options: { fontSize: 8, align: "center" as const, fill: { color: bg }, color: theme.textDark },
        },
        {
          text: t.tglSelesaiStr,
          options: {
            fontSize: 8,
            bold: t.tglSelesaiStr !== "-",
            align: "center" as const,
            fill: { color: bg },
            color: t.tglSelesaiStr !== "-" ? theme.success : theme.textMuted,
          },
        },
      ];
    }),
  ];

  slide.addTable(rows, {
    x: 0.75,
    y: 4.4,
    w: 11.83,
    colW: [1.35, 2.83, 1.25, 1.25, 1.9, 0.95, 1.15, 1.15],
    rowH: 0.37,
    fontFace: FONT_MAIN,
    border: { type: "solid", pt: 0.5, color: theme.border },
    margin: [2, 4, 2, 4],
  });
}

function addKesimpulanSlide(
  pptx: PptxGenJS,
  theme: PresentationTheme,
  config: PresentationConfig,
  metrics: PresentationMetrics,
  slideNum: number,
  totalSlides: number,
  logoData: string | null,
) {
  const slide = createContentSlide(
    pptx,
    theme,
    config,
    metrics,
    "Penutup",
    "Kesimpulan & Rekomendasi Tindak Lanjut",
    slideNum,
    totalSlides,
    Boolean(logoData),
  );

  const customCleaned = config.catatanKustom
    .map((c) => c.trim())
    .filter(Boolean);
  const allPoints =
    customCleaned.length > 0
      ? [...metrics.autoInsights.slice(0, 3), ...customCleaned].slice(0, 6)
      : metrics.autoInsights.slice(0, 5);

  // Left: Numbered Recommendations
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.55,
    y: 1.22,
    w: 7.85,
    h: 5.56,
    rectRadius: 0.08,
    fill: { color: theme.cardBg },
    line: { color: theme.border, width: 0.75 },
  });

  slide.addText("POIN KESIMPULAN & TINDAK LANJUT", {
    x: 0.8,
    y: 1.4,
    w: 7.3,
    h: 0.3,
    fontFace: FONT_MAIN,
    fontSize: 10.5,
    bold: true,
    color: theme.primary,
    margin: 0,
  });

  const itemStep = Math.min(0.86, 4.9 / Math.max(1, allPoints.length));
  allPoints.forEach((pt, idx) => {
    const y = 1.82 + idx * itemStep;
    slide.addShape(pptx.ShapeType.ellipse, {
      x: 0.8,
      y: y + 0.04,
      w: 0.34,
      h: 0.34,
      fill: { color: idx < metrics.autoInsights.length ? theme.primary : theme.accent },
      line: { type: "none" },
    });
    slide.addText(String(idx + 1), {
      x: 0.8,
      y: y + 0.04,
      w: 0.34,
      h: 0.34,
      fontFace: FONT_MAIN,
      fontSize: 10,
      bold: true,
      color: "FFFFFF",
      align: "center",
      valign: "middle",
      margin: 0,
    });
    slide.addText(pt, {
      x: 1.28,
      y,
      w: 6.9,
      h: itemStep - 0.08,
      fontFace: FONT_MAIN,
      fontSize: 10.5,
      color: theme.textDark,
      valign: "top",
      margin: 0,
    });
  });

  // Right: Closing Executive Card
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 8.65,
    y: 1.22,
    w: 4.13,
    h: 5.56,
    rectRadius: 0.1,
    fill: { color: theme.primary },
    line: { type: "none" },
  });

  slide.addShape(pptx.ShapeType.rect, {
    x: 8.65,
    y: 1.22,
    w: 4.13,
    h: 0.1,
    fill: { color: theme.accent },
    line: { type: "none" },
  });

  if (logoData) {
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 10.17,
      y: 1.85,
      w: 1.08,
      h: 1.08,
      rectRadius: 0.16,
      fill: { color: "FFFFFF" },
      line: { type: "none" },
    });
    slide.addImage({
      data: logoData,
      x: 10.29,
      y: 1.97,
      w: 0.84,
      h: 0.84,
    });
  }

  slide.addText("Terima Kasih", {
    x: 8.95,
    y: 3.2,
    w: 3.53,
    h: 0.6,
    fontFace: FONT_MAIN,
    fontSize: 26,
    bold: true,
    color: "FFFFFF",
    align: "center",
    margin: 0,
  });

  slide.addShape(pptx.ShapeType.rect, {
    x: 10.15,
    y: 3.92,
    w: 1.12,
    h: 0.05,
    fill: { color: theme.accent },
    line: { type: "none" },
  });

  slide.addText(
    [
      {
        text: `${config.penyaji || "Tim IT — Pradawa Grup"}\n`,
        options: { bold: true, color: "F8FAFC", fontSize: 11.5 },
      },
      {
        text: `${metrics.labelLokasi}\n`,
        options: { color: "CBD5E1", fontSize: 10 },
      },
      {
        text: metrics.periodeLabel,
        options: { color: theme.accent, fontSize: 9.5, bold: true },
      },
    ],
    {
      x: 8.95,
      y: 4.2,
      w: 3.53,
      h: 1.6,
      fontFace: FONT_MAIN,
      align: "center",
      valign: "top",
      paraSpaceAfter: 6,
      margin: 0,
    },
  );
}

export async function generateReportPptxBuffer(
  config: PresentationConfig,
  metrics: PresentationMetrics,
): Promise<Buffer> {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = config.penyaji || "Tim IT — Pradawa Grup";
  pptx.company = "Pradawa Grup";
  pptx.title = config.judul || "Laporan Inventaris & IT Support";
  pptx.subject = `Periode ${metrics.periodeLabel} (${metrics.labelLokasi})`;

  const theme = PRESENTATION_THEMES[config.themeId] ?? PRESENTATION_THEMES.pradawa;
  const logoData = loadPradawaLogoDataUri();
  const hasLogo = Boolean(logoData);

  // Slide Master bersama agar chrome + logo footer cukup disimpan sekali di arsip PPTX
  const masterObjects: PptxGenJS.SlideMasterProps["objects"] = [
    {
      rect: {
        x: 0,
        y: 0,
        w: SLIDE_W,
        h: 0.08,
        fill: { color: theme.primary },
        line: { type: "none" },
      },
    },
    {
      rect: {
        x: 0.55,
        y: 1.0,
        w: 12.23,
        h: 0.015,
        fill: { color: theme.border },
        line: { type: "none" },
      },
    },
    {
      rect: {
        x: 0.55,
        y: 6.96,
        w: 12.23,
        h: 0.01,
        fill: { color: theme.border },
        line: { type: "none" },
      },
    },
  ];
  if (logoData) {
    masterObjects.push({
      image: { data: logoData, x: 0.55, y: 7.05, w: 0.26, h: 0.26 },
    });
  }
  pptx.defineSlideMaster({
    title: "PRADAWA_CONTENT",
    background: { color: theme.surface },
    objects: masterObjects,
  });

  const slidesToRender: SlideId[] =
    config.selectedSlides.length > 0 ? config.selectedSlides : ["cover"];
  const totalSlides = slidesToRender.length;

  slidesToRender.forEach((slideId, idx) => {
    const slideNum = idx + 1;
    switch (slideId) {
      case "cover":
        addCoverSlide(pptx, theme, config, metrics, logoData);
        break;
      case "ringkasan":
        addRingkasanSlide(
          pptx,
          theme,
          config,
          metrics,
          slideNum,
          totalSlides,
          hasLogo,
        );
        break;
      case "tren-device":
        addTrenSlide(
          pptx,
          theme,
          config,
          metrics,
          "devices",
          slideNum,
          totalSlides,
          hasLogo,
        );
        break;
      case "distribusi-device":
        addDistribusiDeviceSlide(
          pptx,
          theme,
          config,
          metrics,
          slideNum,
          totalSlides,
          hasLogo,
        );
        break;
      case "daftar-device":
        addDaftarDeviceSlide(
          pptx,
          theme,
          config,
          metrics,
          slideNum,
          totalSlides,
          hasLogo,
        );
        break;
      case "usia-device":
        addUsiaDeviceSlide(
          pptx,
          theme,
          config,
          metrics,
          slideNum,
          totalSlides,
          hasLogo,
        );
        break;
      case "garansi-device":
        addGaransiDeviceSlide(
          pptx,
          theme,
          config,
          metrics,
          slideNum,
          totalSlides,
          hasLogo,
        );
        break;
      case "rekonsiliasi":
        addRekonsiliasiSlide(
          pptx,
          theme,
          config,
          metrics,
          slideNum,
          totalSlides,
          hasLogo,
        );
        break;
      case "tren-tiket":
        addTrenSlide(
          pptx,
          theme,
          config,
          metrics,
          "tiket",
          slideNum,
          totalSlides,
          hasLogo,
        );
        break;
      case "distribusi-tiket":
        addDistribusiTiketSlide(
          pptx,
          theme,
          config,
          metrics,
          slideNum,
          totalSlides,
          hasLogo,
        );
        break;
      case "kesimpulan":
        addKesimpulanSlide(
          pptx,
          theme,
          config,
          metrics,
          slideNum,
          totalSlides,
          logoData,
        );
        break;
    }
  });

  const out = await pptx.write({ outputType: "nodebuffer", compression: true });
  return Buffer.isBuffer(out) ? out : Buffer.from(out as ArrayBuffer);
}
