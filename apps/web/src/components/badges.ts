import type { DeviceStatus, FarmStatus, HouseStatus, ReadingQuality } from "../api/types";
import type { BadgeTone } from "./StatusBadge";

const DEVICE_STATUS_TONES: Record<DeviceStatus, BadgeTone> = {
  ONLINE: "success",
  OFFLINE: "neutral",
  STALE: "warning",
  ERROR: "danger",
  MAINTENANCE: "info",
};

const FARM_STATUS_TONES: Record<FarmStatus, BadgeTone> = {
  ACTIVE: "success",
  INACTIVE: "neutral",
  ARCHIVED: "warning",
};

const HOUSE_STATUS_TONES: Record<HouseStatus, BadgeTone> = {
  ACTIVE: "success",
  INACTIVE: "neutral",
  MAINTENANCE: "info",
  EMPTY: "warning",
};

const QUALITY_TONES: Record<ReadingQuality, BadgeTone> = {
  GOOD: "success",
  UNCERTAIN: "warning",
  BAD: "danger",
  STALE: "neutral",
};

export const deviceStatusTone = (status: DeviceStatus): BadgeTone => DEVICE_STATUS_TONES[status];
export const farmStatusTone = (status: FarmStatus): BadgeTone => FARM_STATUS_TONES[status];
export const houseStatusTone = (status: HouseStatus): BadgeTone => HOUSE_STATUS_TONES[status];
export const qualityTone = (quality: ReadingQuality): BadgeTone => QUALITY_TONES[quality];
