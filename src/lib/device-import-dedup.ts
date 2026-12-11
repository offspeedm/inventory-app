// src/lib/device-import-dedup.ts
// Utilitas deduplikasi untuk import riwayat pengguna, penempatan, dan status perangkat.

import { toWibDateKey } from "@/lib/device-status-history";

export type AssignmentPlacementDuplicateReason =
  | "db_exact"
  | "file_exact"
  | "db_active"
  | "file_active";

export type AssignmentPlacementCheckResult =
  | { duplicate: true; reason: AssignmentPlacementDuplicateReason }
  | { duplicate: false };

export type StatusHistoryDuplicateReason =
  | "db_exact"
  | "file_exact"
  | "same_status";

export type StatusHistoryCheckResult =
  | { duplicate: true; reason: StatusHistoryDuplicateReason }
  | { duplicate: false; effectivePrevStatus: string | null };

export class AssignmentDedupTracker {
  private readonly dbStartKeys = new Set<string>();
  private readonly fileStartKeys = new Set<string>();
  private readonly dbActiveKeys = new Set<string>();
  private readonly fileActiveKeys = new Set<string>();

  constructor(
    existingRows: {
      deviceId: number;
      userId: number | null;
      tglMulai: Date | string | null;
      tglSelesai: Date | string | null;
    }[],
  ) {
    for (const row of existingRows) {
      if (row.userId === null) continue;
      const activeKey = `${row.deviceId}|${row.userId}`;
      const tglMulaiKey = toWibDateKey(row.tglMulai);
      if (tglMulaiKey) {
        this.dbStartKeys.add(`${activeKey}|${tglMulaiKey}`);
      }
      if (row.tglSelesai === null) {
        this.dbActiveKeys.add(activeKey);
      }
    }
  }

  check(
    deviceId: number,
    userId: number,
    tglMulaiKey: string,
    tglSelesaiKey: string | null,
  ): AssignmentPlacementCheckResult {
    const activeKey = `${deviceId}|${userId}`;
    const startKey = `${activeKey}|${tglMulaiKey}`;

    if (this.dbStartKeys.has(startKey)) {
      return { duplicate: true, reason: "db_exact" };
    }
    if (this.fileStartKeys.has(startKey)) {
      return { duplicate: true, reason: "file_exact" };
    }
    if (tglSelesaiKey === null) {
      if (this.dbActiveKeys.has(activeKey)) {
        return { duplicate: true, reason: "db_active" };
      }
      if (this.fileActiveKeys.has(activeKey)) {
        return { duplicate: true, reason: "file_active" };
      }
    }
    return { duplicate: false };
  }

  record(
    deviceId: number,
    userId: number,
    tglMulaiKey: string,
    tglSelesaiKey: string | null,
  ): void {
    const activeKey = `${deviceId}|${userId}`;
    this.fileStartKeys.add(`${activeKey}|${tglMulaiKey}`);
    if (tglSelesaiKey === null) {
      this.fileActiveKeys.add(activeKey);
    }
  }

  hasForDeviceUser(
    deviceId: number,
    userId: number,
    tglMulaiKey: string,
  ): boolean {
    const activeKey = `${deviceId}|${userId}`;
    const startKey = `${activeKey}|${tglMulaiKey}`;
    return (
      this.dbStartKeys.has(startKey) ||
      this.fileStartKeys.has(startKey) ||
      this.dbActiveKeys.has(activeKey) ||
      this.fileActiveKeys.has(activeKey)
    );
  }
}

export class PlacementDedupTracker {
  private readonly dbStartKeys = new Set<string>();
  private readonly fileStartKeys = new Set<string>();
  private readonly dbActiveKeys = new Set<string>();
  private readonly fileActiveKeys = new Set<string>();

  constructor(
    existingRows: {
      deviceId: number;
      companyId: number | null;
      branchId: number | null;
      tglMulai: Date | string;
      tglSelesai: Date | string | null;
    }[],
  ) {
    for (const row of existingRows) {
      const locKey = `${row.deviceId}|${row.companyId ?? ""}|${row.branchId ?? ""}`;
      const tglMulaiKey = toWibDateKey(row.tglMulai);
      if (tglMulaiKey) {
        this.dbStartKeys.add(`${locKey}|${tglMulaiKey}`);
      }
      if (row.tglSelesai === null) {
        this.dbActiveKeys.add(locKey);
      }
    }
  }

  check(
    deviceId: number,
    companyId: number | null,
    branchId: number | null,
    tglMulaiKey: string,
    tglSelesaiKey: string | null,
  ): AssignmentPlacementCheckResult {
    const locKey = `${deviceId}|${companyId ?? ""}|${branchId ?? ""}`;
    const startKey = `${locKey}|${tglMulaiKey}`;

    if (this.dbStartKeys.has(startKey)) {
      return { duplicate: true, reason: "db_exact" };
    }
    if (this.fileStartKeys.has(startKey)) {
      return { duplicate: true, reason: "file_exact" };
    }
    if (tglSelesaiKey === null) {
      if (this.dbActiveKeys.has(locKey)) {
        return { duplicate: true, reason: "db_active" };
      }
      if (this.fileActiveKeys.has(locKey)) {
        return { duplicate: true, reason: "file_active" };
      }
    }
    return { duplicate: false };
  }

