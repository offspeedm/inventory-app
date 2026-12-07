// src/app/(dashboard)/devices/[id]/galeri-lampiran.tsx
"use client";

import {
  GaleriLampiranShared,
  type LampiranItem,
} from "@/components/galeri-lampiran-shared";
import { hapusLampiran } from "./actions";

export type Lampiran = LampiranItem;

export function GaleriLampiran({
  lampiran,
  deviceId,
  isAdmin = false,
}: {
  lampiran: Lampiran[];
  deviceId: number;
  isAdmin?: boolean;
}) {
  return (
    <GaleriLampiranShared
      lampiran={lampiran}
      emptyText="Belum ada foto, video, atau lampiran untuk perangkat ini."
      canDelete={isAdmin}
      onDelete={async (item) => {
        const formData = new FormData();
        formData.set("id", String(item.id));
        formData.set("device_id", String(deviceId));
        const res = await hapusLampiran(formData);
        if (!res.ok) {
          alert(res.error);
        }
      }}
    />
  );
}
