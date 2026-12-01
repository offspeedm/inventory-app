// src/app/api/uploads/[...path]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { requireSession } from "@/lib/session";
import { PRIVATE_UPLOAD_ROOT, LEGACY_UPLOAD_ROOT } from "@/lib/lampiran";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    await requireSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path: segments } = await context.params;
  if (!segments || segments.length === 0) {
    return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
  }

  const relPath = segments.join("/");
  const roots = [PRIVATE_UPLOAD_ROOT, LEGACY_UPLOAD_ROOT];

  for (const root of roots) {
    const fullPath = path.resolve(root, relPath);
    if (!fullPath.startsWith(root + path.sep)) {
      return NextResponse.json({ error: "Path tidak valid." }, { status: 400 });
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_BY_EXT[ext];
    if (!contentType) {
      return NextResponse.json({ error: "Tipe file dilarang." }, { status: 403 });
    }

    try {
      const fileBuffer = await readFile(fullPath);
      return new NextResponse(fileBuffer, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Content-Disposition": `inline; filename="${path.basename(fullPath)}"`,
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
          "Cache-Control": "private, max-age=3600",
        },
      });
    } catch {
      // Lanjut cek root berikutnya jika belum ketemu
    }
  }

  return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
}