// src/app/(dashboard)/troubleshooting/[id]/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { simpanLampiranTiket } from "@/lib/lampiran-tiket";
import { hapusLampiranLokal } from "@/lib/lampiran";
import { requireRole } from "@/lib/auth";

export async function uploadLampiranTiket(formData: FormData): Promise<void> {
  await requireRole(["Admin"]);

  const ticketId = Number(formData.get("ticket_id"));
  const files = formData.getAll("files") as File[];

  if (!Number.isInteger(ticketId) || ticketId <= 0 || files.length === 0) {
    return;
  }

  await simpanLampiranTiket(ticketId, files);

  revalidatePath(`/troubleshooting/${ticketId}`);
  revalidatePath("/troubleshooting");
}

export async function hapusLampiranTiket(formData: FormData): Promise<void> {
  await requireRole(["Admin"]);

  const id = Number(formData.get("id"));
  const ticketId = Number(formData.get("ticket_id"));

  if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(ticketId) || ticketId <= 0) {
    throw new Error("ID lampiran dan ID tiket wajib disertakan.");
  }

  // Ambil fileUrl langsung dari database berdasarkan id & ticketId (abaikan input klien)
  const attachment = await prisma.ticketAttachment.findFirst({
    where: { id, ticketId },
    select: { id: true, fileUrl: true },
  });

  if (!attachment) {
    throw new Error("Lampiran tidak ditemukan.");
  }

  await prisma.ticketAttachment.delete({
    where: { id: attachment.id },
  });

  if (attachment.fileUrl) {
    await hapusLampiranLokal(attachment.fileUrl);
  }

  revalidatePath(`/troubleshooting/${ticketId}`);
  revalidatePath("/troubleshooting");
}