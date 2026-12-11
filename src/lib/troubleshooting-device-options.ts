import type { SelectOption } from "@/components/searchable-select";

export const CURRENT_DEVICE_GROUP = "Perangkat Saat Ini";
export const OTHER_DEVICE_GROUP = "Perangkat Lainnya";

export type TroubleshootingDeviceOpt = {
  id: number;
  nama: string;
  userId: number | null;
  pastUserIds?: number[];
  companyId?: number | null;
  branchId?: number | null;
  kodeInventaris?: string | null;
  serialNumber?: string | null;
  merk?: string | null;
  tipe?: string | null;
};

function parsePositiveInt(
  value: string | number | null | undefined,
): number | null {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

function toDeviceSelectOption(
  dv: TroubleshootingDeviceOpt,
  group?: string,
): SelectOption {
  const sublabel =
    [dv.merk?.trim(), dv.tipe?.trim()].filter(Boolean).join(" · ") || undefined;

  return {
    value: String(dv.id),
    label: dv.nama,
    sublabel,
    ...(group ? { group } : {}),
  };
}

export function buildTroubleshootingDeviceOptions(params: {
  devices: TroubleshootingDeviceOpt[];
  userTerkendalaId: string | number | null | undefined;
  currentDeviceId?: string | number | null;
}): SelectOption[] {
  const { devices, userTerkendalaId, currentDeviceId } = params;
  const uid = parsePositiveInt(userTerkendalaId);

  if (uid === null) {
    return devices.map((dv) => toDeviceSelectOption(dv));
  }

  const linkedDeviceId = parsePositiveInt(currentDeviceId);
  const currentGroup: SelectOption[] = [];
  const otherGroup: SelectOption[] = [];
  const seenIds = new Set<number>();

  for (const dv of devices) {
    if (seenIds.has(dv.id)) continue;

    if (dv.userId === uid) {
      seenIds.add(dv.id);
      currentGroup.push(toDeviceSelectOption(dv, CURRENT_DEVICE_GROUP));
      continue;
    }

    const wasUsedByUser =
      Array.isArray(dv.pastUserIds) && dv.pastUserIds.includes(uid);
    const isCurrentTicketDevice =
      linkedDeviceId !== null && dv.id === linkedDeviceId;

    if (wasUsedByUser || isCurrentTicketDevice) {
      seenIds.add(dv.id);
      otherGroup.push(toDeviceSelectOption(dv, OTHER_DEVICE_GROUP));
    }
  }

  return [...currentGroup, ...otherGroup];
}
