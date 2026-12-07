// src/app/(dashboard)/troubleshooting/[id]/galeri-lampiran.tsx
"use client";

import {
  GaleriLampiranShared,
  type LampiranItem,
} from "@/components/galeri-lampiran-shared";
import { hapusLampiranTiket } from "./actions";

export function GaleriLampiranTiket({
  lampiran,
  ticketId,
}: {
  lampiran: LampiranItem[];
  ticketId: number;
}) {
  return (
    <GaleriLampiranShared
      lampiran={lampiran}
      emptyText="Belum ada foto, video, atau lampiran."
      canDelete
      onDelete={async (item) => {
        const formData = new FormData();
        formData.set("id", String(item.id));
        formData.set("ticket_id", String(ticketId));
        formData.set("file_url", item.fileUrl);
        await hapusLampiranTiket(formData);
      }}
    />
  );
}
