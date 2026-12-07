// src/app/api/uploads/[...path]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { open, stat } from "fs/promises";
import path from "path";
import { requireSession } from "@/lib/session";
import { PRIVATE_UPLOAD_ROOT, LEGACY_UPLOAD_ROOT } from "@/lib/lampiran";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".ogv": "video/ogg",
};

function parseByteRange(
  rangeHeader: string,
  fileSize: number,
): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return null;

  const [, startStr, endStr] = match;
  if (!startStr && !endStr) return null;

  let start: number;
  let end: number;

  if (!startStr) {
    const suffixLen = Number.parseInt(endStr, 10);
    if (Number.isNaN(suffixLen) || suffixLen <= 0) return null;
    start = Math.max(0, fileSize - suffixLen);
    end = fileSize - 1;
  } else {
    start = Number.parseInt(startStr, 10);
    end = endStr ? Number.parseInt(endStr, 10) : fileSize - 1;
    if (Number.isNaN(start) || Number.isNaN(end)) return null;
  }

  if (start < 0 || start >= fileSize || end < start) return null;
  return { start, end: Math.min(end, fileSize - 1) };
}

async function readChunk(
  fullPath: string,
  start: number,
  length: number,
): Promise<Buffer> {
  const handle = await open(fullPath, "r");
  try {
    const buffer = Buffer.alloc(length);
    await handle.read(buffer, 0, length, start);
    return buffer;
  } finally {
    await handle.close();
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    await requireSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path: segments } = await context.params;
  if (!segments || segments.length === 0) {
    return NextResponse.json(
      { error: "File tidak ditemukan." },
      { status: 404 },
    );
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
      return NextResponse.json(
        { error: "Tipe file dilarang." },
        { status: 403 },
      );
    }

    try {
      const fileInfo = await stat(fullPath);
      if (!fileInfo.isFile()) continue;

      const fileSize = fileInfo.size;
      const isPdf = contentType === "application/pdf";
      const baseHeaders: Record<string, string> = {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${path.basename(fullPath)}"`,
        "Accept-Ranges": "bytes",
        "X-Frame-Options": "SAMEORIGIN",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": isPdf
          ? "default-src 'self'; object-src 'self'; frame-ancestors 'self'; script-src 'none'"
          : "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'",
        "Cache-Control": "private, max-age=3600",
      };

      const rangeHeader = req.headers.get("range");
      if (rangeHeader && fileSize > 0) {
        const parsed = parseByteRange(rangeHeader, fileSize);
        if (!parsed) {
          return new NextResponse(null, {
            status: 416,
            headers: {
              "Content-Range": `bytes */${fileSize}`,
            },
          });
        }

        const chunkLength = parsed.end - parsed.start + 1;
        const chunk = await readChunk(fullPath, parsed.start, chunkLength);
        return new NextResponse(new Uint8Array(chunk), {
          status: 206,
          headers: {
            ...baseHeaders,
            "Content-Range": `bytes ${parsed.start}-${parsed.end}/${fileSize}`,
            "Content-Length": String(chunkLength),
          },
        });
      }

      const fullBuffer =
        fileSize > 0 ? await readChunk(fullPath, 0, fileSize) : Buffer.alloc(0);
      return new NextResponse(new Uint8Array(fullBuffer), {
        status: 200,
        headers: {
          ...baseHeaders,
          "Content-Length": String(fileSize),
        },
      });
    } catch {
      // Lanjut cek root berikutnya jika belum ketemu
    }
  }

  return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
}
