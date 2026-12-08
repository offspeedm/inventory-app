// src/app/api/report/reconciliation/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/session";
import { getLaporanRekonsiliasi } from "@/app/(dashboard)/report/actions";
import { getTodayWibDateKey } from "@/lib/device-status-history";

function parsePositiveInt(raw: string | null): number | null {
  if (!raw) return null;
  const n = Number(raw.trim());
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function GET(req: NextRequest) {
  try {
    await requireRole(["Admin"]);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    const status = msg.startsWith("Akses ditolak") ? 403 : 401;
    return NextResponse.json({ error: msg || "Unauthorized" }, { status });
  }

  const sp = req.nextUrl.searchParams;
  const currentYear = Number(getTodayWibDateKey().slice(0, 4));
  const yearParam = parsePositiveInt(sp.get("year") ?? sp.get("tahun"));
  const tahun =
    yearParam && yearParam >= 2000 && yearParam <= 2100
      ? yearParam
      : currentYear;
  const typeId = parsePositiveInt(sp.get("typeId") ?? sp.get("kategori"));
  const companyId = parsePositiveInt(sp.get("companyId"));
  const branchId = parsePositiveInt(sp.get("branchId"));

  try {
    const data = await getLaporanRekonsiliasi(
      tahun,
      typeId,
      companyId,
      branchId,
    );
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error GET /api/report/reconciliation:", error);
    return NextResponse.json(
      { error: "Gagal memuat data rekonsiliasi tahunan." },
      { status: 500 },
    );
  }
}
