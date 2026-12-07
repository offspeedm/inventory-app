// src/lib/lampiran.ts
import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import crypto from "crypto";
import prisma from "@/lib/prisma";

export const PRIVATE_UPLOAD_ROOT = path.resolve(process.cwd(), "storage", "uploads");
export const LEGACY_UPLOAD_ROOT = path.resolve(process.cwd(), "public", "uploads");

const MAX_FILE_SIZE_MB = 10;
const MAX_FILE_SIZE = MAX_FILE_SIZE_MB * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
  "video/mp4": ".mp4",
  "video/x-m4v": ".m4v",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "video/ogg": ".ogv",
};

const ALLOWED_EXTENSION_FALLBACK: Record<string, string> = {
  ".jpg": ".jpg",
  ".jpeg": ".jpg",
  ".png": ".png",
  ".webp": ".webp",
  ".pdf": ".pdf",
  ".mp4": ".mp4",
  ".m4v": ".m4v",
  ".webm": ".webm",
  ".mov": ".mov",
  ".ogv": ".ogv",
};

function resolveAllowedExtension(file: File): string | null {
  const normalizedType = (file.type || "").split(";")[0].trim().toLowerCase();
  if (normalizedType && ALLOWED_MIME_TYPES[normalizedType]) {
    return ALLOWED_MIME_TYPES[normalizedType];
  }
  // Fallback ekstensi jika browser mengirim MIME kosong / octet-stream (tetap diverifikasi magic bytes)
  if (!normalizedType || normalizedType === "application/octet-stream") {
    const ext = path.extname(file.name || "").toLowerCase();
    if (ALLOWED_EXTENSION_FALLBACK[ext]) {
      return ALLOWED_EXTENSION_FALLBACK[ext];
    }
  }
  return null;
}

export class UploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadValidationError";
  }
}

/**
 * Validasi magic bytes (header biner file) agar file HTML/JS/EXE tidak bisa disamarkan sebagai gambar/PDF/video.
 */
function isValidFileSignature(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 12) return false;

  if (ext === ".jpg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === ".png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (ext === ".webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (ext === ".pdf") {
    return buffer.subarray(0, 1024).includes("%PDF-");
  }
  if (ext === ".mp4" || ext === ".mov" || ext === ".m4v") {
    const boxType = buffer.subarray(4, 8).toString("ascii");
    return ["ftyp", "moov", "mdat", "wide", "free", "skip", "pnot"].includes(
      boxType,
    );
  }
  if (ext === ".webm") {
    return (
      buffer[0] === 0x1a &&
      buffer[1] === 0x45 &&
      buffer[2] === 0xdf &&
      buffer[3] === 0xa3
    );
  }
  if (ext === ".ogv") {
    return buffer.subarray(0, 4).toString("ascii") === "OggS";
  }
  return false;
}

export async function simpanLampiranLokal(
  file: File,
  subfolder: string = "general",
): Promise<string> {
  if (!file || file.size === 0) {
    throw new UploadValidationError("File lampiran tidak boleh kosong.");
  }

  const ext = resolveAllowedExtension(file);
  if (!ext) {
    throw new UploadValidationError(
      "Format file tidak didukung. Gunakan JPG, PNG, WEBP, PDF, atau video (MP4, WEBM, MOV, OGV).",
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new UploadValidationError(
      `Ukuran file maksimal adalah ${MAX_FILE_SIZE_MB} MB.`,
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!isValidFileSignature(buffer, ext)) {
    throw new UploadValidationError(
      "Isi file tidak sesuai dengan format gambar, PDF, atau video yang diizinkan.",
    );
  }

  const sanitizedSubfolder = subfolder
    .replace(/\.\./g, "")
    .replace(/^\/+|\/+$/g, "");
  const targetDir = path.resolve(PRIVATE_UPLOAD_ROOT, sanitizedSubfolder);

  if (!targetDir.startsWith(PRIVATE_UPLOAD_ROOT)) {
    throw new UploadValidationError("Folder tujuan tidak valid.");
  }

  await mkdir(targetDir, { recursive: true });

  const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}`;
  const fileName = `${uniqueSuffix}${ext}`;
  const fullPath = path.join(targetDir, fileName);

  await writeFile(fullPath, buffer);

  return `/api/uploads/${sanitizedSubfolder}/${fileName}`;
}

export async function simpanLampiranDevice(
  deviceId: number | string,
  files: File | File[],
) {
  const id = Number(deviceId);
  if (!Number.isInteger(id) || id <= 0) return [];

  const fileList = (Array.isArray(files) ? files : [files]).filter(
    (f) => f && f.size > 0,
  );
  if (fileList.length === 0) return [];

  const savedRecords = [];
  for (const file of fileList) {
    const fileUrl = await simpanLampiranLokal(file, `devices/device-${id}`);
    const record = await prisma.deviceAttachment.create({
      data: {
        deviceId: id,
        fileName: file.name,
        fileUrl,
      },
    });
    savedRecords.push(record);
  }

  return savedRecords;
}

export async function simpanLampiranTiket(
  ticketId: number | string,
  files: File | File[],
) {
  const id = Number(ticketId);
  if (!Number.isInteger(id) || id <= 0) return [];

  const fileList = (Array.isArray(files) ? files : [files]).filter(
    (f) => f && f.size > 0,
  );
  if (fileList.length === 0) return [];

  const savedRecords = [];
  for (const file of fileList) {
    const fileUrl = await simpanLampiranLokal(file, `tickets/ticket-${id}`);
    const record = await prisma.ticketAttachment.create({
      data: {
        ticketId: id,
        fileName: file.name,
        fileUrl,
        fileType: file.type || null,
      },
    });
    savedRecords.push(record);
  }

  return savedRecords;
}

export async function hapusLampiranLokal(
  storedUrl: string | null | undefined,
): Promise<void> {
  if (!storedUrl) return;

  let relativePath = "";
  if (storedUrl.startsWith("/api/uploads/")) {
    relativePath = storedUrl.slice("/api/uploads/".length);
  } else if (storedUrl.startsWith("/uploads/")) {
    relativePath = storedUrl.slice("/uploads/".length);
  } else {
    return;
  }

  const roots = [PRIVATE_UPLOAD_ROOT, LEGACY_UPLOAD_ROOT];
  for (const root of roots) {
    const fullPath = path.resolve(root, relativePath);
    if (!fullPath.startsWith(root + path.sep)) continue;

    try {
      await unlink(fullPath);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
        console.error(`Gagal menghapus file (${fullPath}):`, err);
      }
    }
  }
}