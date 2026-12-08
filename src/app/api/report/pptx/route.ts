// src/app/api/report/pptx/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/session";
import { generateReportPptxBuffer } from "@/lib/generate-report-pptx";
import {
  DEFAULT_SELECTED_SLIDES,
  PRESENTATION_THEMES,
  SLIDE_CATALOG,
  type GeneratePptxRequest,
  type SlideId,
  type ThemeId,
} from "@/lib/report-presentation";

export const runtime = "nodejs";

const VALID_SLIDE_IDS = new Set<SlideId>(SLIDE_CATALOG.map((s) => s.id));

function sanitizeFileName(input: string): string {
  return (
    input
      .replace(/[^a-zA-Z0-9-_ ]+/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 60) || "Laporan-IT-Pradawa"
  );
}

export async function POST(req: NextRequest) {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    const status = msg.startsWith("Akses ditolak") ? 403 : 401;
    return NextResponse.json({ error: msg || "Unauthorized" }, { status });
  }

  let body: GeneratePptxRequest;
  try {
    body = (await req.json()) as GeneratePptxRequest;
  } catch {
    return NextResponse.json(
      { error: "Payload JSON tidak valid." },
      { status: 400 },
    );
  }

  if (!body?.config || !body?.metrics) {
    return NextResponse.json(
      { error: "Data konfigurasi atau metrik laporan tidak lengkap." },
      { status: 400 },
    );
  }

  const rawSlides = Array.isArray(body.config.selectedSlides)
    ? body.config.selectedSlides.filter((id): id is SlideId =>
        VALID_SLIDE_IDS.has(id),
      )
    : [];
  const selectedSlides =
    rawSlides.length > 0 ? rawSlides : DEFAULT_SELECTED_SLIDES;

  const themeId: ThemeId =
    body.config.themeId && body.config.themeId in PRESENTATION_THEMES
      ? body.config.themeId
      : "pradawa";

  const safeConfig = {
    judul: String(body.config.judul || "Laporan Inventaris & IT Support").slice(
      0,
      140,
    ),
    subjudul: String(body.config.subjudul || "").slice(0, 220),
    penyaji: String(body.config.penyaji || "Tim IT — Pradawa Grup").slice(
      0,
      100,
    ),
    themeId,
    selectedSlides,
    catatanKustom: Array.isArray(body.config.catatanKustom)
      ? body.config.catatanKustom
          .map((c) => String(c ?? "").slice(0, 260))
          .slice(0, 6)
      : [],
  };

  try {
    const buffer = await generateReportPptxBuffer(safeConfig, body.metrics);
    const slug = sanitizeFileName(safeConfig.judul);
    const periodTag = [body.metrics.startDate, body.metrics.endDate]
      .filter(Boolean)
      .join("_sd_")
      .replace(/[^0-9-_a-zA-Z]/g, "");
    const fileName = periodTag ? `${slug}_${periodTag}.pptx` : `${slug}.pptx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Gagal membuat file PPTX:", err);
    return NextResponse.json(
      { error: "Gagal menghasilkan file PowerPoint. Silakan coba lagi." },
      { status: 500 },
    );
  }
}