  record(
    deviceId: number,
    companyId: number | null,
    branchId: number | null,
    tglMulaiKey: string,
    tglSelesaiKey: string | null,
  ): void {
    const locKey = `${deviceId}|${companyId ?? ""}|${branchId ?? ""}`;
    this.fileStartKeys.add(`${locKey}|${tglMulaiKey}`);
    if (tglSelesaiKey === null) {
      this.fileActiveKeys.add(locKey);
    }
  }

  hasForDeviceLocation(
    deviceId: number,
    companyId: number | null,
    branchId: number | null,
    tglMulaiKey: string,
  ): boolean {
    const locKey = `${deviceId}|${companyId ?? ""}|${branchId ?? ""}`;
    const startKey = `${locKey}|${tglMulaiKey}`;
    return (
      this.dbStartKeys.has(startKey) ||
      this.fileStartKeys.has(startKey) ||
      this.dbActiveKeys.has(locKey) ||
      this.fileActiveKeys.has(locKey)
    );
  }
}

export class StatusHistoryDedupTracker {
  private readonly dbKeys = new Set<string>();
  private readonly fileKeys = new Set<string>();
  private readonly timelineByDevice = new Map<
    number,
    { statusBaru: string; tglEfektifKey: string; seq: number }[]
  >();
  private nextSeq = 0;

  constructor(
    existingRows: {
      deviceId: number;
      statusBaru: string;
      tglEfektif: Date | string;
    }[],
  ) {
    for (const row of existingRows) {
      const tglEfektifKey = toWibDateKey(row.tglEfektif);
      if (!tglEfektifKey) continue;
      const normalizedStatus = row.statusBaru.trim();
      const key = `${row.deviceId}|${normalizedStatus.toLowerCase()}|${tglEfektifKey}`;
      this.dbKeys.add(key);

      const list = this.timelineByDevice.get(row.deviceId) ?? [];
      list.push({
        statusBaru: normalizedStatus,
        tglEfektifKey,
        seq: this.nextSeq++,
      });
      this.timelineByDevice.set(row.deviceId, list);
    }
  }

  getLatestStatusAtOrBefore(
    deviceId: number,
    tglEfektifKey: string,
  ): string | null {
    const list = this.timelineByDevice.get(deviceId);
    if (!list || list.length === 0) return null;

    let best: { statusBaru: string; tglEfektifKey: string; seq: number } | null =
      null;
    for (const entry of list) {
      if (entry.tglEfektifKey > tglEfektifKey) continue;
      if (
        !best ||
        entry.tglEfektifKey > best.tglEfektifKey ||
        (entry.tglEfektifKey === best.tglEfektifKey && entry.seq > best.seq)
      ) {
        best = entry;
      }
    }

    return best ? best.statusBaru : null;
  }

  check(
    deviceId: number,
    statusLama: string | null,
    statusBaru: string,
    tglEfektifKey: string,
  ): StatusHistoryCheckResult {
    const normalizedNew = statusBaru.trim().toLowerCase();
    const key = `${deviceId}|${normalizedNew}|${tglEfektifKey}`;

    if (this.dbKeys.has(key)) {
      return { duplicate: true, reason: "db_exact" };
    }
    if (this.fileKeys.has(key)) {
      return { duplicate: true, reason: "file_exact" };
    }
    if (
      statusLama !== null &&
      statusLama.trim().toLowerCase() === normalizedNew
    ) {
      return { duplicate: true, reason: "same_status" };
    }

    const effectivePrevStatus = this.getLatestStatusAtOrBefore(
      deviceId,
      tglEfektifKey,
    );
    if (
      statusLama === null &&
      effectivePrevStatus !== null &&
      effectivePrevStatus.toLowerCase() === normalizedNew
    ) {
      return { duplicate: true, reason: "same_status" };
    }

    return { duplicate: false, effectivePrevStatus };
  }

  record(deviceId: number, statusBaru: string, tglEfektifKey: string): void {
    const normalizedStatus = statusBaru.trim();
    const key = `${deviceId}|${normalizedStatus.toLowerCase()}|${tglEfektifKey}`;
    this.fileKeys.add(key);

    const list = this.timelineByDevice.get(deviceId) ?? [];
    list.push({
      statusBaru: normalizedStatus,
      tglEfektifKey,
      seq: this.nextSeq++,
    });
    this.timelineByDevice.set(deviceId, list);
  }

  hasExact(deviceId: number, statusBaru: string, tglEfektifKey: string): boolean {
    const key = `${deviceId}|${statusBaru.trim().toLowerCase()}|${tglEfektifKey}`;
    return this.dbKeys.has(key) || this.fileKeys.has(key);
  }
}
