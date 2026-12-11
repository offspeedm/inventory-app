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
  typeNama?: string | null;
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

export function isKategoriPrinterScanner(
  kategori: string | null | undefined,
): boolean {
  const normalized = (kategori ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s*\/\s*/g, " / ")
    .replace(/\s+/g, " ");
  return normalized === "printer / scanner";
}

export function isPrinterOrScannerDevice(dv: TroubleshootingDeviceOpt): boolean {
  const typeNama = (dv.typeNama ?? "").trim().toLowerCase();
  if (typeNama) {
    return typeNama.includes("printer") || typeNama.includes("scanner");
  }
  const nama = (dv.nama ?? "").trim().toLowerCase();
  return nama.includes("printer") || nama.includes("scanner");
}

function resolveEffectiveLocation(params: {
  companyId?: string | number | null;
  branchId?: string | number | null;
  userCompanyId?: string | number | null;
  userBranchId?: string | number | null;
}): { targetCompanyId: number | null; targetBranchId: number | null } {
  const formCompanyId = parsePositiveInt(params.companyId);
  const formBranchId = parsePositiveInt(params.branchId);
  const fallbackCompanyId = parsePositiveInt(params.userCompanyId);
  const fallbackBranchId = parsePositiveInt(params.userBranchId);
  const targetCompanyId = formCompanyId ?? fallbackCompanyId;
  const targetBranchId =
    formBranchId ?? (formCompanyId === null ? fallbackBranchId : null);
  return { targetCompanyId, targetBranchId };
}

function toDeviceSelectOption(
  dv: TroubleshootingDeviceOpt,
  group?: string,
): SelectOption {
  const sublabel =
    [dv.typeNama?.trim(), dv.merk?.trim(), dv.tipe?.trim()]
      .filter(Boolean)
      .join(" · ") || undefined;
  const keywords =
    [dv.kodeInventaris?.trim(), dv.serialNumber?.trim()]
      .filter(Boolean)
      .join(" ") || undefined;

  return {
    value: String(dv.id),
    label: dv.nama,
    sublabel,
    ...(keywords ? { keywords } : {}),
    ...(group ? { group } : {}),
  };
}

export function buildTroubleshootingDeviceOptions(params: {
  devices: TroubleshootingDeviceOpt[];
  userTerkendalaId: string | number | null | undefined;
  currentDeviceId?: string | number | null;
  kategori?: string | null;
  companyId?: string | number | null;
  branchId?: string | number | null;
  userCompanyId?: string | number | null;
  userBranchId?: string | number | null;
}): SelectOption[] {
  const {
    devices,
    userTerkendalaId,
    currentDeviceId,
    kategori,
    companyId,
    branchId,
    userCompanyId,
    userBranchId,
  } = params;
  const uid = parsePositiveInt(userTerkendalaId);

  if (isKategoriPrinterScanner(kategori)) {
    const { targetCompanyId, targetBranchId } = resolveEffectiveLocation({
      companyId,
      branchId,
      userCompanyId,
      userBranchId,
    });

    if (targetCompanyId === null && targetBranchId === null && uid !== null) {
      return [];
    }

    const result: SelectOption[] = [];
    const seenIds = new Set<number>();

    for (const dv of devices) {
      if (seenIds.has(dv.id)) continue;
      if (!isPrinterOrScannerDevice(dv)) continue;
      if (targetCompanyId !== null && dv.companyId !== targetCompanyId) continue;
      if (targetBranchId !== null && dv.branchId !== targetBranchId) continue;
      seenIds.add(dv.id);
      result.push(toDeviceSelectOption(dv));
    }

    return result;
  }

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

export function getTroubleshootingDeviceFieldMeta(params: {
  kategori?: string | null;
  userTerkendalaId: string | number | null | undefined;
  companyId?: string | number | null;
  branchId?: string | number | null;
  userCompanyId?: string | number | null;
  userBranchId?: string | number | null;
  optionsCount: number;
}): {
  placeholder: string;
  emptyText: string;
  warningText: string | null;
} {
  const uid = parsePositiveInt(params.userTerkendalaId);

  if (isKategoriPrinterScanner(params.kategori)) {
    const { targetCompanyId, targetBranchId } = resolveEffectiveLocation(params);
    const hasLocation = targetCompanyId !== null || targetBranchId !== null;
    const placeholder = hasLocation
      ? "Ketik nama printer / scanner di lokasi ini…"
      : "Ketik nama printer / scanner…";

    if (params.optionsCount === 0) {
      if (uid !== null && !hasLocation) {
        return {
          placeholder,
          emptyText: "Perusahaan dan cabang user belum diatur",
          warningText:
            "Perusahaan dan cabang user belum diatur. Pilih Perusahaan / Cabang untuk melihat printer atau scanner.",
        };
      }
      if (hasLocation) {
        return {
          placeholder,
          emptyText: "Tidak ada Printer / Scanner di perusahaan dan cabang ini",
          warningText:
            "Tidak ada perangkat Printer / Scanner terdaftar di perusahaan dan cabang ini.",
        };
      }
      return {
        placeholder,
        emptyText: "Belum ada perangkat Printer / Scanner terdaftar",
        warningText: "Belum ada perangkat Printer / Scanner terdaftar.",
      };
    }

    return {
      placeholder,
      emptyText: "Perangkat tidak ditemukan",
      warningText: null,
    };
  }

  return {
    placeholder:
      uid !== null ? "Ketik perangkat user ini…" : "Ketik nama perangkat…",
    emptyText:
      uid !== null && params.optionsCount === 0
        ? "User ini belum memiliki perangkat saat ini maupun riwayat perangkat"
        : "Perangkat tidak ditemukan",
    warningText:
      uid !== null && params.optionsCount === 0
        ? "User ini belum memiliki perangkat saat ini maupun riwayat perangkat."
        : null,
  };
}
